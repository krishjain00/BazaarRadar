import { apiRequest } from "./client";
import type { PlatformRole } from "@/lib/auth/session";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string | null;
  password: string;
}

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  platform_role: PlatformRole;
  account_status: "ACTIVE" | "SUSPENDED";
  created_at: string;
}

export function loginUser(payload: LoginPayload): Promise<TokenResponse> {
  return apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function registerUser(payload: RegisterPayload): Promise<UserResponse> {
  return apiRequest<UserResponse>("/auth/register", {
    method: "POST",
    body: payload,
  });
}