import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createSession, getClientIP, getUserAgent, createCSRFToken, validateCSRFToken } from '@/lib/auth';
import { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME, IS_PRODUCTION } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      userId: string;
      otp: string;
      csrfToken: string;
    };

    const { userId, otp, csrfToken } = body;

    if (!userId || !otp) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // CSRF check
    const csrfValid = await validateCSRFToken(csrfToken);
    if (!csrfValid) {
      return NextResponse.json({ error: 'Invalid CSRF token' }, { status: 403 });
    }

    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Verify OTP
    if (!user.emailOTP || user.emailOTP !== otp) {
      return NextResponse.json({ error: 'Invalid verification code. Please try again.' }, { status: 400 });
    }

    if (user.emailOTPExpiry && user.emailOTPExpiry < new Date()) {
      return NextResponse.json({ error: 'Verification code has expired. Please request a new one.' }, { status: 400 });
    }

    // Mark email as verified
    await db.user.update({
      where: { id: userId },
      data: {
        emailVerified: true,
        emailOTP: null,
        emailOTPExpiry: null,
      },
    });

    // Auto-login after verification
    const ipAddress = getClientIP(request);
    const userAgent = getUserAgent(request);
    const { token, expiresAt } = await createSession(userId, ipAddress, userAgent);
    const newCsrfToken = await createCSRFToken(userId);

    const response = NextResponse.json({
      success: true,
      message: 'Email verified successfully!',
      user: { id: user.id, name: user.name, email: user.email },
      expiresAt: expiresAt.toISOString(),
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
    console.error('Email verification error:', error);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
