import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { api, getAccessToken, getSocketUrl, refreshSession, setAccessToken } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    refreshSession().then((session) => setUser(session?.user || null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user?._id) {
      setSocket(null);
      return undefined;
    }
    const connection = io(getSocketUrl(), {
      withCredentials: true,
      auth: (callback) => callback({ token: getAccessToken() })
    });
    setSocket(connection);
    return () => {
      connection.disconnect();
      setSocket(null);
    };
  }, [user?._id]);

  useEffect(() => {
    document.documentElement.dataset.theme = user?.theme === 'dark' ? 'dark' : 'light';
  }, [user?.theme]);

  const signIn = useCallback(async (endpoint, payload) => {
    const data = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({
    user, loading, setUser, socket,
    login: (payload) => signIn('/auth/login', payload),
    register: (payload) => signIn('/auth/register', payload),
    logout
  }), [user, loading, socket, signIn, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
