import { useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '../stores/authStore';

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
const STORAGE_KEY = 'lastActivityTimestamp';

/**
 * Hook that monitors user activity and automatically logs out after inactivity.
 * Uses localStorage to sync activity across tabs.
 */
export function useInactivityTimeout() {
  const { isAuthenticated, logout } = useAuthStore();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    logout();
    // Redirect to login page
    window.location.href = '/login?reason=inactivity';
  }, [logout]);

  const resetTimer = useCallback(() => {
    // Update last activity timestamp in localStorage (for cross-tab sync)
    localStorage.setItem(STORAGE_KEY, Date.now().toString());

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout
    timeoutRef.current = setTimeout(() => {
      handleLogout();
    }, INACTIVITY_TIMEOUT_MS);
  }, [handleLogout]);

  // Check if session expired on mount or when tab becomes visible
  const checkSessionExpiry = useCallback(() => {
    const lastActivity = localStorage.getItem(STORAGE_KEY);
    if (lastActivity) {
      const elapsed = Date.now() - parseInt(lastActivity, 10);
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        handleLogout();
        return true;
      }
    }
    return false;
  }, [handleLogout]);

  useEffect(() => {
    if (!isAuthenticated) {
      // Clean up if not authenticated
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      return;
    }

    // Check if already expired
    if (checkSessionExpiry()) {
      return;
    }

    // Initialize activity timestamp if not present
    if (!localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    }

    // Start the timer
    resetTimer();

    // Listen for activity events
    const handleActivity = () => {
      resetTimer();
    };

    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // Listen for storage changes (cross-tab sync)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        // Another tab updated activity, reset our timer
        resetTimer();
      }
    };
    window.addEventListener('storage', handleStorageChange);

    // Check when tab becomes visible (user might have been idle on another tab)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!checkSessionExpiry()) {
          resetTimer();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
      window.removeEventListener('storage', handleStorageChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, resetTimer, checkSessionExpiry]);

  return null;
}
