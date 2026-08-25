import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validatePassword, hashPassword, validateEmail } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const { email, otp, newPassword, csrfToken } = await request.json();

    if (!email || !validateEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    if (!otp || otp.length !== 6) {
      return NextResponse.json({ error: 'Please enter the 6-digit verification code.' }, { status: 400 });
    }

    if (!newPassword || newPassword.length < 1) {
      return NextResponse.json({ error: 'Please enter a new password.' }, { status: 400 });
    }

    // Find the user
    const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });

    if (!user) {
      return NextResponse.json({ error: 'No account found with this email address.' }, { status: 404 });
    }

    // Verify OTP
    if (!user.emailOTP || user.emailOTP !== otp) {
      return NextResponse.json({ error: 'Invalid verification code. Please try again.' }, { status: 400 });
    }

    // Check OTP expiry
    if (!user.emailOTPExpiry || user.emailOTPExpiry < new Date()) {
      return NextResponse.json({ error: 'Verification code has expired. Please request a new one.' }, { status: 400 });
    }

    // Validate new password
    const validation = validatePassword(newPassword, user.name || undefined, user.email);
    if (!validation.valid) {
      return NextResponse.json({ error: 'Password does not meet requirements.', details: validation.errors }, { status: 400 });
    }

    // Hash new password and update user
    const newPasswordHash = await hashPassword(newPassword);

    await db.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        emailOTP: null,
        emailOTPExpiry: null,
      },
    });

    // Destroy all existing sessions (force re-login)
    await db.session.deleteMany({ where: { userId: user.id } });

    return NextResponse.json({
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
