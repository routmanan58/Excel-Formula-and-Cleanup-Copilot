import { NextResponse } from 'next/server';
import { createCSRFToken, CSRF_COOKIE_NAME, IS_PRODUCTION } from '@/lib/auth';

export async function GET() {
  try {
    const token = await createCSRFToken();

    const response = NextResponse.json({ csrfToken: token });

    response.cookies.set(CSRF_COOKIE_NAME, token, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('CSRF token error:', error);
    return NextResponse.json({ error: 'Failed to generate CSRF token' }, { status: 500 });
  }
}
