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
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (idToken) {
    headers.set('Authorization', `Bearer ${idToken}`);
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

export const authService = {
  async createSession(idToken: string): Promise<SessionResponse> {
    const response = await apiRequest<BackendSessionPayload>(
      '/auth/session',
      { method: 'POST' },
      idToken
    );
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
    return response.data;
  },

  async continueSession(idToken: string): Promise<SessionState> {
    const response = await apiRequest<SessionState>(
      '/sessions/continue',
      { method: 'POST' },
      idToken
    );
    return response.data;
  },

  async logout(idToken: string): Promise<void> {
    await apiRequest<null>('/auth/logout', { method: 'POST' }, idToken);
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
  },
};
