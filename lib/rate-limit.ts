/**
 * Lightweight in-memory rate limiter (per server instance).
 *
 * Notes:
 * - Works without external services (good baseline / dev / single instance).
 * - On serverless (e.g. Vercel) limits are NOT shared across instances.
 *   For distributed enforcement, back this with Redis/Upstash/KV.
 */

import { NextRequest, NextResponse } from 'next/server';

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

type RateLimitStore = Map<string, RateLimitEntry>;

const STORE_KEY = '__qs_rate_limit_store__';
const MAX_STORE_KEYS = 5000;

function getStore(): RateLimitStore {
  const g = globalThis as typeof globalThis & { [STORE_KEY]?: RateLimitStore };
  if (!g[STORE_KEY]) g[STORE_KEY] = new Map<string, RateLimitEntry>();
  return g[STORE_KEY];
}

function cleanupStore(store: RateLimitStore, now: number) {
  if (store.size <= MAX_STORE_KEYS) return;
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) store.delete(key);
    if (store.size <= MAX_STORE_KEYS) break;
  }
  // If still too large, drop oldest-insertion entries (Map preserves insertion order).
  if (store.size > MAX_STORE_KEYS) {
    const overflow = store.size - MAX_STORE_KEYS;
    let i = 0;
    for (const key of store.keys()) {
      store.delete(key);
      i++;
      if (i >= overflow) break;
    }
  }
}

export interface RateLimitOptions {
  /** Unique bucket name, e.g. "contact:post" */
  name: string;
  /** Max requests allowed per window */
  limit: number;
  /** Window size in milliseconds */
  windowMs: number;
  /** Optional explicit key (defaults to client IP) */
  key?: string;
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSec: number;
}

export function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) return forwardedFor.split(',')[0].trim();

  const realIP = request.headers.get('x-real-ip');
  if (realIP) return realIP.trim();

  const cfConnectingIP = request.headers.get('cf-connecting-ip');
  if (cfConnectingIP) return cfConnectingIP.trim();

  const vercelForwardedFor = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwardedFor) return vercelForwardedFor.split(',')[0].trim();

  return 'unknown';
}

export function checkRateLimit(request: NextRequest, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const store = getStore();
  cleanupStore(store, now);

  const identity = (options.key || getClientIp(request) || 'unknown').slice(0, 200);
  const bucketKey = `${options.name}:${identity}`;
  const existing = store.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + options.windowMs;
    store.set(bucketKey, { count: 1, resetAt });
    return {
      ok: true,
      limit: options.limit,
      remaining: Math.max(0, options.limit - 1),
      resetAt,
      retryAfterSec: 0,
    };
  }

  if (existing.count >= options.limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return {
      ok: false,
      limit: options.limit,
      remaining: 0,
      resetAt: existing.resetAt,
      retryAfterSec,
    };
  }

  existing.count += 1;
  store.set(bucketKey, existing);
  return {
    ok: true,
    limit: options.limit,
    remaining: Math.max(0, options.limit - existing.count),
    resetAt: existing.resetAt,
    retryAfterSec: 0,
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.ok) headers['Retry-After'] = String(result.retryAfterSec);
  return headers;
}

export function rateLimitResponse(
  result: RateLimitResult,
  message = 'Too many requests. Please try again later.'
) {
  return NextResponse.json(
    { error: message, retryAfterSec: result.retryAfterSec },
    { status: 429, headers: rateLimitHeaders(result) }
  );
}

/**
 * Convenience helper for route handlers.
 * Returns a 429 NextResponse when limited, otherwise null.
 */
export function enforceRateLimit(
  request: NextRequest,
  options: RateLimitOptions,
  message?: string
): NextResponse | null {
  const result = checkRateLimit(request, options);
  if (!result.ok) return rateLimitResponse(result, message);
  return null;
}
