import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { authApi } from "../api/authApi";
import { tokenStorage } from "../../../shared/lib/tokenStorage";
import type { LoginRequest } from "../types";

interface AuthContextValue {
  isAuthenticated: boolean;
  login: (body: LoginRequest) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState<boolean>(() => tokenStorage.getAccess() !== null);

  const login = useCallback(async (body: LoginRequest): Promise<void> => {
    const res = await authApi.login(body);
    tokenStorage.setTokens(res.access, res.refresh);
    setAuthed(true);
  }, []);

  const logout = useCallback((): void => {
    tokenStorage.clear();
    setAuthed(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ isAuthenticated: authed, login, logout }),
    [authed, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
