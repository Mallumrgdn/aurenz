"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { clearAuth, getToken, getUser, setAuth as persistAuth } from "@/lib/api";
import type { User } from "@/types";

interface AuthCtx {
  user: User | null;
  token: string | null;
  loading: boolean;
  signOut: () => void;
  setAuth: (token: string, user: User) => void;
}

const AuthContext = createContext<AuthCtx>({
  user: null,
  token: null,
  loading: true,
  signOut: () => {},
  setAuth: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = getToken();
    const u = getUser();
    if (t && u) {
      setToken(t);
      setUser(u);
    }
    setLoading(false);
  }, []);

  function signOut() {
    clearAuth();
    setToken(null);
    setUser(null);
    router.push("/login");
  }

  function handleSetAuth(t: string, u: User) {
    // Persiste no localStorage E atualiza o estado React
    persistAuth(t, u);
    setToken(t);
    setUser(u);
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, signOut, setAuth: handleSetAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
