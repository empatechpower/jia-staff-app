import React, { createContext, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { api, SessionExpiredError, TOKEN_KEY, USER_ID_KEY } from "./api";
import { isStaffRole, roleFromMeResponse } from "./role";

type AuthState = {
  loading: boolean;
  signedIn: boolean;
  isStaff: boolean;
  role: string;
  staffId: string;
  userId: string;
  email: string;
};

type AuthContextValue = AuthState & {
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY_IDENTITY = { isStaff: false, role: "", staffId: "", userId: "" };

// Resolves the signed-in account's role and, only for staff, the Employee record id
// used throughout the staff screens (same chain the web app uses) — a customer has
// no Employee record, so that lookup is skipped entirely for them.
async function resolveIdentity(): Promise<{ isStaff: boolean; role: string; staffId: string; userId: string }> {
  const me: any = await api.user.me();
  const role = roleFromMeResponse(me) ?? "";
  const userId: string = me?.response?._id ?? me?.response?.user?._id ?? "";
  if (!isStaffRole(role)) return { isStaff: false, role, staffId: "", userId };
  if (!userId) return { isStaff: true, role, staffId: "", userId };
  const emp: any = await api.user.employeeId(userId);
  return { isStaff: true, role, staffId: emp?.response?.employee_id ?? "", userId };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    loading: true,
    signedIn: false,
    ...EMPTY_IDENTITY,
    email: "",
  });

  useEffect(() => {
    (async () => {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      const email = (await SecureStore.getItemAsync("jia_email")) ?? "";
      if (!token) {
        setState({ loading: false, signedIn: false, ...EMPTY_IDENTITY, email: "" });
        return;
      }
      try {
        const identity = await resolveIdentity();
        setState({ loading: false, signedIn: true, ...identity, email });
      } catch (e) {
        if (e instanceof SessionExpiredError) await clearSession();
        setState({ loading: false, signedIn: false, ...EMPTY_IDENTITY, email: "" });
      }
    })();
  }, []);

  async function clearSession() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_ID_KEY);
    await SecureStore.deleteItemAsync("jia_email");
  }

  async function persistSession(token: string, userId: string, email: string) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(USER_ID_KEY, userId);
    await SecureStore.setItemAsync("jia_email", email);
  }

  async function signIn(email: string, password: string) {
    const res: any = await api.auth.login(email, password);
    const data = res?.response;
    if (!data?.token) throw new Error("Login failed");
    await persistSession(data.token, String(data.user_id ?? ""), email);
    const identity = await resolveIdentity();
    setState({ loading: false, signedIn: true, ...identity, email });
  }

  async function signOut() {
    await clearSession();
    setState({ loading: false, signedIn: false, ...EMPTY_IDENTITY, email: "" });
  }

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
