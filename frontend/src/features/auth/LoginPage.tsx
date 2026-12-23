import React, { useEffect, useRef, useState } from 'react';
import { Card, Title, Button, TextField } from '../../components/ds';
import { useAuth } from './AuthContext';

export interface LoginPageProps {
  onSuccess?: () => void;
}

const checkSignInFields = (name: string, pass: string) => ({
  username: name.trim() ? undefined : 'Enter your username or email.',
  password: pass ? undefined : 'Enter your password.',
});

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess }) => {
  const { login, isAuthenticated, user, logout } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sign in stays enabled at full strength; a press with an empty field shows the error under that field and moves
  // focus to the first one (Button card states, INP-058 validation on submit and blur, FBK-114).
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [invalidPress, setInvalidPress] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (invalidPress === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [invalidPress]);

  const recheckOnBlur = () => {
    if (!fieldErrors.username && !fieldErrors.password) return;
    const next = checkSignInFields(username, password);
    setFieldErrors({ username: fieldErrors.username && next.username, password: fieldErrors.password && next.password });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const next = checkSignInFields(username, password);
    if (next.username || next.password) {
      setFieldErrors(next);
      setInvalidPress((n) => n + 1);
      return;
    }

    setFieldErrors({});
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      onSuccess?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please check your credentials.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="sn-page-auth" id="main" tabIndex={-1}>
      <Title size="title-l" as="h1" className="sn-page-auth__wordmark">
        SongNodes
      </Title>

      <Card className="sn-page-auth__card">
        <div className="sn-card__head">
          <Title size="title-m" as="h2">
            Sign in
          </Title>
        </div>

        {isAuthenticated && user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div className="sn-banner" data-status="ok">
              <div className="sn-banner__body">
                <div className="sn-banner__content">
                  <span className="sn-banner__title">Signed in:</span> {user.email}
                </div>
              </div>
            </div>
            <Button kind="secondary" onClick={() => void logout()}>
              Sign Out
            </Button>
          </div>
        ) : (
          <>
            {error ? (
              <div className="sn-banner" data-status="bad" role="alert">
                <div className="sn-banner__body">
                  <div className="sn-banner__content">
                    <span className="sn-banner__title">Error:</span> {error}
                  </div>
                </div>
              </div>
            ) : null}

            <form ref={formRef} noValidate onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <TextField
                label="Username or email"
                value={username}
                onChange={setUsername}
                onBlur={recheckOnBlur}
                error={fieldErrors.username}
                type="text"
              />

              <TextField
                label="Password"
                value={password}
                onChange={setPassword}
                onBlur={recheckOnBlur}
                error={fieldErrors.password}
                type="password"
              />

              <Button
                kind="primary"
                type="submit"
                busy={submitting}
                busyLabel="Signing in..."
              >
                Sign in with Duo MFA
              </Button>
            </form>

            <div className="sn-page-auth__foot">
              <span>SongNodes security</span>
              <span>Cisco Duo two-factor protection</span>
            </div>
          </>
        )}
      </Card>
    </main>
  );
};

export default LoginPage;
