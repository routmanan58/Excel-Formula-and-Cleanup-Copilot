import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createSession, getClientIP, getUserAgent, createCSRFToken, checkForSuspiciousActivity, logSuspiciousActivity, recordLoginAttempt } from '@/lib/auth';
import { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME, IS_PRODUCTION } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      userId: string;
      mfaCode: string;
      csrfToken: string;
    };

    const { userId, mfaCode, csrfToken } = body;

    if (!userId || !mfaCode) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // CSRF check
    const { validateCSRFToken } = await import('@/lib/auth');
    const csrfValid = await validateCSRFToken(csrfToken);
    if (!csrfValid) {
      return NextResponse.json({ error: 'Invalid CSRF token' }, { status: 403 });
    }

    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user || !user.mfaEnabled) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    // Verify MFA code
    if (!user.mfaSecret || user.mfaSecret !== mfaCode) {
      return NextResponse.json({ error: 'Invalid verification code. Please try again.' }, { status: 400 });
    }

    // Check suspicious activity
    const ipAddress = getClientIP(request);
    const userAgent = getUserAgent(request);
    const suspicious = await checkForSuspiciousActivity(user.id, ipAddress, userAgent);
    if (suspicious) {
      await logSuspiciousActivity(user.id, suspicious.type, suspicious.description, ipAddress, userAgent);
    }

    // Clear MFA code after use
    await db.user.update({
      where: { id: userId },
      data: { mfaSecret: null },
    });

    // Create session
    const { token, expiresAt } = await createSession(userId, ipAddress, userAgent);
    await recordLoginAttempt(user.email, true, user.id, ipAddress, userAgent);

    // New CSRF token
    const newCsrfToken = await createCSRFToken(userId);

    const response = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email },
      expiresAt: expiresAt.toISOString(),
      suspiciousActivity: suspicious,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 60,
    });

    response.cookies.set(CSRF_COOKIE_NAME, newCsrfToken, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('MFA verification error:', error);
    return NextResponse.json({ error: 'MFA verification failed' }, { status: 500 });
  }
}
