import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthStore } from '../auth/AuthProvider.jsx';

export default function Login() {
  const { user, loading, login, register } = React.useContext(AuthStore);
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const redirect = sp.get('redirect') || '/account';

  // form state
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');


  React.useEffect(() => {
    if (!loading && user) nav(redirect, { replace: true });
  }, [loading, user, redirect, nav]);

  // try login
  const doLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await login(username.trim(), password);
      nav(redirect, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.error || 'Login failed');
    }
  };

  // quick register
  const doRegister = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await register(username.trim(), password);
      nav(redirect, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.error || 'Register failed');
    }
  };

  return (
    <div className="max-w-md mx-auto panel border border-token rounded-2xl p-6">
      <h1 className="text-2xl font-semibold mb-4">Sign in</h1>

      {/* inline error log*/}
      {error && (
        <div className="mb-3 text-red-600" role="alert" aria-live="polite">
          {error}
        </div>
      )}

      {/* login form */}
      <form className="space-y-3" onSubmit={doLogin} noValidate>
        <label htmlFor="username" className="sr-only">Username</label>
        <input
          id="username"
          name="username"
          className="rounded px-3 py-2 w-full"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />

        <label htmlFor="password" className="sr-only">Password</label>
        <input
          id="password"
          name="password"
          className="rounded px-3 py-2 w-full"
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
          aria-invalid={Boolean(error)}
        />

        <button type="submit" className="px-4 py-2 rounded btn-cta w-full">
          Login
        </button>
      </form>

      <div className="text-center my-3 text-sm text-muted">or</div>

      {/* register shortcut */}
      <form onSubmit={doRegister}>
        <button type="submit" className="px-4 py-2 rounded border w-full">
          Create account
        </button>
      </form>
    </div>
  );
}
