import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { PermissionKey } from '../rbac/permissions';
import { authApi, type AuthenticatedUserProfile } from '../utils/apiClient';

interface AuthContextValue {
  user: AuthenticatedUserProfile | null;
  firebaseUser: User | null;
  loading: boolean;
  signingIn: boolean;
  needsInitialSetup: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithCredentials: (identifier: string, password: string) => Promise<void>;
  bootstrapInitialAdmin: (payload: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<void>;
  requestPasswordReset: (identifier: string, note?: string) => Promise<string>;
  signOutUser: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  refreshUserProfile: () => Promise<void>;
  clearAuthError: () => void;
  hasPermission: (perm: PermissionKey) => boolean;
  hasAnyPermission: (perms: readonly PermissionKey[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function formatFirebaseErrorMessage(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Gmail sign-in window was closed before completing authentication.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in prompt is already open.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
    case 'auth/network-request-failed':
      return 'Network connection error while contacting sign-in service. Please try again.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'Unable to sign in with Gmail right now. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<AuthenticatedUserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [needsInitialSetup, setNeedsInitialSetup] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Store custom username/password session token strictly in memory (never localStorage)
  const customTokenRef = useRef<string | null>(null);

  const checkSetupStatus = useCallback(async () => {
    try {
      const status = await authApi.getSetupStatus();
      setNeedsInitialSetup(!status.hasUsers);
    } catch {
      setNeedsInitialSetup(false);
    }
  }, []);

  useEffect(() => {
    void checkSetupStatus();
  }, [checkSetupStatus]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        customTokenRef.current = null;
        try {
          const token = await fbUser.getIdToken();
          const profile = await authApi.getMe(token);
          setUser(profile);
          setNeedsInitialSetup(false);
          setAuthError(null);
        } catch (err) {
          console.error('Failed to authorize Gmail session:', err);
          setUser(null);
          setAuthError(
            err instanceof Error && err.message
              ? err.message
              : 'Your Google account is not authorized to access this workspace.'
          );
          await signOut(auth).catch(() => undefined);
        } finally {
          setLoading(false);
        }
        return;
      }

      // If no Firebase user and no active custom in-memory session
      if (!customTokenRef.current) {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(formatFirebaseErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signInWithCredentials = useCallback(async (identifier: string, password: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const result = await authApi.login({ identifier, password });
      customTokenRef.current = result.token;
      if (auth.currentUser) {
        await signOut(auth).catch(() => undefined);
      }
      setUser(result.user);
      setNeedsInitialSetup(false);
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message
          ? err.message
          : 'Invalid username/email or password.'
      );
      throw err;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const bootstrapInitialAdmin = useCallback(
    async (payload: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
    }) => {
      setAuthError(null);
      setSigningIn(true);
      try {
        const result = await authApi.bootstrapAdmin(payload);
        customTokenRef.current = result.token;
        setUser(result.user);
        setNeedsInitialSetup(false);
      } catch (err) {
        setAuthError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to create initial administrator account.'
        );
        throw err;
      } finally {
        setSigningIn(false);
      }
    },
    []
  );

  const requestPasswordReset = useCallback(async (identifier: string, note?: string) => {
    setAuthError(null);
    const res = await authApi.forgotPassword({ identifier, note });
    return res.message;
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    customTokenRef.current = null;
    setUser(null);
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore firebase signout error on clean reset
    }
    await checkSetupStatus();
  }, [checkSetupStatus]);

  const getIdToken = useCallback(
    async (forceRefresh = false): Promise<string | null> => {
      if (customTokenRef.current) {
        return customTokenRef.current;
      }
      const current = auth.currentUser ?? firebaseUser;
      if (!current) return null;
      return current.getIdToken(forceRefresh);
    },
    [firebaseUser]
  );

  const refreshUserProfile = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    try {
      const profile = await authApi.getMe(token);
      setUser(profile);
    } catch (err) {
      console.error('Failed to refresh user profile:', err);
    }
  }, [getIdToken]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const hasPermission = useCallback(
    (perm: PermissionKey): boolean => {
      if (!user) return false;
      return user.permissions.includes(perm);
    },
    [user]
  );

  const hasAnyPermission = useCallback(
    (perms: readonly PermissionKey[]): boolean => {
      if (!user) return false;
      if (perms.length === 0) return true;
      return perms.some((p) => user.permissions.includes(p));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        signingIn,
        needsInitialSetup,
        authError,
        signInWithGoogle,
        signInWithCredentials,
        bootstrapInitialAdmin,
        requestPasswordReset,
        signOutUser,
        getIdToken,
        refreshUserProfile,
        clearAuthError,
        hasPermission,
        hasAnyPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
