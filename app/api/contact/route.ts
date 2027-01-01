import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { enforceRateLimit } from '@/lib/rate-limit';
import { enqueueEmail } from '@/lib/email-queue';

// Email template for new contact submission
function getContactNotificationHtml(contact: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): string {
  const subjectEmoji: Record<string, string> = {
    general: '📩',
    support: '🔧',
    feedback: '💬',
    bug: '🐛',
    partnership: '🤝',
    other: '📝',
  };

  const emoji = subjectEmoji[contact.subject] || '📩';

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; }
    .content { background: #f9fafb; padding: 20px; border-radius: 0 0 10px 10px; }
    .message-card { background: white; padding: 20px; border-radius: 10px; margin: 15px 0; border-left: 4px solid #10b981; }
    .subject-badge { display: inline-block; background: #d1fae5; color: #065f46; padding: 4px 12px; border-radius: 20px; font-size: 12px; margin-bottom: 10px; }
    .info { color: #666; font-size: 14px; margin-top: 15px; padding-top: 15px; border-top: 1px solid #eee; }
    .reply-btn { display: inline-block; background: #3B82F6; color: white; padding: 10px 20px; border-radius: 5px; text-decoration: none; margin-top: 15px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${emoji} New Contact Message!</h1>
    </div>
    <div class="content">
      <p>Someone has reached out through the contact form.</p>
      
      <div class="message-card">
        <span class="subject-badge">${emoji} ${contact.subject.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</span>
        <p style="margin-top: 10px; white-space: pre-wrap;">${contact.message}</p>
        <div class="info">
          <strong>From:</strong> ${contact.name}<br>
          <strong>Email:</strong> <a href="mailto:${contact.email}">${contact.email}</a>
        </div>
      </div>
      
      <a href="mailto:${contact.email}?subject=Re: ${encodeURIComponent(contact.subject)}" class="reply-btn">Reply to ${contact.name}</a>
    </div>
  </div>
</body>
</html>
`;
}

// Auto-reply template for the user
function getAutoReplyHtml(name: string): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://quoteswipe.com';

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #3B82F6 0%, #8B5CF6 50%, #EC4899 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
    .content { background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; }
    .btn { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 24px; border-radius: 25px; text-decoration: none; margin-top: 20px; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; color: #666; }
    .links { margin-top: 15px; }
    .links a { color: #667eea; margin: 0 10px; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Thank You for Reaching Out! 💌</h1>
    </div>
    <div class="content">
      <p>Hi ${name},</p>
      
      <p>Thank you for contacting QuoteSwipe! We've received your message and will get back to you as soon as possible.</p>
      
      <p>Our team typically responds within <strong>24-48 hours</strong>. If your inquiry is urgent, please mention it in your follow-up.</p>
      
      <p>In the meantime, why not explore some inspiring quotes?</p>
      
      <center>
        <a href="${appUrl}" class="btn">Explore Quotes →</a>
      </center>
      
      <div class="footer">
        <p>This is an automated response. Please do not reply to this email.</p>
        <div class="links">
          <a href="${appUrl}/about">About</a> |
          <a href="${appUrl}/privacy">Privacy</a> |
          <a href="${appUrl}/feedback">Feedback</a>
        </div>
        <p style="margin-top: 15px;">© ${new Date().getFullYear()} QuoteSwipe. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>
`;
}

// POST - Submit contact form
export async function POST(request: NextRequest) {
  const rateLimited = enforceRateLimit(
    request,
    { name: 'contact:post', limit: 5, windowMs: 10 * 60 * 1000 }, // 5 req / 10 min per IP
    'Too many contact requests. Please try again later.'
  );
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const { name, email, subject, message } = body;

    if (typeof name !== 'string' || typeof email !== 'string' || typeof subject !== 'string' || typeof message !== 'string') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    // Validation
    if (!name || !email || !subject || !message) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    const contactCollection = await getCollection('contact_submissions');

    // Insert contact submission
    await contactCollection.insertOne({
      name: name.trim(),
      email: email.trim(),
      subject,
      message: message.trim(),
      status: 'new',
      created_at: new Date(),
    } as any);

    const adminEmail = process.env.ADMIN_EMAIL || 'hello.quoteswipe@gmail.com';

    // Send notification to admin (queued with retry)
    enqueueEmail({
      to: adminEmail,
      subject: `📩 New Contact: ${subject} from ${name}`,
      html: getContactNotificationHtml({ name, email, subject, message }),
      text: `New Contact Form Submission\n\nFrom: ${name} (${email})\nSubject: ${subject}\n\nMessage:\n${message}`,
    });

    // Send auto-reply to user (queued with retry)
    enqueueEmail({
      to: email,
      subject: '✨ Thanks for contacting QuoteSwipe!',
      html: getAutoReplyHtml(name),
      text: `Hi ${name},\n\nThank you for contacting QuoteSwipe! We've received your message and will get back to you within 24-48 hours.\n\nBest regards,\nThe QuoteSwipe Team`,
    });

    return NextResponse.json(
      { message: "Thank you for your message! We'll get back to you soon." },
      { status: 201 }
    );
  } catch (error) {
    console.error('Submit contact error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
