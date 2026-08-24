import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  verifyPassword,
  checkRateLimit,
  recordLoginAttempt,
  createSession,
  checkForSuspiciousActivity,
  logSuspiciousActivity,
  validateCSRFToken,
  generateOTP,
  createCSRFToken,
} from '@/lib/auth';
import { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME, getClientIP, getUserAgent, IS_PRODUCTION } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email: string;
      password: string;
      csrfToken: string;
    };

    const { email, password, csrfToken } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 400 });
    }

    // CSRF validation
    if (!csrfToken) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 403 });
    }
    const csrfValid = await validateCSRFToken(csrfToken);
    if (!csrfValid) {
      return NextResponse.json({ error: 'Invalid or expired CSRF token. Please refresh the page.' }, { status: 403 });
    }

    const sanitizedEmail = email.trim().toLowerCase();
    const ipAddress = getClientIP(request);
    const userAgent = getUserAgent(request);

    // Rate limiting check
    const rateLimit = await checkRateLimit(sanitizedEmail);
    if (!rateLimit.allowed) {
      const lockedUntil = rateLimit.lockedUntil;
      const minutesLeft = lockedUntil ? Math.ceil((lockedUntil.getTime() - Date.now()) / 60000) : 15;
      await recordLoginAttempt(sanitizedEmail, false, undefined, ipAddress, userAgent);

      return NextResponse.json(
        {
          error: 'Account temporarily locked due to too many failed attempts',
          locked: true,
          retryAfter: minutesLeft,
        },
        { status: 429 }
      );
    }

    // Look up user — generic error to prevent user enumeration
    const user = await db.user.findUnique({ where: { email: sanitizedEmail } });

    if (!user) {
      await recordLoginAttempt(sanitizedEmail, false, undefined, ipAddress, userAgent);
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    // Check account lockout
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Account temporarily locked', locked: true, retryAfter: 15 },
        { status: 429 }
      );
    }

    // Verify password
    const passwordValid = await verifyPassword(password, user.passwordHash);

    if (!passwordValid) {
      await recordLoginAttempt(sanitizedEmail, false, user.id, ipAddress, userAgent);

      const updatedLimit = await checkRateLimit(sanitizedEmail);
      return NextResponse.json({
        error: 'Invalid username or password',
        remainingAttempts: updatedLimit.remainingAttempts,
      }, { status: 401 });
    }

    // If email not verified, generate OTP and require verification
    if (!user.emailVerified) {
      const otp = generateOTP();
      await db.user.update({
        where: { id: user.id },
        data: { emailOTP: otp, emailOTPExpiry: new Date(Date.now() + 10 * 60 * 1000) },
      });

      return NextResponse.json({
        requireEmailVerification: true,
        email: user.email,
        otp, // In production, send via email
      });
    }

    // If MFA enabled, require MFA step
    if (user.mfaEnabled) {
      const mfaCode = generateOTP();
      await db.user.update({
        where: { id: user.id },
        data: { mfaSecret: mfaCode },
      });

      return NextResponse.json({
        requireMFA: true,
        userId: user.id,
        email: user.email,
        mfaCode, // In production, send via email/SMS/authenticator
      });
    }

    // Check for suspicious activity
    const suspicious = await checkForSuspiciousActivity(user.id, ipAddress, userAgent);
    if (suspicious) {
      await logSuspiciousActivity(user.id, suspicious.type, suspicious.description, ipAddress, userAgent);
    }

    // Create session
    const { token, expiresAt } = await createSession(user.id, ipAddress, userAgent);
    await recordLoginAttempt(sanitizedEmail, true, user.id, ipAddress, userAgent);

    // Create new CSRF token for authenticated session
    const newCsrfToken = await createCSRFToken(user.id);

    const response = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email },
      expiresAt: expiresAt.toISOString(),
      suspiciousActivity: suspicious,
    });

    // Set HttpOnly session cookie (secure only in production/HTTPS)
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 60, // 30 minutes
    });

    // Set CSRF cookie
    response.cookies.set(CSRF_COOKIE_NAME, newCsrfToken, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed. Please try again later.' }, { status: 500 });
  }
}
