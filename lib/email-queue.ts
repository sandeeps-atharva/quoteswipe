/**
 * Small in-memory background job queue for email delivery.
 *
 * Why: avoids blocking API responses and adds retry/backoff.
 * Limits: in-memory only (not durable across process restarts/instances).
 * For durable delivery use a real queue (QStash, SQS, BullMQ+Redis, etc.).
 */

import { sendEmail, EmailOptions } from '@/lib/email';

type EmailJob = {
  id: string;
  payload: EmailOptions;
  attempts: number;
  maxAttempts: number;
  nextRunAt: number;
  createdAt: number;
};

type QueueState = {
  jobs: EmailJob[];
  running: boolean;
};

const STATE_KEY = '__qs_email_queue__';

function getState(): QueueState {
  const g = globalThis as typeof globalThis & { [STATE_KEY]?: QueueState };
  if (!g[STATE_KEY]) g[STATE_KEY] = { jobs: [], running: false };
  return g[STATE_KEY];
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function processQueue() {
  const state = getState();
  if (state.running) return;
  state.running = true;

  try {
    while (state.jobs.length > 0) {
      // Sort by nextRunAt to respect backoff.
      state.jobs.sort((a, b) => a.nextRunAt - b.nextRunAt);
      const job = state.jobs[0];
      const now = Date.now();
      if (job.nextRunAt > now) {
        await sleep(Math.min(job.nextRunAt - now, 1000));
        continue;
      }

      // Remove job before attempt; re-add on failure.
      state.jobs.shift();

      try {
        const result = await sendEmail(job.payload);
        if (!result.success) {
          throw new Error(result.error || 'Email send failed');
        }
      } catch (err) {
        job.attempts += 1;
        if (job.attempts < job.maxAttempts) {
          const backoffMs = Math.min(30_000, 1000 * 2 ** (job.attempts - 1));
          job.nextRunAt = Date.now() + backoffMs;
          state.jobs.push(job);
          console.error(`[email-queue] retry ${job.attempts}/${job.maxAttempts} scheduled`, err);
        } else {
          console.error('[email-queue] job failed after max attempts', {
            to: job.payload.to,
            subject: job.payload.subject,
            error: err,
          });
        }
      }
    }
  } finally {
    state.running = false;
  }
}

export function enqueueEmail(payload: EmailOptions, options?: { maxAttempts?: number; delayMs?: number }) {
  const state = getState();
  const job: EmailJob = {
    id: makeId(),
    payload,
    attempts: 0,
    maxAttempts: options?.maxAttempts ?? 3,
    nextRunAt: Date.now() + (options?.delayMs ?? 0),
    createdAt: Date.now(),
  };

  // Cap queue size to avoid memory blowup.
  const MAX_JOBS = 200;
  if (state.jobs.length >= MAX_JOBS) {
    console.error('[email-queue] queue full, dropping email job', { to: payload.to, subject: payload.subject });
    return { queued: false as const, id: job.id };
  }

  state.jobs.push(job);
  // Fire-and-forget processing (non-blocking for request path).
  void processQueue();
  return { queued: true as const, id: job.id };
}
