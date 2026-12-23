export type PlatformRole = "CUSTOMER" | "ADMIN";
export type AccountType = "customer" | "shopkeeper" | "admin";

export interface AuthSession {
  accessToken: string;
  userId: string;
  role: PlatformRole;
  accountType: AccountType;
  email?: string;
  exp?: number;
}

const TOKEN_KEY = "bazaarradar_access_token";
const EMAIL_KEY = "bazaarradar_user_email";
const ACCOUNT_TYPE_KEY = "bazaarradar_account_type";
const ROLE_MAP_KEY = "bazaarradar_email_roles";
const AUTH_EVENT = "bazaarradar-auth-change";

interface JwtPayload {
  sub?: string;
  role?: PlatformRole;
  exp?: number;
}

export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );

    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

function rememberEmailRole(email: string, accountType: AccountType): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(ROLE_MAP_KEY);
    const map: Record<string, AccountType> = raw ? JSON.parse(raw) : {};
    map[email.toLowerCase()] = accountType;
    window.localStorage.setItem(ROLE_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRememberedAccountType(email: string): AccountType | null {
  if (typeof window === "undefined") return null;
  const key = email.trim().toLowerCase();
  if (!key) return null;

  try {
    const raw = window.localStorage.getItem(ROLE_MAP_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, AccountType>;
    return map[key] ?? null;
  } catch {
    return null;
  }
}

export function saveAuthSession(
  accessToken: string,
  options: {
    remember: boolean;
    email?: string;
    accountType?: "customer" | "shopkeeper";
  },
): AuthSession | null {
  if (typeof window === "undefined") return null;

  const payload = decodeJwtPayload(accessToken);
  if (!payload?.sub || !payload?.role) return null;

  const resolvedAccountType: AccountType =
    payload.role === "ADMIN"
      ? "admin"
      : (options.accountType ?? "customer");

  // Clear both storages first so stale tokens don't conflict
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(EMAIL_KEY);
  window.localStorage.removeItem(ACCOUNT_TYPE_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(EMAIL_KEY);
  window.sessionStorage.removeItem(ACCOUNT_TYPE_KEY);

  const storage = options.remember
    ? window.localStorage
    : window.sessionStorage;

  storage.setItem(TOKEN_KEY, accessToken);
  storage.setItem(ACCOUNT_TYPE_KEY, resolvedAccountType);

  if (options.email) {
    storage.setItem(EMAIL_KEY, options.email);
    rememberEmailRole(options.email, resolvedAccountType);
  }

  window.dispatchEvent(new Event(AUTH_EVENT));

  return {
    accessToken,
    userId: payload.sub,
    role: payload.role,
    accountType: resolvedAccountType,
    email: options.email,
    exp: payload.exp,
  };
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;

  return (
    window.localStorage.getItem(TOKEN_KEY) ??
    window.sessionStorage.getItem(TOKEN_KEY)
  );
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;

  const accessToken = getAccessToken();
  if (!accessToken) return null;

  const payload = decodeJwtPayload(accessToken);
  if (!payload?.sub || !payload?.role) {
    clearAuthSession();
    return null;
  }

  // Auto-clear expired token
  if (payload.exp && payload.exp * 1000 <= Date.now()) {
    clearAuthSession();
    return null;
  }

  const email =
    window.localStorage.getItem(EMAIL_KEY) ??
    window.sessionStorage.getItem(EMAIL_KEY) ??
    undefined;

  const storedType = (window.localStorage.getItem(ACCOUNT_TYPE_KEY) ??
    window.sessionStorage.getItem(ACCOUNT_TYPE_KEY)) as AccountType | null;

  const accountType: AccountType =
    payload.role === "ADMIN"
      ? "admin"
      : storedType === "shopkeeper"
        ? "shopkeeper"
        : "customer";

  return {
    accessToken,
    userId: payload.sub,
    role: payload.role,
    accountType,
    email,
    exp: payload.exp,
  };
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(EMAIL_KEY);
  window.localStorage.removeItem(ACCOUNT_TYPE_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(EMAIL_KEY);
  window.sessionStorage.removeItem(ACCOUNT_TYPE_KEY);

  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function subscribeAuthChange(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}