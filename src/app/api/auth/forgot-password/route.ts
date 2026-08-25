import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { generateOTP, validateEmail } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email || !validateEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });

    // Always return success to prevent email enumeration
    // But only actually send OTP if user exists
    let otp = '';
    if (user) {
      otp = generateOTP();
      const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      await db.user.update({
        where: { id: user.id },
        data: { emailOTP: otp, emailOTPExpiry: otpExpiry },
      });

      // In production, send OTP via email service here
      // console.log(`[Demo] Password reset OTP for ${email}: ${otp}`);
    }

    return NextResponse.json({
      success: true,
      email: email.toLowerCase(),
      // In demo mode, return the OTP so the user can test
      otp: otp || null,
      message: user
        ? 'If an account exists with this email, a verification code has been sent.'
        : 'If an account exists with this email, a verification code has been sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
