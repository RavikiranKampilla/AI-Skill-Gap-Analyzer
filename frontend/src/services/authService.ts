export type UserRole = 'USER' | 'ADMIN';

export type AuthUser = {
  id: string;
  firebaseUid: string;
  name: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  authProviders: string[];
};

export type SessionState = {
  session_id: string;
  created_at: string;
  last_activity_at: string;
  expires_at: string;
  seconds_remaining: number;
  warning_active: boolean;
  warning_threshold_seconds: number;
  inactivity_timeout_seconds: number;
  is_current: boolean;
};

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  errors?: { code?: string; reason?: string } | unknown;
};

type BackendUser = {
  id: string;
  firebase_uid: string;
  name: string;
  email: string;
  role: string;
  email_verified: boolean;
  auth_providers: string[];
};

type BackendSessionPayload = {
  csrf_token: string;
  user: BackendUser;
  session: SessionState;
};

export type SessionResponse = {
  user: AuthUser;
  session: SessionState;
  csrfToken: string;
};

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'
).replace(/\/$/, '');

const SESSION_ID_STORAGE_KEY = 'skillspan_session_id';

let sessionIdCache: string | null =
  typeof window !== 'undefined' ? sessionStorage.getItem(SESSION_ID_STORAGE_KEY) : null;

export function setStoredSessionId(sessionId: string | null): void {
  sessionIdCache = sessionId;
  if (typeof window === 'undefined') return;
  if (sessionId) {
    sessionStorage.setItem(SESSION_ID_STORAGE_KEY, sessionId);
  } else {
    sessionStorage.removeItem(SESSION_ID_STORAGE_KEY);
  }
}

export function getStoredSessionId(): string | null {
  if (!sessionIdCache && typeof window !== 'undefined') {
    sessionIdCache = sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
  }
  return sessionIdCache;
}

function normalizeUser(user: BackendUser): AuthUser {
  return {
    id: user.id,
    firebaseUid: user.firebase_uid,
    name: user.name,
    email: user.email,
    role: user.role.toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER',
    emailVerified: Boolean(user.email_verified),
    authProviders: user.auth_providers || [],
  };
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  idToken?: string | null
): Promise<ApiEnvelope<T>> {
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (idToken) {
    headers.set('Authorization', `Bearer ${idToken}`);
  }
  const activeSessionId = getStoredSessionId();
  if (activeSessionId && !headers.has('X-Session-ID')) {
    headers.set('X-Session-ID', activeSessionId);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload?.success) {
    const errorCode =
      payload?.errors && typeof payload.errors === 'object' && 'code' in payload.errors
        ? String((payload.errors as { code?: unknown }).code || '')
        : undefined;
    throw new ApiError(
      payload?.message || 'Something went wrong.',
      response.status,
      errorCode
    );
  }

  return payload;
}

export async function downloadApiFile(
  endpoint: string,
  fallbackFilename: string,
  idToken?: string | null
): Promise<void> {
  const headers = new Headers();
  if (idToken) {
    headers.set('Authorization', `Bearer ${idToken}`);
  }
  const activeSessionId = getStoredSessionId();
  if (activeSessionId) {
    headers.set('X-Session-ID', activeSessionId);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new ApiError(payload?.message || 'File download failed.', response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const authService = {
  async createSession(idToken: string): Promise<SessionResponse> {
    const response = await apiRequest<BackendSessionPayload>(
      '/auth/session',
      { method: 'POST' },
      idToken
    );
    setStoredSessionId(response.data.session.session_id);
    return {
      user: normalizeUser(response.data.user),
      session: response.data.session,
      csrfToken: response.data.csrf_token,
    };
  },

  async getCurrentUser(idToken: string): Promise<AuthUser> {
    const response = await apiRequest<BackendUser>('/auth/me', {}, idToken);
    return normalizeUser(response.data);
  },

  async getCurrentSession(idToken: string): Promise<SessionState> {
    const response = await apiRequest<SessionState>('/sessions/current', {}, idToken);
    if (response.data?.session_id) {
      setStoredSessionId(response.data.session_id);
    }
    return response.data;
  },

  async continueSession(idToken: string): Promise<SessionState> {
    const response = await apiRequest<SessionState>(
      '/sessions/continue',
      { method: 'POST' },
      idToken
    );
    if (response.data?.session_id) {
      setStoredSessionId(response.data.session_id);
    }
    return response.data;
  },

  async logout(idToken: string): Promise<void> {
    try {
      await apiRequest<null>('/auth/logout', { method: 'POST' }, idToken);
    } finally {
      setStoredSessionId(null);
    }
  },

  async logoutAll(idToken: string, keepCurrent = false): Promise<void> {
    await apiRequest<{ revoked_sessions: number }>(
      '/auth/logout-all',
      {
        method: 'POST',
        body: JSON.stringify({ keep_current: keepCurrent }),
      },
      idToken
    );
    if (!keepCurrent) {
      setStoredSessionId(null);
    }
  },
};
