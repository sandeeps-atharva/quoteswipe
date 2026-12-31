import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { getUserIdFromRequest } from '@/lib/auth';

interface VisitorData {
  browserName: string;
  browserVersion: string;
  osName: string;
  osVersion: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Unknown';
  cpuCores: number | null;
  ramGb: number | null;
  screenWidth: number;
  screenHeight: number;
  userAgent: string;
  language: string;
  timezone: string;
  referrer: string;
}

// Get client IP from request headers
function getClientIP(request: NextRequest): string {
  // Check various headers for the real IP (in order of reliability)
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // x-forwarded-for can contain multiple IPs, take the first one
    return forwardedFor.split(',')[0].trim();
  }

  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }

  const cfConnectingIP = request.headers.get('cf-connecting-ip');
  if (cfConnectingIP) {
    return cfConnectingIP;
  }

  // Vercel specific
  const vercelForwardedFor = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwardedFor) {
    return vercelForwardedFor.split(',')[0].trim();
  }

  // Fallback
  return '0.0.0.0';
}

export async function POST(request: NextRequest) {
  try {
    const body: VisitorData = await request.json();

    // Get IP from server-side
    const ipAddress = getClientIP(request);

    // Get user ID if authenticated
    const userId = getUserIdFromRequest(request);

    // Validate device type
    const validDeviceTypes = ['Desktop', 'Mobile', 'Tablet', 'Unknown'];
    const deviceType = validDeviceTypes.includes(body.deviceType) ? body.deviceType : 'Unknown';

    const visitorsCollection = await getCollection('visitors');

    // Insert visitor data into database
    await visitorsCollection.insertOne({
      ip_address: ipAddress,
      browser_name: body.browserName || null,
      browser_version: body.browserVersion || null,
      os_name: body.osName || null,
      os_version: body.osVersion || null,
      device_type: deviceType,
      cpu_cores: body.cpuCores || null,
      ram_gb: body.ramGb || null,
      screen_width: body.screenWidth || null,
      screen_height: body.screenHeight || null,
      user_agent: body.userAgent || null,
      language: body.language || null,
      timezone: body.timezone || null,
      referrer: body.referrer || null,
      user_id: userId || null,
      visited_at: new Date(),
    } as any);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Visitor tracking error:', error);
    // Don't expose error details, but still return success to not break the user experience
    return NextResponse.json({ success: true });
  }
}
