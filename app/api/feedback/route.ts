import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { getUserIdFromRequest } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { enqueueEmail } from '@/lib/email-queue';

// Email template for new feedback notification
function getFeedbackNotificationHtml(feedback: {
  name: string;
  email: string;
  category: string;
  message: string;
}): string {
  const categoryEmoji: Record<string, string> = {
    bug: '🐛',
    feature: '💡',
    improvement: '🔧',
    question: '❓',
    general: '📝',
  };

  const emoji = categoryEmoji[feedback.category] || '📝';

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; }
    .content { background: #f9fafb; padding: 20px; border-radius: 0 0 10px 10px; }
    .feedback-card { background: white; padding: 20px; border-radius: 10px; margin: 15px 0; border-left: 4px solid #3B82F6; }
    .category { display: inline-block; background: #e0e7ff; color: #3730a3; padding: 4px 12px; border-radius: 20px; font-size: 12px; margin-bottom: 10px; }
    .info { color: #666; font-size: 14px; margin-top: 15px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${emoji} New Feedback Received!</h1>
    </div>
    <div class="content">
      <p>You have received new feedback from a user.</p>
      
      <div class="feedback-card">
        <span class="category">${emoji} ${feedback.category.charAt(0).toUpperCase() + feedback.category.slice(1)}</span>
        <p style="margin-top: 10px;">"${feedback.message}"</p>
        <p class="info">— ${feedback.name} (${feedback.email})</p>
      </div>
      
      <p style="margin-top: 20px; font-size: 12px; color: #666;">
        To reply to this feedback, you can email the user directly at: <a href="mailto:${feedback.email}">${feedback.email}</a>
      </p>
    </div>
  </div>
</body>
</html>
`;
}

// POST - Submit feedback
export async function POST(request: NextRequest) {
  const rateLimited = enforceRateLimit(
    request,
    { name: 'feedback:post', limit: 5, windowMs: 10 * 60 * 1000 }, // 5 req / 10 min per IP
    'Too many feedback submissions. Please try again later.'
  );
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const { name, email, category, message } = body;

    // Validation
    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required' }, { status: 400 });
    }

    // Get user ID if authenticated
    const userId = getUserIdFromRequest(request);

    const feedbackCollection = await getCollection('feedback');

    // Insert feedback
    await feedbackCollection.insertOne({
      user_id: userId || null,
      name: name.trim(),
      email: email.trim(),
      category: category || 'general',
      message: message.trim(),
      status: 'new',
      created_at: new Date(),
    } as any);

    // Send email notification (queued with retry)
    const adminEmail = process.env.ADMIN_EMAIL || 'hello.quoteswipe@gmail.com';

    enqueueEmail({
      to: adminEmail,
      subject: `📝 New Feedback: ${category || 'General'} from ${name}`,
      html: getFeedbackNotificationHtml({ name, email, category: category || 'general', message }),
      text: `New Feedback Received\n\nCategory: ${category || 'General'}\nMessage: ${message}\nFrom: ${name} (${email})`,
    });

    return NextResponse.json(
      { message: "Thank you for your feedback! We'll review it soon." },
      { status: 201 }
    );
  } catch (error) {
    console.error('Submit feedback error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
