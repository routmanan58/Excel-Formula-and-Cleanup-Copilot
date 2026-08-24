'use client';

import { useEffect, useCallback } from 'react';
import { useAuthStore } from '@/lib/auth-store';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { checkSession, isAuthenticated, isLoading } = useAuthStore();

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Session keepalive: refresh every 5 minutes
  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      checkSession();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [isAuthenticated, checkSession]);

  // Inactivity timeout: warn at 25 min, logout at 30 min
  const handleActivity = useCallback(() => {
    sessionStorage.setItem('last_activity', Date.now().toString());
    sessionStorage.removeItem('inactivity_warned');
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    sessionStorage.setItem('last_activity', Date.now().toString());

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, handleActivity));

    const inactivityCheck = setInterval(() => {
      const lastActivityStr = sessionStorage.getItem('last_activity');
      const lastActivity = lastActivityStr ? parseInt(lastActivityStr, 10) : Date.now();
      const inactiveMs = Date.now() - lastActivity;

      // Warn at 25 minutes of inactivity
      if (inactiveMs > 25 * 60 * 1000 && inactiveMs < 30 * 60 * 1000) {
        const warned = sessionStorage.getItem('inactivity_warned');
        if (!warned) {
          sessionStorage.setItem('inactivity_warned', 'true');
          useAuthStore.getState().showInactivityWarning();
        }
      }

      // Force logout at 30 minutes of inactivity
      if (inactiveMs >= 30 * 60 * 1000) {
        useAuthStore.getState().logout();
      }
    }, 60 * 1000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, handleActivity));
      clearInterval(inactivityCheck);
    };
  }, [isAuthenticated, handleActivity]);

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center arctic-gradient">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center cyan-glow animate-pulse">
            <svg className="w-6 h-6 text-[oklch(0.75_0.18_195)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <p className="text-sm text-[oklch(0.50_0.01_250)]">Securing your session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
