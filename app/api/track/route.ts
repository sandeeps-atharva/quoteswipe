import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { getUserIdFromRequest } from '@/lib/auth';
import { enforceRateLimit, getClientIp } from '@/lib/rate-limit';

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

export async function POST(request: NextRequest) {
  const rateLimited = enforceRateLimit(request, {
    name: 'track:post',
    limit: 60,
    windowMs: 5 * 60 * 1000, // 60 req / 5 min per IP
  });
  if (rateLimited) return rateLimited;
  try {
    const body: VisitorData = await request.json();

    // Get IP from server-side
    const ipAddress = getClientIp(request);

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
