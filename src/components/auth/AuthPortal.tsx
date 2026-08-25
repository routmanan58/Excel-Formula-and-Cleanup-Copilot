'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  Shield,
  AlertTriangle,
  Clock,
  LogOut,
  Monitor,
  ChevronRight,
  RefreshCw,
  X,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';

interface PasswordValidation {
  valid: boolean;
  errors: string[];
  strength: number;
}

// Client-side password validation (mirrors server-side logic)
function clientValidatePassword(password: string, userName?: string, userEmail?: string): PasswordValidation {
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

  const common = ['password','password123','123456','12345678','qwerty','abc123','monkey','master','dragon','login','princess','football','shadow','sunshine','trustno1','iloveyou','batman','access','hello','charlie','donald','1234567','letmein','welcome','admin','passw0rd','p@ssword'];
  if (common.includes(password.toLowerCase())) {
    errors.push('This password is too common. Choose a more unique password.');
    strength = 0;
  }

  const namePart = (userName || '').toLowerCase().split(' ')[0];
  const emailPart = (userEmail || '').split('@')[0].toLowerCase();
  if (namePart && namePart.length > 2 && password.toLowerCase().includes(namePart)) {
    errors.push('Password must not contain your name');
  }
  if (emailPart && emailPart.length > 2 && password.toLowerCase().includes(emailPart)) {
    errors.push('Password must not contain your email');
  }

  strength = Math.min(4, Math.round(strength));
  return { valid: errors.length === 0, errors, strength };
}

// ===================== PASSWORD STRENGTH METER =====================
function PasswordStrengthMeter({ validation }: { validation: PasswordValidation | null }) {
  if (!validation) return null;
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  const colors = ['', 'oklch(0.65 0.22 25)', 'oklch(0.75 0.18 85)', 'oklch(0.75 0.15 160)', 'oklch(0.65 0.15 180)', 'oklch(0.65 0.22 145)'];

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-[oklch(0.50_0.01_250)]">Password Strength</span>
        <span className="text-[11px] font-medium" style={{ color: colors[validation.strength] || colors[1] }}>
          {labels[validation.strength] || 'Too short'}
        </span>
      </div>
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-all duration-300"
            style={{
              backgroundColor: i <= validation.strength ? colors[validation.strength] : 'oklch(0.22 0.03 250)',
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ===================== BACK BUTTON =====================
function BackButton({ onClick, label }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 text-xs text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors mb-6 group"
    >
      <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
      <span>{label || 'Back'}</span>
    </button>
  );
}

// ===================== LOGIN FORM =====================
function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, loginError, remainingAttempts, isLocked, lockoutMinutes, setAuthView, clearErrors } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isLocked) return;
    setIsSubmitting(true);
    await login(email, password);
    setIsSubmitting(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-md"
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[oklch(0.75_0.18_195/0.12)] flex items-center justify-center mx-auto mb-4 cyan-glow">
          <Sparkles className="w-8 h-8 text-[oklch(0.75_0.18_195)]" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Welcome Back</h1>
        <p className="text-sm text-[oklch(0.50_0.01_250)]">Sign in to your Excel Copilot account</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Email Address</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); clearErrors(); }}
              placeholder="you@example.com"
              required
              autoComplete="email"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); clearErrors(); }}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
              className="w-full h-11 pl-10 pr-12 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[oklch(0.40_0.01_250)] hover:text-[oklch(0.60_0.01_250)] transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Forgot Password Link */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => { clearErrors(); setAuthView('forgot-password'); }}
            className="text-xs text-[oklch(0.55_0.10_195)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
          >
            Forgot password?
          </button>
        </div>

        {/* Error Messages */}
        <AnimatePresence>
          {loginError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] p-3"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[oklch(0.65_0.22_25)] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm text-[oklch(0.85_0.10_25)]">{loginError}</p>
                  {remainingAttempts !== null && remainingAttempts > 0 && (
                    <p className="text-xs text-[oklch(0.60_0.08_25)] mt-1">
                      {remainingAttempts} attempt{remainingAttempts !== 1 ? 's' : ''} remaining
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Account Lockout */}
        <AnimatePresence>
          {isLocked && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.3)] p-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[oklch(0.65_0.22_25/0.2)] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-[oklch(0.65_0.22_25)]" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[oklch(0.85_0.10_25)]">Account Temporarily Locked</p>
                  <p className="text-xs text-[oklch(0.60_0.08_25)] mt-1">
                    For security, your account has been locked. Please try again in {lockoutMinutes} minutes.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Submit */}
        <button
          type="submit"
          disabled={isSubmitting || isLocked || !email.trim() || !password.trim()}
          className="w-full h-11 rounded-xl bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isSubmitting ? (
            <div className="w-4 h-4 border-2 border-[oklch(0.08_0.01_250)/0.3] border-t-[oklch(0.08_0.01_250)] rounded-full animate-spin" />
          ) : (
            <>
              Sign In
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Security Indicators */}
      <div className="mt-6 flex items-center justify-center gap-4 text-[10px] text-[oklch(0.40_0.01_250)]">
        <div className="flex items-center gap-1"><Shield className="w-3 h-3" /> Encrypted</div>
        <div className="flex items-center gap-1"><Lock className="w-3 h-3" /> Secure Session</div>
        <div className="flex items-center gap-1"><Clock className="w-3 h-3" /> 30 min Timeout</div>
      </div>

      {/* Switch to Register */}
      <p className="mt-6 text-center text-sm text-[oklch(0.50_0.01_250)]">
        Don&apos;t have an account?{' '}
        <button
          onClick={() => setAuthView('register')}
          className="text-[oklch(0.75_0.18_195)] hover:text-[oklch(0.80_0.18_195)] font-medium transition-colors"
        >
          Create Account
        </button>
      </p>
    </motion.div>
  );
}

// ===================== REGISTER FORM =====================
function RegisterForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register, registerErrors, setAuthView } = useAuthStore();
  const passwordValidation = useMemo(() => {
    if (password.length > 0) {
      return clientValidatePassword(password, name || undefined, email || undefined);
    }
    return null;
  }, [password, name, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (password !== confirmPassword) {
      useAuthStore.setState({ registerErrors: ['Passwords do not match'] });
      return;
    }

    if (passwordValidation && !passwordValidation.valid) {
      useAuthStore.setState({ registerErrors: passwordValidation.errors });
      return;
    }

    setIsSubmitting(true);
    await register(name, email, password);
    setIsSubmitting(false);
  };

  const SPECIAL_CHAR_REGEX = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/;
  const hasSpecialChar = SPECIAL_CHAR_REGEX.test(password);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-md"
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[oklch(0.75_0.18_195/0.12)] flex items-center justify-center mx-auto mb-4 cyan-glow">
          <Shield className="w-8 h-8 text-[oklch(0.75_0.18_195)]" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Create Account</h1>
        <p className="text-sm text-[oklch(0.50_0.01_250)]">Join Excel Copilot with a secure account</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Full Name (optional)</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              autoComplete="name"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          </div>
        </div>

        {/* Email */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Email Address *</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Password *</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, mixed case, number, symbol"
              required
              autoComplete="new-password"
              className="w-full h-11 pl-10 pr-12 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[oklch(0.40_0.01_250)] hover:text-[oklch(0.60_0.01_250)] transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <PasswordStrengthMeter validation={passwordValidation} />
        </div>

        {/* Confirm Password */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Confirm Password *</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              required
              autoComplete="new-password"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          </div>
        </div>

        {/* Registration Errors */}
        <AnimatePresence>
          {registerErrors.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] p-3"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[oklch(0.65_0.22_25)] mt-0.5 shrink-0" />
                <ul className="space-y-1">
                  {registerErrors.map((err, i) => (
                    <li key={i} className="text-xs text-[oklch(0.85_0.10_25)]">{err}</li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Password Requirements Info */}
        <div className="rounded-xl bg-[oklch(0.14_0.02_250/0.5)] border border-[oklch(0.25_0.03_250/0.5)] p-3">
          <p className="text-[11px] font-medium text-[oklch(0.55_0.01_250)] mb-2 flex items-center gap-1.5">
            <Shield className="w-3 h-3 text-[oklch(0.75_0.18_195)]" />
            Password Requirements
          </p>
          <ul className="space-y-1 text-[11px] text-[oklch(0.45_0.01_250)]">
            <li className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${password.length >= 8 ? 'bg-[oklch(0.65_0.22_145)]' : 'bg-[oklch(0.30_0.02_250)]'}`} />
              Minimum 8 characters
            </li>
            <li className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${/[A-Z]/.test(password) ? 'bg-[oklch(0.65_0.22_145)]' : 'bg-[oklch(0.30_0.02_250)]'}`} />
              Uppercase and lowercase letters
            </li>
            <li className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${/[0-9]/.test(password) ? 'bg-[oklch(0.65_0.22_145)]' : 'bg-[oklch(0.30_0.02_250)]'}`} />
              At least one number
            </li>
            <li className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${hasSpecialChar ? 'bg-[oklch(0.65_0.22_145)]' : 'bg-[oklch(0.30_0.02_250)]'}`} />
              At least one special character
            </li>
          </ul>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isSubmitting || !email.trim() || !password.trim() || !confirmPassword.trim()}
          className="w-full h-11 rounded-xl bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isSubmitting ? (
            <div className="w-4 h-4 border-2 border-[oklch(0.08_0.01_250)/0.3] border-t-[oklch(0.08_0.01_250)] rounded-full animate-spin" />
          ) : (
            <>
              Create Secure Account
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Security badges */}
      <div className="mt-6 flex items-center justify-center gap-4 text-[10px] text-[oklch(0.40_0.01_250)]">
        <div className="flex items-center gap-1"><Shield className="w-3 h-3" /> Bcrypt Hashed</div>
        <div className="flex items-center gap-1"><Mail className="w-3 h-3" /> OTP Verified</div>
        <div className="flex items-center gap-1"><Lock className="w-3 h-3" /> CSRF Protected</div>
      </div>

      {/* Switch to Login */}
      <p className="mt-6 text-center text-sm text-[oklch(0.50_0.01_250)]">
        Already have an account?{' '}
        <button
          onClick={() => setAuthView('login')}
          className="text-[oklch(0.75_0.18_195)] hover:text-[oklch(0.80_0.18_195)] font-medium transition-colors"
        >
          Sign In
        </button>
      </p>
    </motion.div>
  );
}

// ===================== FORGOT PASSWORD FORM =====================
function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { forgotPassword, loginError, setAuthView, clearErrors } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !email.trim()) return;
    setIsSubmitting(true);
    await forgotPassword(email);
    setIsSubmitting(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-md"
    >
      <BackButton onClick={() => { clearErrors(); setAuthView('login'); }} label="Back to Sign In" />

      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[oklch(0.75_0.18_85/0.12)] flex items-center justify-center mx-auto mb-4">
          <KeyRound className="w-8 h-8 text-[oklch(0.75_0.18_85)]" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Forgot Password</h1>
        <p className="text-sm text-[oklch(0.50_0.01_250)]">Enter your email and we&apos;ll send a verification code to reset your password.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Email Address</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); clearErrors(); }}
              placeholder="you@example.com"
              required
              autoComplete="email"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          </div>
        </div>

        <AnimatePresence>
          {loginError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] p-3"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[oklch(0.65_0.22_25)] mt-0.5 shrink-0" />
                <p className="text-sm text-[oklch(0.85_0.10_25)]">{loginError}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={isSubmitting || !email.trim()}
          className="w-full h-11 rounded-xl bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isSubmitting ? (
            <div className="w-4 h-4 border-2 border-[oklch(0.08_0.01_250)/0.3] border-t-[oklch(0.08_0.01_250)] rounded-full animate-spin" />
          ) : (
            <>
              Send Verification Code
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[oklch(0.40_0.01_250)]">
        Remember your password?{' '}
        <button
          onClick={() => { clearErrors(); setAuthView('login'); }}
          className="text-[oklch(0.75_0.18_195)] hover:text-[oklch(0.80_0.18_195)] font-medium transition-colors"
        >
          Sign In
        </button>
      </p>
    </motion.div>
  );
}

// ===================== RESET PASSWORD FORM =====================
function ResetPasswordForm() {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { resetPassword, loginError, resetPasswordErrors, pendingEmail, pendingOtp, setAuthView, clearErrors } = useAuthStore();

  const inputRefs = Array(6).fill(null).map(() => ({ current: null as HTMLInputElement | null }));

  useEffect(() => {
    if (pendingOtp && pendingOtp.length === 6) {
      setOtp(pendingOtp.split(''));
    }
  }, [pendingOtp]);

  const passwordValidation = useMemo(() => {
    if (newPassword.length > 0) {
      return clientValidatePassword(newPassword, undefined, pendingEmail || undefined);
    }
    return null;
  }, [newPassword, pendingEmail]);

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) inputRefs[index + 1].current?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) inputRefs[index - 1].current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const code = otp.join('');
    if (code.length !== 6) return;

    if (newPassword !== confirmPassword) {
      useAuthStore.setState({ resetPasswordErrors: ['Passwords do not match'] });
      return;
    }

    if (passwordValidation && !passwordValidation.valid) {
      useAuthStore.setState({ resetPasswordErrors: passwordValidation.errors });
      return;
    }

    setIsSubmitting(true);
    await resetPassword(pendingEmail || '', code, newPassword);
    setIsSubmitting(false);
  };

  const SPECIAL_CHAR_REGEX = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/;
  const hasSpecialChar = SPECIAL_CHAR_REGEX.test(newPassword);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-md"
    >
      <BackButton onClick={() => { clearErrors(); setAuthView('forgot-password'); }} label="Back" />

      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[oklch(0.75_0.18_85/0.12)] flex items-center justify-center mx-auto mb-4">
          <Shield className="w-8 h-8 text-[oklch(0.75_0.18_85)]" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Reset Password</h1>
        <p className="text-sm text-[oklch(0.50_0.01_250)]">
          Enter the 6-digit code sent to <span className="text-[oklch(0.75_0.18_195)]">{pendingEmail}</span>
        </p>
        {pendingOtp && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[oklch(0.75_0.18_195/0.08)] border border-[oklch(0.75_0.18_195/0.15)]">
            <span className="text-[11px] text-[oklch(0.60_0.01_250)]">Demo OTP:</span>
            <span className="text-sm font-mono font-bold text-[oklch(0.75_0.18_195)] tracking-widest">{pendingOtp}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* OTP Input */}
        <div className="flex justify-center gap-2">
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={inputRefs[i]}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleOtpChange(i, e.target.value)}
              onKeyDown={(e) => handleOtpKeyDown(i, e)}
              className="w-12 h-14 text-center text-xl font-bold rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          ))}
        </div>

        {/* New Password */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">New Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); clearErrors(); }}
              placeholder="Min 8 chars, mixed case, number, symbol"
              required
              autoComplete="new-password"
              className="w-full h-11 pl-10 pr-12 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[oklch(0.40_0.01_250)] hover:text-[oklch(0.60_0.01_250)] transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <PasswordStrengthMeter validation={passwordValidation} />
        </div>

        {/* Confirm Password */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[oklch(0.60_0.01_250)]">Confirm New Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[oklch(0.40_0.01_250)]" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); clearErrors(); }}
              placeholder="Re-enter your new password"
              required
              autoComplete="new-password"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-sm text-white placeholder-[oklch(0.40_0.01_250)] outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          </div>
        </div>

        {/* Error Messages */}
        <AnimatePresence>
          {(loginError || resetPasswordErrors.length > 0) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] p-3"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[oklch(0.65_0.22_25)] mt-0.5 shrink-0" />
                <div>
                  {loginError && <p className="text-sm text-[oklch(0.85_0.10_25)]">{loginError}</p>}
                  {resetPasswordErrors.length > 0 && (
                    <ul className="space-y-1">
                      {resetPasswordErrors.map((err, i) => (
                        <li key={i} className="text-xs text-[oklch(0.85_0.10_25)]">{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={isSubmitting || otp.join('').length !== 6 || !newPassword.trim() || !confirmPassword.trim()}
          className="w-full h-11 rounded-xl bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isSubmitting ? (
            <div className="w-4 h-4 border-2 border-[oklch(0.08_0.01_250)/0.3] border-t-[oklch(0.08_0.01_250)] rounded-full animate-spin" />
          ) : (
            <>
              Reset Password
              <CheckCircle2 className="w-4 h-4" />
            </>
          )}
        </button>

        <p className="text-center text-xs text-[oklch(0.40_0.01_250)]">
          Code expires in 10 minutes.{' '}
          <button
            onClick={() => { clearErrors(); setAuthView('forgot-password'); }}
            className="text-[oklch(0.75_0.18_195)] hover:text-[oklch(0.80_0.18_195)] font-medium transition-colors"
          >
            Resend code
          </button>
        </p>
      </form>
    </motion.div>
  );
}

// ===================== EMAIL VERIFICATION =====================
function EmailVerification() {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  const { verifyEmail, loginError, pendingEmail, pendingOtp } = useAuthStore();
  const inputRefs = Array(6).fill(null).map(() => ({ current: null as HTMLInputElement | null }));

  // Auto-fill OTP in demo mode
  useEffect(() => {
    if (pendingOtp && pendingOtp.length === 6) {
      const digits = pendingOtp.split('');
      setOtp(digits);
    }
  }, [pendingOtp]);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) return;
    setIsVerifying(true);
    await verifyEmail(code);
    setIsVerifying(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-md"
    >
      <BackButton onClick={() => { useAuthStore.getState().clearErrors(); useAuthStore.getState().setAuthView('login'); }} label="Back to Sign In" />

      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[oklch(0.75_0.18_195/0.12)] flex items-center justify-center mx-auto mb-4 cyan-glow">
          <Mail className="w-8 h-8 text-[oklch(0.75_0.18_195)]" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Verify Your Email</h1>
        <p className="text-sm text-[oklch(0.50_0.01_250)]">
          We sent a 6-digit code to <span className="text-[oklch(0.75_0.18_195)]">{pendingEmail}</span>
        </p>
        {pendingOtp && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[oklch(0.75_0.18_195/0.08)] border border-[oklch(0.75_0.18_195/0.15)]">
            <span className="text-[11px] text-[oklch(0.60_0.01_250)]">Demo OTP:</span>
            <span className="text-sm font-mono font-bold text-[oklch(0.75_0.18_195)] tracking-widest">{pendingOtp}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* OTP Input */}
        <div className="flex justify-center gap-2">
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={inputRefs[i]}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="w-12 h-14 text-center text-xl font-bold rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          ))}
        </div>

        {/* Error */}
        <AnimatePresence>
          {loginError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] p-3"
            >
              <p className="text-sm text-[oklch(0.85_0.10_25)]">{loginError}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={isVerifying || otp.join('').length !== 6}
          className="w-full h-11 rounded-xl bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isVerifying ? (
            <div className="w-4 h-4 border-2 border-[oklch(0.08_0.01_250)/0.3] border-t-[oklch(0.08_0.01_250)] rounded-full animate-spin" />
          ) : (
            <>
              Verify Email
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <p className="text-center text-xs text-[oklch(0.40_0.01_250)]">
          Code expires in 10 minutes. Check your spam folder if you don&apos;t see it.
        </p>
      </form>
    </motion.div>
  );
}

// ===================== MFA VERIFICATION =====================
function MFAVerification() {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  const { verifyMFA, loginError, pendingEmail, pendingMfaCode } = useAuthStore();
  const inputRefs = Array(6).fill(null).map(() => ({ current: null as HTMLInputElement | null }));

  // Auto-fill MFA code in demo mode
  useEffect(() => {
    if (pendingMfaCode && pendingMfaCode.length === 6) {
      const digits = pendingMfaCode.split('');
      setCode(digits);
    }
  }, [pendingMfaCode]);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newCode = [...code];
    newCode[index] = value.slice(-1);
    setCode(newCode);
    if (value && index < 5) inputRefs[index + 1].current?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) inputRefs[index - 1].current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mfaCode = code.join('');
    if (mfaCode.length !== 6) return;
    setIsVerifying(true);
    await verifyMFA(mfaCode);
    setIsVerifying(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-md"
    >
      <BackButton onClick={() => { useAuthStore.getState().clearErrors(); useAuthStore.getState().setAuthView('login'); }} label="Back to Sign In" />

      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-[oklch(0.75_0.18_195/0.12)] flex items-center justify-center mx-auto mb-4 cyan-glow">
          <Shield className="w-8 h-8 text-[oklch(0.75_0.18_195)]" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Two-Factor Authentication</h1>
        <p className="text-sm text-[oklch(0.50_0.01_250)]">
          Enter the 6-digit code sent to <span className="text-[oklch(0.75_0.18_195)]">{pendingEmail}</span>
        </p>
        {pendingMfaCode && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[oklch(0.75_0.18_195/0.08)] border border-[oklch(0.75_0.18_195/0.15)]">
            <span className="text-[11px] text-[oklch(0.60_0.01_250)]">Demo MFA Code:</span>
            <span className="text-sm font-mono font-bold text-[oklch(0.75_0.18_195)] tracking-widest">{pendingMfaCode}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex justify-center gap-2">
          {code.map((digit, i) => (
            <input
              key={i}
              ref={inputRefs[i]}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="w-12 h-14 text-center text-xl font-bold rounded-xl bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white outline-none transition-all focus:border-[oklch(0.75_0.18_195/0.5)] focus:ring-1 focus:ring-[oklch(0.75_0.18_195/0.2)]"
            />
          ))}
        </div>

        <AnimatePresence>
          {loginError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] p-3"
            >
              <p className="text-sm text-[oklch(0.85_0.10_25)]">{loginError}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={isVerifying || code.join('').length !== 6}
          className="w-full h-11 rounded-xl bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isVerifying ? (
            <div className="w-4 h-4 border-2 border-[oklch(0.08_0.01_250)/0.3] border-t-[oklch(0.08_0.01_250)] rounded-full animate-spin" />
          ) : (
            <>
              Verify Code
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}

// ===================== INACTIVITY WARNING =====================
function InactivityModal() {
  const { showInactivityModal, dismissInactivityWarning, logout } = useAuthStore();

  if (!showInactivityModal) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm mx-4 rounded-2xl glass-panel p-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-[oklch(0.75_0.18_85/0.15)] flex items-center justify-center mx-auto mb-4">
          <Clock className="w-6 h-6 text-[oklch(0.75_0.18_85)]" />
        </div>
        <h3 className="text-lg font-bold text-white mb-2">Session Expiring</h3>
        <p className="text-sm text-[oklch(0.60_0.01_250)] mb-6">
          You&apos;ve been inactive for 25 minutes. Your session will expire in 5 minutes for security.
        </p>
        <div className="flex gap-3">
          <button
            onClick={logout}
            className="flex-1 h-10 rounded-xl text-sm font-medium border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
          >
            Logout Now
          </button>
          <button
            onClick={dismissInactivityWarning}
            className="flex-1 h-10 rounded-xl text-sm font-medium bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] hover:bg-[oklch(0.80_0.18_195)] transition-all"
          >
            Stay Active
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ===================== SUSPICIOUS ACTIVITY ALERT =====================
function SuspiciousActivityBanner() {
  const { suspiciousAlerts, revokeOtherSessions, logout } = useAuthStore();
  const [dismissed, setDismissed] = useState(false);

  if (suspiciousAlerts.length === 0 || dismissed) return null;

  const alert = suspiciousAlerts[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl bg-[oklch(0.75_0.18_85/0.08)] border border-[oklch(0.75_0.18_85/0.2)] p-4 mb-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[oklch(0.75_0.18_85/0.15)] flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4 text-[oklch(0.75_0.18_85)]" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[oklch(0.85_0.08_85)]">Suspicious Activity Detected</p>
          <p className="text-xs text-[oklch(0.65_0.05_85)] mt-1">{alert.description}</p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => { revokeOtherSessions(); setDismissed(true); }}
              className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[oklch(0.65_0.22_145/0.15)] text-[oklch(0.65_0.22_145)] hover:bg-[oklch(0.65_0.22_145/0.25)] transition-all"
            >
              Revoke Other Sessions
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="text-xs font-medium px-3 py-1.5 rounded-lg text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.70_0.01_250)] transition-all"
            >
              Dismiss
            </button>
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-[oklch(0.40_0.01_250)] hover:text-[oklch(0.60_0.01_250)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}

// ===================== SESSION INFO BAR (in header) =====================
export function SessionBar() {
  const { user, activeSessions, logout } = useAuthStore();
  const [showMenu, setShowMenu] = useState(false);

  if (!user) return null;

  return (
    <>
      <SuspiciousActivityBanner />
      <InactivityModal />
      <div className="relative flex items-center gap-2">
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="h-8 px-3 rounded-lg flex items-center gap-2 text-xs text-[oklch(0.60_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] border border-[oklch(0.25_0.03_250)] transition-all"
        >
          <div className="w-5 h-5 rounded-full bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center">
            <span className="text-[10px] font-bold text-[oklch(0.75_0.18_195)]">
              {(user.name || user.email)[0].toUpperCase()}
            </span>
          </div>
          <span className="hidden sm:inline max-w-[120px] truncate">{user.name || user.email}</span>
        </button>

        <AnimatePresence>
          {showMenu && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.1 }}
                className="fixed inset-0 z-40"
                onClick={() => setShowMenu(false)}
              />
              <motion.div
                initial={{ opacity: 0, y: -5, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -5, scale: 0.95 }}
                className="absolute right-0 top-full mt-2 w-64 rounded-xl glass-panel p-2 z-50"
              >
                <div className="px-3 py-2 border-b border-[oklch(0.25_0.03_250)] mb-1">
                  <p className="text-sm font-medium text-white truncate">{user.name || 'User'}</p>
                  <p className="text-xs text-[oklch(0.50_0.01_250)] truncate">{user.email}</p>
                </div>

                <div className="flex items-center gap-2 px-3 py-2 text-xs text-[oklch(0.50_0.01_250)]">
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{activeSessions} active session{activeSessions !== 1 ? 's' : ''}</span>
                </div>

                <div className="flex items-center gap-2 px-3 py-2 text-xs text-[oklch(0.50_0.01_250)]">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Session auto-expires in 30 min</span>
                </div>

                <div className="border-t border-[oklch(0.25_0.03_250)] mt-1 pt-1">
                  <button
                    onClick={async () => {
                      setShowMenu(false);
                      await logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.65_0.22_25/0.1)] rounded-lg transition-all"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

// ===================== MAIN AUTH PORTAL =====================
export function AuthPortal() {
  const { authView } = useAuthStore();

  return (
    <div className="h-screen w-screen flex items-center justify-center arctic-gradient relative overflow-hidden">
      {/* Ambient Background Effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full bg-[oklch(0.75_0.18_195/0.04)] blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full bg-[oklch(0.55_0.12_200/0.04)] blur-[100px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-[oklch(0.45_0.10_210/0.03)] blur-[150px]" />
      </div>

      {/* Animated Grid Background */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03]">
        <div className="w-full h-full" style={{
          backgroundImage: 'linear-gradient(oklch(0.75 0.18 195) 1px, transparent 1px), linear-gradient(90deg, oklch(0.75 0.18 195) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }} />
      </div>

      {/* Auth Card */}
      <div className="relative z-10 w-full max-w-lg mx-4">
        <div className="rounded-2xl glass-panel p-8 md:p-10">
          <AnimatePresence mode="wait">
            {authView === 'login' && <LoginForm key="login" />}
            {authView === 'register' && <RegisterForm key="register" />}
            {authView === 'forgot-password' && <ForgotPasswordForm key="forgot-password" />}
            {authView === 'reset-password' && <ResetPasswordForm key="reset-password" />}
            {authView === 'verify-email' && <EmailVerification key="verify-email" />}
            {authView === 'verify-mfa' && <MFAVerification key="verify-mfa" />}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Security Info */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-6 text-[10px] text-[oklch(0.35_0.01_250)]">
        <div className="flex items-center gap-1.5">
          <Shield className="w-3 h-3" />
          <span>End-to-end Encrypted</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Lock className="w-3 h-3" />
          <span>HTTPS/TLS Secured</span>
        </div>
        <div className="flex items-center gap-1.5">
          <RefreshCw className="w-3 h-3" />
          <span>CSRF Protected</span>
        </div>
      </div>
    </div>
  );
}