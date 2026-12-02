import { createContext, ReactNode, useContext, useState } from 'react';
import { tokenStore } from './api/client';

interface AuthState {
  isLoggedIn: boolean;
  login: (token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(tokenStore.get());
  const value: AuthState = {
    isLoggedIn: !!token,
    login: (t) => {
      tokenStore.set(t);
      setToken(t);
    },
    logout: () => {
      tokenStore.clear();
      setToken(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
