import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { db, getToken, setToken } from "./db";
import type { AppUser } from "./db-types";

type AuthState =
  | { status: "loading" }
  | { status: "signed-out"; needsSetup: boolean }
  | { status: "error"; message: string }
  | { status: "signed-in"; me: AppUser };

type AuthApi = AuthState & {
  login: (username: string, password: string) => Promise<void>;
  retry: () => void;
  setupFirstOwner: (username: string, displayName: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isOwner: boolean;
  user: AppUser | null;
};

const Ctx = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const refresh = useCallback(async () => {
    if (getToken()) {
      const { data, error } = await db.rpc("app_me");
      if (!error && data) return setState({ status: "signed-in", me: data });
      setToken(null);
    }
    const { data, error } = await db.rpc("app_needs_setup");
    if (error) throw new Error(error.message);
    setState({ status: "signed-out", needsSetup: data === true });
  }, []);

  useEffect(() => {
    void refresh().catch((e: unknown) => setState({ status: "error", message: e instanceof Error ? e.message : String(e) }));
  }, [refresh]);

  const login = useCallback(async (username: string, password: string) => {
    const { data, error } = await db.rpc("app_login", { p_username: username, p_password: password });
    if (error) throw new Error(error.message);
    setToken(data.token);
    setState({ status: "signed-in", me: data.user });
  }, []);

  const setupFirstOwner = useCallback(async (username: string, displayName: string, password: string) => {
    const { error } = await db.rpc("app_setup_first_owner", { p_username: username, p_display_name: displayName, p_password: password });
    if (error) throw new Error(error.message);
    await login(username, password);
  }, [login]);

  const logout = useCallback(async () => {
    await db.rpc("app_logout").then(() => undefined, () => undefined);
    setToken(null);
    setState({ status: "signed-out", needsSetup: false });
  }, []);

  const user = state.status === "signed-in" ? state.me : null;
  return (
    <Ctx.Provider value={{ ...state, login, setupFirstOwner, logout, user, isOwner: user?.role === "owner", retry: () => { setState({ status: "loading" }); void refresh().catch((e: unknown) => setState({ status: "error", message: e instanceof Error ? e.message : String(e) })); } }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
