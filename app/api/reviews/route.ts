import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { getUserIdFromRequest } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { enqueueEmail } from '@/lib/email-queue';

// Email template for new review notification
function getReviewNotificationHtml(review: {
  name: string;
  email: string;
  rating: number;
  title: string;
  message: string;
}): string {
  const stars = '⭐'.repeat(review.rating);
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; }
    .content { background: #f9fafb; padding: 20px; border-radius: 0 0 10px 10px; }
    .review-card { background: white; padding: 20px; border-radius: 10px; margin: 15px 0; border-left: 4px solid #667eea; }
    .stars { font-size: 24px; margin: 10px 0; }
    .info { color: #666; font-size: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🌟 New Review Submitted!</h1>
    </div>
    <div class="content">
      <p>A new review has been submitted.</p>
      
      <div class="review-card">
        <div class="stars">${stars}</div>
        <h3>${review.title || 'No Title'}</h3>
        <p>"${review.message}"</p>
        <p class="info">— ${review.name} (${review.email})</p>
      </div>
    </div>
  </div>
</body>
</html>
`;
}

// GET - Fetch approved reviews for public display
export async function GET() {
  try {
    const reviewsCollection = await getCollection('reviews');

    // Handle both boolean true and number 1 (from MySQL migration)
    const reviews = (await reviewsCollection
      .find({ $or: [{ is_approved: true }, { is_approved: 1 }] })
      .sort({ is_featured: -1, rating: -1, created_at: -1 })
      .limit(10)
      .toArray()) as any[];

    const formattedReviews = reviews.map((r: any) => ({
      id: r.id || r._id?.toString(),
      name: r.name,
      rating: r.rating,
      title: r.title,
      message: r.message,
      is_featured: r.is_featured,
      created_at: r.created_at,
    }));

    return NextResponse.json(
      { reviews: formattedReviews },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, max-age=300', // Cache for 5 minutes
        },
      }
    );
  } catch (error) {
    console.error('Get reviews error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Submit a new review
export async function POST(request: NextRequest) {
  const rateLimited = enforceRateLimit(
    request,
    { name: 'reviews:post', limit: 5, windowMs: 10 * 60 * 1000 }, // 5 req / 10 min per IP
    'Too many review submissions. Please try again later.'
  );
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const { name, email, rating, title, message } = body;

    // Validation
    if (!name || !email || !rating || !message) {
      return NextResponse.json(
        { error: 'Name, email, rating, and message are required' },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5' }, { status: 400 });
    }

    // Get user ID if authenticated
    const userId = getUserIdFromRequest(request);

    const reviewsCollection = await getCollection('reviews');

    // Insert review
    await reviewsCollection.insertOne({
      user_id: userId || null,
      name: name.trim(),
      email: email.trim(),
      rating,
      title: title?.trim() || null,
      message: message.trim(),
      is_approved: true,
      is_featured: false,
      created_at: new Date(),
    } as any);

    // Send email notification (queued with retry)
    const adminEmail = process.env.ADMIN_EMAIL || 'hello.quoteswipe@gmail.com';

    enqueueEmail({
      to: adminEmail,
      subject: `🌟 New Review (${rating} stars) from ${name}`,
      html: getReviewNotificationHtml({ name, email, rating, title: title || '', message }),
      text: `New Review Submitted\n\nRating: ${'⭐'.repeat(rating)}\nTitle: ${title || 'N/A'}\nMessage: ${message}\nFrom: ${name} (${email})`,
    });

    return NextResponse.json(
      { message: 'Thank you for your review!' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Submit review error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
