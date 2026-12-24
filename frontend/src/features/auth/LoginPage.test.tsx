/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { LoginPage } from './LoginPage';
import { AuthProvider, AuthContext, type AuthContextValue } from './AuthContext';
import { route as loginRoute } from './route';
import { AppShell } from '../../shell/AppShell';

vi.mock('../../hooks/useFailedRuns', () => ({ useFailedRuns: () => ({ state: 'known', count: 0 }) }));
vi.mock('../../shell/connection', () => ({ ensureNetworkListeners: () => {}, installFetchObserver: () => () => {}, useConnectionState: () => 'partial' }));

const mountShell = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route element={<AppShell />}>
        <Route path="*" element={<main className="sn-page__main" id="main"><p>page</p></main>} />
      </Route>
    </Routes>
  </MemoryRouter>,
);

describe('LoginPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders the registered route with its required auth provider', async () => {
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(
      JSON.stringify({ authenticated: false, user: null }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ));
    render(<MemoryRouter>{loginRoute.element}</MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Sign in', level: 2 })).toBeDefined();
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/auth/me'), expect.objectContaining({ method: 'GET' }),
    ));
  });

  it('renders login form elements with design system components', () => {
    const mockContext: AuthContextValue = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn<(username: string, password?: string) => Promise<void>>().mockResolvedValue(),
      logout: vi.fn<() => Promise<void>>().mockResolvedValue(),
      checkAuth: vi.fn<() => Promise<void>>().mockResolvedValue(),
    };

    render(
      <AuthContext.Provider value={mockContext}>
        <LoginPage />
      </AuthContext.Provider>
    );

    expect(screen.getByRole('heading', { name: 'SongNodes', level: 1 })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Sign in', level: 2 })).toBeDefined();
    expect(screen.getByLabelText(/username or email/i)).toBeDefined();
    expect(screen.getByLabelText(/password/i)).toBeDefined();

    const submitBtn = screen.getByRole('button', { name: /sign in with duo mfa/i });
    expect(submitBtn).toBeDefined();
    expect(submitBtn.hasAttribute('disabled')).toBe(false);
    expect(submitBtn.getAttribute('aria-disabled')).toBeNull();
  });

  it('shows empty sign in fields with no example account and no password dots (INP-054, FP9)', () => {
    const mockContext: AuthContextValue = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn<(username: string, password?: string) => Promise<void>>().mockResolvedValue(),
      logout: vi.fn<() => Promise<void>>().mockResolvedValue(),
      checkAuth: vi.fn<() => Promise<void>>().mockResolvedValue(),
    };

    render(
      <AuthContext.Provider value={mockContext}>
        <LoginPage />
      </AuthContext.Provider>
    );

    const usernameInput = screen.getByLabelText(/username or email/i);
    const passwordInput = screen.getByLabelText(/password/i);
    expect(usernameInput.hasAttribute('placeholder')).toBe(false);
    expect(passwordInput.hasAttribute('placeholder')).toBe(false);
  });

  it('keeps Sign in enabled and shows field errors on press, focusing the first empty field (FP13, INP-058)', () => {
    const mockContext: AuthContextValue = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn<(username: string, password?: string) => Promise<void>>().mockResolvedValue(),
      logout: vi.fn<() => Promise<void>>().mockResolvedValue(),
      checkAuth: vi.fn<() => Promise<void>>().mockResolvedValue(),
    };

    render(
      <AuthContext.Provider value={mockContext}>
        <LoginPage />
      </AuthContext.Provider>
    );

    const usernameInput = screen.getByLabelText(/username or email/i);
    const passwordInput = screen.getByLabelText(/password/i);
    if (!(usernameInput instanceof HTMLInputElement) || !(passwordInput instanceof HTMLInputElement)) {
      throw new Error('Expected HTMLInputElement');
    }

    const submitBtn = screen.getByRole('button', { name: /sign in with duo mfa/i });
    expect(submitBtn.hasAttribute('disabled')).toBe(false);
    expect(screen.queryByText('Enter your username or email.')).toBeNull();

    fireEvent.click(submitBtn);
    expect(screen.getByText('Enter your username or email.')).toBeDefined();
    expect(screen.getByText('Enter your password.')).toBeDefined();
    expect(usernameInput.getAttribute('aria-invalid')).toBe('true');
    expect(passwordInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(usernameInput);
    expect(mockContext.login).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(usernameInput, { target: { value: 'markus@songnodes.local' } });
    fireEvent.blur(usernameInput);
    expect(screen.queryByText('Enter your username or email.')).toBeNull();
    expect(screen.getByText('Enter your password.')).toBeDefined();

    fireEvent.click(submitBtn);
    expect(document.activeElement).toBe(passwordInput);

    fireEvent.change(passwordInput, { target: { value: 'super-secret-password' } });
    expect(passwordInput.value).toBe('super-secret-password');
    expect(submitBtn.hasAttribute('disabled')).toBe(false);
  });

  it('submits credentials and calls login on form submission', async () => {
    const mockLogin = vi.fn<(username: string, password?: string) => Promise<void>>().mockResolvedValue();
    const mockSuccess = vi.fn<() => void>();
    const mockContext: AuthContextValue = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      logout: vi.fn<() => Promise<void>>().mockResolvedValue(),
      checkAuth: vi.fn<() => Promise<void>>().mockResolvedValue(),
    };

    render(
      <AuthContext.Provider value={mockContext}>
        <LoginPage onSuccess={mockSuccess} />
      </AuthContext.Provider>
    );

    fireEvent.change(screen.getByLabelText(/username or email/i), { target: { value: 'markus@songnodes.local' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'secret' } });

    const submitBtn = screen.getByRole('button', { name: /sign in with duo mfa/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('markus@songnodes.local', 'secret');
      expect(mockSuccess).toHaveBeenCalled();
    });
  });

  it('displays error banner when login rejects with an error message', async () => {
    const mockLogin = vi.fn<(username: string, password?: string) => Promise<void>>()
      .mockRejectedValue(new Error('Invalid username or password'));

    const mockContext: AuthContextValue = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      logout: vi.fn<() => Promise<void>>().mockResolvedValue(),
      checkAuth: vi.fn<() => Promise<void>>().mockResolvedValue(),
    };

    render(
      <AuthContext.Provider value={mockContext}>
        <LoginPage />
      </AuthContext.Provider>
    );

    fireEvent.change(screen.getByLabelText(/username or email/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrong-pass' } });

    fireEvent.click(screen.getByRole('button', { name: /sign in with duo mfa/i }));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toBeDefined();
      expect(alert.textContent).toContain('Invalid username or password');
    });
  });

  it('renders authenticated state and sign out button when logged in', () => {
    const mockLogout = vi.fn<() => Promise<void>>().mockResolvedValue();
    const mockContext: AuthContextValue = {
      user: { email: 'admin@songnodes.local', name: 'Admin' },
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn<(username: string, password?: string) => Promise<void>>().mockResolvedValue(),
      logout: mockLogout,
      checkAuth: vi.fn<() => Promise<void>>().mockResolvedValue(),
    };

    render(
      <AuthContext.Provider value={mockContext}>
        <LoginPage />
      </AuthContext.Provider>
    );

    expect(screen.getByText(/admin@songnodes.local/i)).toBeDefined();
    const signOutBtn = screen.getByRole('button', { name: /sign out/i });
    expect(signOutBtn).toBeDefined();

    fireEvent.click(signOutBtn);
    expect(mockLogout).toHaveBeenCalled();
  });
});

describe('AuthProvider & useAuth Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('checks /api/v1/auth/me on mount and populates user when session exists', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ email: 'cloudflare-user@aiwfe.com', name: 'Cloudflare User' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/auth/me'),
        expect.objectContaining({ method: 'GET' })
      );
      expect(screen.getByText(/cloudflare-user@aiwfe.com/i)).toBeDefined();
    });
  });

  it('redirects to duo_auth_url on successful login', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ duo_auth_url: 'https://api-123.duosecurity.com/oauth/v1/authorize?state=abc' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    vi.stubGlobal('fetch', fetchMock);

    const originalLocation = window.location;
    let redirectedUrl = '';
    const locationMock = Object.create(originalLocation) as Location;
    Object.defineProperty(locationMock, 'href', {
      configurable: true,
      set: (val: string) => {
        redirectedUrl = val;
      },
      get: () => redirectedUrl,
    });
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: locationMock,
    });

    try {
      render(
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/username or email/i)).toBeDefined();
      });

      fireEvent.change(screen.getByLabelText(/username or email/i), { target: { value: 'dj@songnodes.local' } });
      fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'mypassword' } });

      fireEvent.click(screen.getByRole('button', { name: /sign in with duo mfa/i }));

      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('/api/v1/auth/login'),
          expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ username: 'dj@songnodes.local', password: 'mypassword' }),
          })
        );
        expect(redirectedUrl).toBe('https://api-123.duosecurity.com/oauth/v1/authorize?state=abc');
      });
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});

const headerOf = (c: HTMLElement): HTMLElement => {
  const h = c.querySelector<HTMLElement>('header.sn-app-header');
  if (!h) throw new Error('AppHeader not rendered');
  return h;
};

describe('AppShell on the signed-out sign-in page (IR9, PAT-081)', () => {
  afterEach(() => { cleanup(); });

  it('on /login the AppHeader holds the wordmark only and the NavDrawer cannot be opened', () => {
    const { container } = mountShell('/login');
    const header = headerOf(container);
    expect(within(header).getByText('SongNodes')).toBeDefined();
    expect(within(header).queryAllByRole('button')).toHaveLength(0);
    expect(header.querySelector('.sn-app-header__title')).toBeNull();
    expect(header.querySelector('.sn-app-header__conn')).toBeNull();
    expect(header.querySelector('.sn-app-header__search')).toBeNull();
    expect(container.ownerDocument.getElementById('sn-nav')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open navigation' })).toBeNull();
  });

  it('signed-in routes keep the full AppHeader and the NavDrawer', () => {
    const { container } = mountShell('/library');
    const header = headerOf(container);
    expect(within(header).getByRole('button', { name: 'Open navigation' })).toBeDefined();
    expect(within(header).getByRole('button', { name: 'More actions' })).toBeDefined();
    expect(header.querySelector('.sn-app-header__title')).not.toBeNull();
    expect(header.querySelector('.sn-pill.sn-app-header__conn')).not.toBeNull();
    expect(container.ownerDocument.getElementById('sn-nav')).not.toBeNull();
  });
});
