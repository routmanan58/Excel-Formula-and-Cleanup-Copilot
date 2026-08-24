import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from './db';

// ===================== PASSWORD UTILITIES =====================

const COMMON_PASSWORDS = [
  'password', 'password123', '123456', '12345678', 'qwerty', 'abc123',
  'monkey', 'master', 'dragon', 'login', 'princess', 'football', 'shadow',
  'sunshine', 'trustno1', 'iloveyou', 'batman', 'access', 'hello', 'charlie',
  'donald', '1234567', 'letmein', 'welcome', 'admin', 'passw0rd', 'p@ssword',
];

export interface PasswordValidation {
  valid: boolean;
  errors: string[];
  strength: number; // 0-4
}

export function validatePassword(password: string, userName?: string, userEmail?: string): PasswordValidation {
  const errors: string[] = [];
  let strength = 0;

  if (password.length < 8) errors.push('Minimum 8 characters required');
  else if (password.length >= 12) strength += 1;
  else strength += 0.5;

  if (!/[A-Z]/.test(password)) errors.push('At least one uppercase letter required');
  else strength += 0.5;

  if (!/[a-z]/.test(password)) errors.push('At least one lowercase letter required');
  else strength += 0.5;

  if (!/[0-9]/.test(password)) errors.push('At least one number required');
  else strength += 0.5;

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(password)) errors.push('At least one special character required');
  else strength += 0.5;

  // Check for common passwords
  if (COMMON_PASSWORDS.includes(password.toLowerCase())) {
    errors.push('This password is too common. Choose a more unique password.');
    strength = 0;
  }

  // Check if password contains user name or email
  const namePart = (userName || '').toLowerCase().split(' ')[0];
  const emailPart = (userEmail || '').split('@')[0].toLowerCase();
  if (namePart && namePart.length > 2 && password.toLowerCase().includes(namePart)) {
    errors.push('Password must not contain your name');
  }
  if (emailPart && emailPart.length > 2 && password.toLowerCase().includes(emailPart)) {
    errors.push('Password must not contain your email');
  }

  // Sequential characters check
  const sequential = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let seqCount = 0;
  for (let i = 1; i < password.length; i++) {
    if (sequential.includes(password[i].toLowerCase()) && sequential.includes(password[i - 1].toLowerCase())) {
      const idx1 = sequential.indexOf(password[i - 1].toLowerCase());
      const idx2 = sequential.indexOf(password[i].toLowerCase());
      if (Math.abs(idx1 - idx2) === 1) {
        seqCount++;
        if (seqCount >= 3) {
          errors.push('Avoid sequential characters (e.g., "abc", "123")');
          break;
        }
      } else {
        seqCount = 0;
      }
    } else {
      seqCount = 0;
    }
  }

  // Repeat characters check
  let repCount = 0;
  for (let i = 1; i < password.length; i++) {
    if (password[i] === password[i - 1]) {
      repCount++;
      if (repCount >= 3) {
        errors.push('Avoid repeated characters (e.g., "aaaa")');
        break;
      }
    } else {
      repCount = 0;
    }
  }

  strength = Math.min(4, Math.round(strength));

  return { valid: errors.length === 0, errors, strength };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ===================== SESSION UTILITIES =====================

const SESSION_DURATION_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CONCURRENT_SESSIONS = 3;

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateCSRFToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function createSession(
  userId: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  // Enforce concurrent session limit
  const existingSessions = await db.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { lastActivity: 'desc' },
  });

  if (existingSessions.length >= MAX_CONCURRENT_SESSIONS) {
    // Remove the oldest sessions
    const toRemove = existingSessions.slice(MAX_CONCURRENT_SESSIONS - 1);
    await db.session.deleteMany({
      where: { id: { in: toRemove.map((s) => s.id) } },
    });
  }

  await db.session.create({
    data: { userId, token, ipAddress, userAgent, expiresAt },
  });

  return { token, expiresAt };
}

export async function validateSession(token: string): Promise<{ userId: string; email: string; name: string | null } | null> {
  const session = await db.session.findUnique({
    where: { token },
    include: { user: { select: { id: true, email: true, name: true, mfaEnabled: true } } },
  });

  if (!session || session.expiresAt < new Date()) {
    // Clean up expired session
    if (session) {
      await db.session.delete({ where: { id: session.id } });
    }
    return null;
  }

  // Update last activity (session refresh / sliding expiry)
  await db.session.update({
    where: { id: session.id },
    data: {
      lastActivity: new Date(),
      expiresAt: new Date(Date.now() + SESSION_DURATION_MS),
    },
  });

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}

export async function destroySession(token: string): Promise<void> {
  await db.session.deleteMany({ where: { token } });
}

export async function destroyAllUserSessions(userId: string, exceptToken?: string): Promise<void> {
  const where: { userId: string; token?: { not: string } } = { userId };
  if (exceptToken) where.token = { not: exceptToken };
  await db.session.deleteMany({ where });
}

// ===================== RATE LIMITING =====================

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export async function checkRateLimit(email: string): Promise<{ allowed: boolean; remainingAttempts: number; lockedUntil: Date | null }> {
  const user = await db.user.findUnique({ where: { email } });

  if (user) {
    // Check if account is locked
    const recentFailures = await db.loginAttempt.findMany({
      where: {
        userId: user.id,
        success: false,
        attemptedAt: { gt: new Date(Date.now() - LOCKOUT_DURATION_MS) },
      },
      orderBy: { attemptedAt: 'desc' },
      take: MAX_LOGIN_ATTEMPTS,
    });

    const consecutiveFailures = recentFailures.length;

    if (consecutiveFailures >= MAX_LOGIN_ATTEMPTS) {
      const lastFailure = recentFailures[0];
      const lockedUntil = new Date(lastFailure.attemptedAt.getTime() + LOCKOUT_DURATION_MS);
      if (lockedUntil > new Date()) {
        return { allowed: false, remainingAttempts: 0, lockedUntil };
      }
    }

    return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS - consecutiveFailures, lockedUntil: null };
  }

  // For non-existing users, check IP-based rate limiting via login attempts
  const recentIPAttempts = await db.loginAttempt.findMany({
    where: {
      email,
      success: false,
      attemptedAt: { gt: new Date(Date.now() - LOCKOUT_DURATION_MS) },
    },
    orderBy: { attemptedAt: 'desc' },
    take: MAX_LOGIN_ATTEMPTS,
  });

  const attempts = recentIPAttempts.length;
  return { allowed: attempts < MAX_LOGIN_ATTEMPTS, remainingAttempts: MAX_LOGIN_ATTEMPTS - attempts, lockedUntil: null };
}

export async function recordLoginAttempt(
  email: string,
  success: boolean,
  userId?: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  await db.loginAttempt.create({
    data: { userId, email, success, ipAddress, userAgent },
  });
}

// ===================== SUSPICIOUS ACTIVITY =====================

export async function checkForSuspiciousActivity(
  userId: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<{ suspicious: boolean; type: string; description: string } | null> {
  // Check for unrecognized device/user agent
  if (userAgent) {
    const recentSessions = await db.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      distinct: ['userAgent'],
      take: 5,
    });

    const knownAgents = recentSessions.map((s) => s.userAgent);
    if (knownAgents.length > 0 && !knownAgents.includes(userAgent)) {
      return {
        suspicious: true,
        type: 'unrecognized_device',
        description: `Login from a new device/browser was detected. If this was not you, please change your password immediately.`,
      };
    }
  }

  // Check for unrecognized IP
  if (ipAddress) {
    const recentIPs = await db.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      distinct: ['ipAddress'],
      take: 5,
    });

    const knownIPs = recentIPs.map((s) => s.ipAddress);
    if (knownIPs.length > 0 && !knownIPs.includes(ipAddress)) {
      return {
        suspicious: true,
        type: 'unrecognized_location',
        description: `Login from a new IP address (${ipAddress}) was detected. If this was not you, please secure your account.`,
      };
    }
  }

  return null;
}

export async function logSuspiciousActivity(
  userId: string,
  type: string,
  description: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  await db.suspiciousActivity.create({
    data: { userId, type, description, ipAddress, userAgent },
  });
}

// ===================== CSRF PROTECTION =====================

export async function createCSRFToken(userId?: string): Promise<string> {
  const token = generateCSRFToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  await db.cSRFToken.create({
    data: { token, userId, expiresAt },
  });

  return token;
}

export async function validateCSRFToken(token: string): Promise<boolean> {
  const record = await db.cSRFToken.findUnique({ where: { token } });
  if (!record || record.expiresAt < new Date()) {
    return false;
  }
  // One-time use: delete after validation
  await db.cSRFToken.delete({ where: { id: record.id } });
  return true;
}

// ===================== INPUT SANITIZATION =====================

export function sanitizeInput(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email);
}

// ===================== SESSION COOKIE HELPERS =====================

export const SESSION_COOKIE_NAME = 'excel_copilot_session';
export const CSRF_COOKIE_NAME = 'excel_copilot_csrf';

// In development (HTTP), secure cookies are rejected by browsers.
// Only set secure flag in production (HTTPS).
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export function getSessionTokenFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(';').reduce(
    (acc, c) => {
      const [key, ...val] = c.trim().split('=');
      acc[key] = val.join('=');
      return acc;
    },
    {} as Record<string, string>
  );

  return cookies[SESSION_COOKIE_NAME] || null;
}

export function getCSRFTokenFromHeader(request: Request): string | null {
  return request.headers.get('x-csrf-token');
}

export function getClientIP(request: Request): string | null {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    '127.0.0.1';
}

export function getUserAgent(request: Request): string | null {
  return request.headers.get('user-agent') || null;
}
