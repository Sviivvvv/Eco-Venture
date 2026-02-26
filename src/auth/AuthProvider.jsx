import React from 'react';
import axios from 'axios';
import { getToken, setToken, authHeaders } from '../services/authService';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

export const AuthStore = React.createContext(null);

export default function AuthProvider({ children }) {
  const [user, setUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  // fetches profile if a token exists
  React.useEffect(() => {
    const t = getToken();
    if (!t) { setLoading(false); return; }

    let ignore = false; // stops state updates after cleanup

    axios
      .get(`${API}/auth/me`, { headers: authHeaders() })
      .then(res => { if (!ignore) setUser(res.data); })
      .catch(() => setToken(null))
      .finally(() => { if (!ignore) setLoading(false); });

    return () => { ignore = true; }; // cleanup flag
  }, []);

  // logs in and stores session
  const login = React.useCallback(async (username, password) => {
    const { data } = await axios.post(`${API}/auth/login`, { username, password });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  // registers and stores session
  const register = React.useCallback(async (username, password) => {
    const { data } = await axios.post(`${API}/auth/register`, { username, password });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  // clears session
  const logout = React.useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  // stable context value
  const value = React.useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);

  return <AuthStore.Provider value={value}>{children}</AuthStore.Provider>;
}
