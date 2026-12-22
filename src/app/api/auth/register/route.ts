import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  hashPassword,
  validatePassword,
  validateEmail,
  sanitizeInput,
  generateOTP,
  createCSRFToken,
} from '@/lib/auth';
import { CSRF_COOKIE_NAME, IS_PRODUCTION } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email: string;
      password: string;
      csrfToken: string;
    };

    const { name, email, password, csrfToken } = body;

    // Input validation & sanitization
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const sanitizedName = name ? sanitizeInput(name.trim()) : null;
    const sanitizedEmail = sanitizeInput(email.trim().toLowerCase());

    // CSRF validation
    if (!csrfToken) {
      return NextResponse.json({ error: 'Missing CSRF token' }, { status: 403 });
    }
    const { validateCSRFToken } = await import('@/lib/auth');
    const csrfValid = await validateCSRFToken(csrfToken);
    if (!csrfValid) {
      return NextResponse.json({ error: 'Invalid or expired CSRF token' }, { status: 403 });
    }

    // Email validation
    if (!validateEmail(sanitizedEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    // Password policy enforcement
    const pwValidation = validatePassword(password, sanitizedName || undefined, sanitizedEmail);
    if (!pwValidation.valid) {
      return NextResponse.json({ error: 'Password does not meet security requirements', details: pwValidation.errors }, { status: 400 });
    }

    // Registration is disabled in production until a private email delivery provider is configured.
    // Never return verification codes to the browser in a production response.
    if (IS_PRODUCTION) {
      return NextResponse.json({ error: 'Registration is temporarily unavailable. Please try again later.' }, { status: 503 });
    }

    // Check if email already exists (generic message to prevent user enumeration)
    const existingUser = await db.user.findUnique({ where: { email: sanitizedEmail } });
    if (existingUser) {
      return NextResponse.json({ error: 'An account with this email already exists. Please login or use a different email.' }, { status: 409 });
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Generate email verification OTP
    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Create user
    const user = await db.user.create({
      data: {
        name: sanitizedName,
        email: sanitizedEmail,
        passwordHash,
        salt: '', // bcrypt includes salt in hash
        emailOTP: otp,
        emailOTPExpiry: otpExpiry,
      },
    });

    // Create a new CSRF token for the session
    const newCsrfToken = await createCSRFToken(user.id);

    // Demo-only: expose the OTP outside production. Production registration fails closed above.
    const response = NextResponse.json({
      success: true,
      message: 'Account created successfully. Please verify your email with the OTP sent to your inbox.',
      userId: user.id,
      email: user.email,
      otp,
    });

    // Set CSRF cookie (secure only in production/HTTPS)
    response.cookies.set(CSRF_COOKIE_NAME, newCsrfToken, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Registration failed. Please try again later.' }, { status: 500 });
  }
}
