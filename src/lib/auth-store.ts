import { create } from 'zustand';

interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  mfaEnabled?: boolean;
}

interface SuspiciousAlert {
  id: string;
  type: string;
  description: string;
  createdAt: string;
}

interface AuthState {
  // State
  isAuthenticated: boolean;
  isLoading: boolean;
  user: AuthUser | null;
  activeSessions: number;
  suspiciousAlerts: SuspiciousAlert[];
  csrfToken: string | null;
  showInactivityModal: boolean;
  
  // Auth flow state
  authView: 'login' | 'register' | 'verify-email' | 'verify-mfa' | null;
  pendingUserId: string | null;
  pendingEmail: string | null;
  pendingOtp: string | null;
  pendingMfaCode: string | null;
  loginError: string | null;
  registerErrors: string[];
  remainingAttempts: number | null;
  isLocked: boolean;
  lockoutMinutes: number | null;

  // Actions
  setAuthView: (view: AuthState['authView']) => void;
  checkSession: () => Promise<void>;
  fetchCsrfToken: () => Promise<string>;
  register: (name: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  verifyEmail: (otp: string) => Promise<void>;
  verifyMFA: (code: string) => Promise<void>;
  logout: () => Promise<void>;
  clearErrors: () => void;
  showInactivityWarning: () => void;
  dismissInactivityWarning: () => void;
  revokeOtherSessions: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: false,
  isLoading: true,
  user: null,
  activeSessions: 0,
  suspiciousAlerts: [],
  csrfToken: null,
  showInactivityModal: false,
  authView: null,
  pendingUserId: null,
  pendingEmail: null,
  pendingOtp: null,
  pendingMfaCode: null,
  loginError: null,
  registerErrors: [],
  remainingAttempts: null,
  isLocked: false,
  lockoutMinutes: null,

  setAuthView: (view) => set({ authView: view, loginError: null, registerErrors: [] }),

  fetchCsrfToken: async () => {
    try {
      const res = await fetch('/api/auth/csrf');
      const data = await res.json();
      if (data.csrfToken) {
        set({ csrfToken: data.csrfToken });
        return data.csrfToken;
      }
    } catch (err) {
      console.error('CSRF fetch error:', err);
    }
    // Fallback
    const fallback = crypto.randomUUID();
    set({ csrfToken: fallback });
    return fallback;
  },

  checkSession: async () => {
    try {
      const res = await fetch('/api/auth/session');
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          set({
            isAuthenticated: true,
            isLoading: false,
            user: data.user,
            activeSessions: data.activeSessions,
            suspiciousAlerts: data.suspiciousAlerts || [],
            authView: null,
          });
          return;
        }
      }
      set({ isAuthenticated: false, isLoading: false, authView: 'login' });
    } catch {
      set({ isAuthenticated: false, isLoading: false, authView: 'login' });
    }
  },

  register: async (name, email, password) => {
    set({ registerErrors: [] });
    // Always fetch a fresh CSRF token (they are one-time use)
    const csrfToken = await get().fetchCsrfToken();

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, csrfToken }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.details) {
          set({ registerErrors: data.details });
        } else {
          set({ registerErrors: [data.error || 'Registration failed'] });
        }
        // Refresh CSRF token after failure
        get().fetchCsrfToken();
        return;
      }

      // Success — move to email verification
      set({
        pendingUserId: data.userId,
        pendingEmail: data.email,
        pendingOtp: data.otp || null,
        authView: 'verify-email',
      });
      // Refresh CSRF token for next step
      get().fetchCsrfToken();
    } catch {
      set({ registerErrors: ['Network error. Please check your connection.'] });
    }
  },

  login: async (email, password) => {
    set({ loginError: null, remainingAttempts: null, isLocked: false, lockoutMinutes: null });
    // Always fetch a fresh CSRF token (they are one-time use)
    const csrfToken = await get().fetchCsrfToken();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, csrfToken }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.locked) {
          set({ isLocked: true, lockoutMinutes: data.retryAfter, loginError: data.error });
        } else {
          set({ loginError: data.error, remainingAttempts: data.remainingAttempts });
        }
        get().fetchCsrfToken();
        return;
      }

      // Handle email verification required
      if (data.requireEmailVerification) {
        set({
          pendingUserId: data.userId,
          pendingEmail: data.email,
          authView: 'verify-email',
        });
        get().fetchCsrfToken();
        return;
      }

      // Handle MFA required
      if (data.requireMFA) {
        set({
          pendingUserId: data.userId,
          pendingEmail: data.email,
          pendingMfaCode: data.mfaCode,
          authView: 'verify-mfa',
        });
        get().fetchCsrfToken();
        return;
      }

      // Successful login
      sessionStorage.setItem('last_activity', Date.now().toString());
      set({
        isAuthenticated: true,
        user: data.user,
        authView: null,
        suspiciousAlerts: data.suspiciousActivity ? [data.suspiciousActivity] : [],
      });
      get().fetchCsrfToken();
    } catch {
      set({ loginError: 'Network error. Please check your connection.' });
    }
  },

  verifyEmail: async (otp) => {
    let csrfToken = get().csrfToken;
    if (!csrfToken) {
      csrfToken = await get().fetchCsrfToken();
    }

    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: get().pendingUserId, otp, csrfToken }),
      });
      const data = await res.json();

      if (!res.ok) {
        set({ loginError: data.error });
        get().fetchCsrfToken();
        return;
      }

      sessionStorage.setItem('last_activity', Date.now().toString());
      set({
        isAuthenticated: true,
        user: data.user,
        authView: null,
        pendingUserId: null,
        pendingEmail: null,
      });
      get().fetchCsrfToken();
    } catch {
      set({ loginError: 'Network error. Please try again.' });
    }
  },

  verifyMFA: async (code) => {
    let csrfToken = get().csrfToken;
    if (!csrfToken) {
      csrfToken = await get().fetchCsrfToken();
    }

    try {
      const res = await fetch('/api/auth/verify-mfa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: get().pendingUserId, mfaCode: code, csrfToken }),
      });
      const data = await res.json();

      if (!res.ok) {
        set({ loginError: data.error });
        get().fetchCsrfToken();
        return;
      }

      sessionStorage.setItem('last_activity', Date.now().toString());
      set({
        isAuthenticated: true,
        user: data.user,
        authView: null,
        pendingUserId: null,
        pendingEmail: null,
        pendingMfaCode: null,
        suspiciousAlerts: data.suspiciousActivity ? [data.suspiciousActivity] : [],
      });
      get().fetchCsrfToken();
    } catch {
      set({ loginError: 'Network error. Please try again.' });
    }
  },

  logout: async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    sessionStorage.removeItem('last_activity');
    sessionStorage.removeItem('inactivity_warned');
    set({
      isAuthenticated: false,
      user: null,
      activeSessions: 0,
      suspiciousAlerts: [],
      authView: 'login',
      pendingUserId: null,
      pendingEmail: null,
      pendingOtp: null,
      pendingMfaCode: null,
      loginError: null,
      registerErrors: [],
      remainingAttempts: null,
      isLocked: false,
      lockoutMinutes: null,
      showInactivityModal: false,
    });
    get().fetchCsrfToken();
  },

  clearErrors: () => set({ loginError: null, registerErrors: [] }),

  showInactivityWarning: () => set({ showInactivityModal: true }),
  dismissInactivityWarning: () => {
    sessionStorage.setItem('last_activity', Date.now().toString());
    set({ showInactivityModal: false });
  },

  revokeOtherSessions: async () => {
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
      const session = await get().checkSession();
    } catch {
      // ignore
    }
  },
}));
