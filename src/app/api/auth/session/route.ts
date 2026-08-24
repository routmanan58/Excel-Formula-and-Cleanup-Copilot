import { NextRequest, NextResponse } from 'next/server';
import { validateSession, getSessionTokenFromRequest, createCSRFToken, CSRF_COOKIE_NAME, destroyAllUserSessions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const token = getSessionTokenFromRequest(request);

    if (!token) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const session = await validateSession(token);

    if (!session) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    // Get user details
    const user = await db.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, mfaEnabled: true, createdAt: true },
    });

    if (!user) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    // Get active sessions count
    const activeSessions = await db.session.count({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
    });

    // Get suspicious activity alerts
    const recentAlerts = await db.suspiciousActivity.findMany({
      where: { userId: user.id, resolved: false },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    return NextResponse.json({
      authenticated: true,
      user: { ...session, mfaEnabled: user.mfaEnabled, createdAt: user.createdAt },
      activeSessions,
      suspiciousAlerts: recentAlerts,
    });
  } catch (error) {
    console.error('Session check error:', error);
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  // Revoke all other sessions (concurrent session management)
  try {
    const token = getSessionTokenFromRequest(request);
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const session = await validateSession(token);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await destroyAllUserSessions(session.userId, token);

    return NextResponse.json({ success: true, message: 'All other sessions have been terminated' });
  } catch (error) {
    console.error('Session revoke error:', error);
    return NextResponse.json({ error: 'Failed to revoke sessions' }, { status: 500 });
  }
}
