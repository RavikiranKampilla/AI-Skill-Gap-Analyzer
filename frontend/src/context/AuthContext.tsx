import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  confirmPasswordReset as firebaseConfirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  ApiError,
  authService,
  setStoredSessionId,
  type AuthUser,
  type SessionState,
} from '../services/authService';
import { auth, googleProvider } from '../services/firebase';

type AuthContextType = {
  user: AuthUser | null;
  session: SessionState | null;
  loading: boolean;
  isAuthenticated: boolean;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: () => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<AuthUser>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (oobCode: string, newPassword: string) => Promise<void>;
  continueSession: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: (keepCurrent?: boolean) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapFirebaseError(error: unknown): Error {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid email or password.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email address already exists.');
    case 'auth/weak-password':
      return new Error('Please choose a stronger password (at least 8 characters).');
    case 'auth/popup-closed-by-user':
      return new Error('Google sign-in was cancelled.');
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return new Error('This password reset link is invalid or has expired.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a moment and try again.');
    default:
      return error instanceof Error
        ? error
        : new Error('Authentication failed. Please try again.');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState(true);
  // Keep Firebase ID token in memory only (never in localStorage/sessionStorage).
  const idTokenRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);

  const establishBackendSession = useCallback(async (firebaseUser: FirebaseUser) => {
    const idToken = await firebaseUser.getIdToken();
    idTokenRef.current = idToken;
    const response = await authService.createSession(idToken);
    setUser(response.user);
    setSession(response.session);
    return response.user;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (syncInFlightRef.current) {
        return;
      }

      if (!firebaseUser) {
        idTokenRef.current = null;
        setUser(null);
        setSession(null);
        setLoading(false);
        return;
      }

      const syncSession = async (forceRefresh: boolean) => {
        const idToken = await firebaseUser.getIdToken(forceRefresh);
        idTokenRef.current = idToken;
        const currentUser = await authService.getCurrentUser(idToken);
        const currentSession = await authService.getCurrentSession(idToken);
        setUser(currentUser);
        setSession(currentSession);
      };

      try {
        await syncSession(false);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401 && err.code === 'TOKEN_EXPIRED') {
          try {
            await syncSession(true);
            return;
          } catch (retryErr) {
            err = retryErr;
          }
        }

        // Only sign out when the backend explicitly confirms the session or token is invalid.
        // Never destroy Firebase auth on 403, 404, 422, 500, 503, or transient network errors.
        const isConfirmedAuthFailure =
          err instanceof ApiError &&
          err.status === 401 &&
          (err.code === 'SESSION_EXPIRED' ||
            err.code === 'SESSION_REVOKED' ||
            err.code === 'SESSION_MISSING' ||
            err.code === 'TOKEN_REVOKED' ||
            err.code === 'TOKEN_EXPIRED');

        if (isConfirmedAuthFailure) {
          idTokenRef.current = null;
          setStoredSessionId(null);
          setUser(null);
          setSession(null);
          await signOut(auth).catch(() => undefined);
        }
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const getIdToken = useCallback(async (forceRefresh = false): Promise<string | null> => {
    if (!auth.currentUser) {
      return null;
    }
    const token = await auth.currentUser.getIdToken(forceRefresh);
    idTokenRef.current = token;
    return token;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      syncInFlightRef.current = true;
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        return await establishBackendSession(credential.user);
      } catch (error) {
        throw mapFirebaseError(error);
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [establishBackendSession]
  );

  const loginWithGoogle = useCallback(async () => {
    syncInFlightRef.current = true;
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      return await establishBackendSession(credential.user);
    } catch (error) {
      throw mapFirebaseError(error);
    } finally {
      syncInFlightRef.current = false;
    }
  }, [establishBackendSession]);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      syncInFlightRef.current = true;
      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, { displayName: name });
        await sendEmailVerification(credential.user).catch(() => undefined);
        // Refresh token so displayName is included in claims sent to FastAPI.
        await credential.user.getIdToken(true);
        return await establishBackendSession(credential.user);
      } catch (error) {
        throw mapFirebaseError(error);
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [establishBackendSession]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      // Avoid revealing whether an email address is registered.
      if (code === 'auth/user-not-found') {
        return;
      }
      throw mapFirebaseError(error);
    }
  }, []);

  const confirmPasswordReset = useCallback(async (oobCode: string, newPassword: string) => {
    try {
      await firebaseConfirmPasswordReset(auth, oobCode, newPassword);
    } catch (error) {
      throw mapFirebaseError(error);
    }
  }, []);

  const continueSession = useCallback(async () => {
    const token = await getIdToken();
    if (!token) {
      throw new Error('Not authenticated.');
    }
    const updated = await authService.continueSession(token);
    setSession(updated);
  }, [getIdToken]);

  const logout = useCallback(async () => {
    const token = idTokenRef.current || (await getIdToken().catch(() => null));
    if (token) {
      await authService.logout(token).catch(() => undefined);
    }
    idTokenRef.current = null;
    setUser(null);
    setSession(null);
    await signOut(auth).catch(() => undefined);
  }, [getIdToken]);

  const logoutAll = useCallback(
    async (keepCurrent = false) => {
      const token = idTokenRef.current || (await getIdToken().catch(() => null));
      if (token) {
        await authService.logoutAll(token, keepCurrent);
      }
      if (!keepCurrent) {
        idTokenRef.current = null;
        setUser(null);
        setSession(null);
        await signOut(auth).catch(() => undefined);
      }
    },
    [getIdToken]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated: !!user,
        getIdToken,
        login,
        loginWithGoogle,
        register,
        requestPasswordReset,
        confirmPasswordReset,
        continueSession,
        logout,
        logoutAll,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
