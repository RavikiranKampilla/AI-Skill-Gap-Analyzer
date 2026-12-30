
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Github,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';
import { useAuth } from '../context/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');

type OAuthProvider = 'google' | 'github';

function startOAuth(
  provider: OAuthProvider,
  setMessage: (message: string) => void
) {
  if (!API_BASE_URL) {
    setMessage(
      'Social sign-in is not connected yet. Please try again when the backend is configured.'
    );
    return;
  }

  window.location.assign(`${API_BASE_URL}/api/auth/oauth/${provider}`);
}

function SocialSignIn({ mode }: { mode: 'login' | 'register' }) {
  const [message, setMessage] = useState('');

  return (
    <div className="social-auth">
      <div className="social-auth-buttons">
        <button
          type="button"
          className="social-auth-button"
          onClick={() => startOAuth('google', setMessage)}
        >
          <span className="google-g" aria-hidden="true">G</span>
          Continue with Google
        </button>

        <button
          type="button"
          className="social-auth-button"
          onClick={() => startOAuth('github', setMessage)}
        >
          <Github size={19} />
          Continue with GitHub
        </button>
      </div>

      {message && (
        <p className="social-auth-message" role="status">
          {message}
        </p>
      )}

      <div className="auth-divider">
        <span />
        or use your email
        <span />
      </div>

      <span className="sr-only">
        {mode === 'login'
          ? 'Sign in'
          : 'Create an account'} with your email address
      </span>
    </div>
  );
}

function AuthFrame({
  children,
  mode,
}: {
  children: ReactNode;
  mode: string;
}) {
  return (
    <div className="auth-layout">
      <aside className="auth-aside">
        <Brand light />

        <Link to="/" className="auth-home-link">
          <ArrowLeft size={17} />
          Home
        </Link>

        <div className="auth-message">
          <span className="eyebrow">THE CAREER READINESS WORKSPACE</span>

          <h1>
            See the gap.
            <br />
            Make your
            <br />
            <em>next move.</em>
          </h1>

          <p>
            Turn your resume and a target role into one clear map of what to
            learn next.
          </p>

          <div className="auth-aside-foot">
            ASSESS / PLAN / PROGRESS
          </div>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-brand">
          <Brand />
        </div>

        <div className="auth-card">
          <span className="eyebrow">{mode}</span>
          {children}
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const user = await login(email.trim(), password);

      if (user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/app', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame mode="WELCOME BACK">
      <h2>Sign in to continue</h2>
      <p className="muted">
        Pick up where you left off on your career journey.
      </p>

      <SocialSignIn mode="login" />

      <form onSubmit={submit}>
        <label htmlFor="login-email">Email address</label>

        <div className="field-icon">
          <Mail size={17} />
          <input
            id="login-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="label-row">
          <label htmlFor="login-password">Password</label>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>

        <div className="field-icon">
          <LockKeyhole size={17} />
          <input
            id="login-password"
            type={show ? 'text' : 'password'}
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            minLength={8}
          />

          <button
            type="button"
            className="field-action"
            onClick={() => setShow(!show)}
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>

        {error && (
          <p className="auth-error-message" role="alert">
            {error}
          </p>
        )}

        <button
          className="btn btn-amber btn-full"
          type="submit"
          disabled={submitting}
        >
          {submitting ? 'Signing in...' : 'Sign in'}
          {!submitting && <ArrowRight size={17} />}
        </button>
      </form>

      <p className="auth-switch">
        New to Skillspan? <Link to="/register">Create an account</Link>
      </p>

      <p className="auth-legal-notice">
        By continuing, you agree to our{' '}
        <Link to="/terms">Terms &amp; Conditions</Link> and{' '}
        <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const [show, setShow] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const { register } = useAuth();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const user = await register(name.trim(), email.trim(), password);

      if (user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/app', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create your account. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame mode="GET STARTED">
      <h2>Create your account</h2>
      <p className="muted">
        Turn your experience into a clear career plan.
      </p>

      <SocialSignIn mode="register" />

      <form onSubmit={submit}>
        <label htmlFor="register-name">Full name</label>
        <input
          id="register-name"
          className="input"
          placeholder="Your full name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          required
        />

        <label htmlFor="register-email">Email address</label>
        <input
          id="register-email"
          className="input"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <label htmlFor="register-password">Password</label>

        <div className="field-icon">
          <LockKeyhole size={17} />
          <input
            id="register-password"
            type={show ? 'text' : 'password'}
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />

          <button
            type="button"
            className="field-action"
            onClick={() => setShow(!show)}
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>

        {error && (
          <p className="auth-error-message" role="alert">
            {error}
          </p>
        )}

        <button
          className="btn btn-amber btn-full"
          type="submit"
          disabled={submitting}
        >
          {submitting ? 'Creating account...' : 'Create account'}
          {!submitting && <ArrowRight size={17} />}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>

      <p className="auth-legal-notice">
        By continuing, you agree to our{' '}
        <Link to="/terms">Terms &amp; Conditions</Link> and{' '}
        <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  return (
    <AuthFrame mode="ACCOUNT RECOVERY">
      <Link to="/login" className="back-link">
        <ArrowLeft size={15} /> Back to sign in
      </Link>

      <h2>Forgot your password?</h2>
      <p className="muted">
        Enter the email address linked to your account. We’ll send you a link
        to reset your password.
      </p>

      {sent ? (
        <div className="success-panel">
          <div className="success-mark">✓</div>
          <b>Check your inbox</b>
          <p>
            If an account exists for that email, a password reset link is on
            its way.
          </p>
          <button
            className="btn btn-dark btn-full"
            onClick={() => setSent(false)}
            type="button"
          >
            Try another email
          </button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSent(true);
          }}
        >
          <label htmlFor="forgot-email">Email address</label>

          <div className="field-icon">
            <Mail size={17} />
            <input
              id="forgot-email"
              type="email"
              placeholder="you@example.com"
              required
            />
          </div>

          <button className="btn btn-amber btn-full" type="submit">
            Send reset link <ArrowRight size={17} />
          </button>
        </form>
      )}

      <p className="auth-switch">
        Remembered your password? <Link to="/login">Sign in</Link>
      </p>

      <p className="auth-legal-notice">
        By continuing, you agree to our{' '}
        <Link to="/terms">Terms &amp; Conditions</Link> and{' '}
        <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);

  return (
    <AuthFrame mode="ACCOUNT RECOVERY">
      <h2>Set a new password</h2>
      <p className="muted">
        Choose a strong password you haven’t used before.
      </p>

      {done ? (
        <div className="success-panel">
          <div className="success-mark">✓</div>
          <b>Password updated</b>
          <p>Your password has been changed. You can now sign in.</p>
          <Link className="btn btn-dark btn-full" to="/login">
            Go to sign in
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setDone(true);
          }}
        >
          <label htmlFor="reset-password">New password</label>

          <div className="field-icon">
            <LockKeyhole size={17} />
            <input
              id="reset-password"
              type={show ? 'text' : 'password'}
              minLength={8}
              required
              placeholder="At least 8 characters"
            />

            <button
              type="button"
              className="field-action"
              onClick={() => setShow(!show)}
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            className="input"
            type="password"
            minLength={8}
            required
            placeholder="Re-enter your password"
          />

          <button className="btn btn-amber btn-full" type="submit">
            Update password <ArrowRight size={17} />
          </button>
        </form>
      )}
    </AuthFrame>
  );
}
