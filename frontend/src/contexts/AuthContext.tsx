import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { client } from '@/lib/client';

interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
  last_login?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  signIn: () => void;
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkAuthStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await client.auth.me();
      // SDK returns AxiosResponse: { data: ... }
      const userData = response?.data ?? response;
      if (userData && typeof userData === 'object' && 'id' in userData) {
        setUser(userData as User);
      } else {
        setUser(null);
      }
    } catch (err) {
      // 401 means not logged in — not an error
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status !== 401) {
        console.error('[AuthContext] checkAuth error:', err);
        setError(err instanceof Error ? err.message : 'Auth check failed');
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // signIn redirects to OAuth provider via SDK
  const signIn = useCallback(() => {
    try {
      console.log('[AuthContext] Initiating OAuth login via client.auth.toLogin()');
      client.auth.toLogin();
    } catch (err) {
      console.error('[AuthContext] toLogin error:', err);
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      setError(null);
      await client.auth.logout();
      setUser(null);
    } catch (err) {
      console.error('[AuthContext] logout error:', err);
      setError(err instanceof Error ? err.message : 'Logout failed');
      // Still clear user locally even if server logout fails
      setUser(null);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const value: AuthContextType = {
    user,
    loading,
    error,
    signIn,
    logout,
    refetch: checkAuthStatus,
    isAdmin: user?.role === 'admin',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};