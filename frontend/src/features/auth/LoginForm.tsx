"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  ShoppingBag,
  Store,
} from "lucide-react";

import GoogleIcon from "@/components/common/GoogleIcon";
import { loginUser } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { getMyShops } from "@/lib/api/shops";
import {
  decodeJwtPayload,
  getRememberedAccountType,
  saveAuthSession,
} from "@/lib/auth/session";

type LoginAccountType = "customer" | "shopkeeper";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const roleParam = searchParams.get("role");

  const defaultLoginAs: LoginAccountType =
    roleParam === "shopkeeper" || nextPath?.startsWith("/shopkeeper")
      ? "shopkeeper"
      : "customer";

  const [loginAs, setLoginAs] = useState<LoginAccountType>(defaultLoginAs);
  const [roleManuallyPicked, setRoleManuallyPicked] = useState(
    roleParam === "shopkeeper" || Boolean(nextPath?.startsWith("/shopkeeper")),
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "info" | "success";
    text: string;
  } | null>(null);

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (!roleManuallyPicked) {
      const remembered = getRememberedAccountType(value);
      if (remembered === "shopkeeper" || remembered === "customer") {
        setLoginAs(remembered);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setStatusMessage({
        type: "error",
        text: "Please enter both your email address and password.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const tokenRes = await loginUser({
        email: trimmedEmail,
        password,
      });

      const payload = decodeJwtPayload(tokenRes.access_token);
      let resolvedAccountType: LoginAccountType = loginAs;

      if (payload?.role !== "ADMIN") {
        try {
          const myShops = await getMyShops(tokenRes.access_token);
          if (myShops.length > 0) {
            resolvedAccountType = "shopkeeper";
          }
        } catch {
          // Agar /shops/me fail ho toh selected toggle fallback rakho
        }
      }

      const session = saveAuthSession(tokenRes.access_token, {
        remember: keepSignedIn,
        email: trimmedEmail,
        accountType: resolvedAccountType,
      });

      if (!session) {
        setStatusMessage({
          type: "error",
          text: "Received an invalid session token from the server.",
        });
        return;
      }

      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : null;

      if (session.role === "ADMIN") {
        router.push("/admin/dashboard");
      } else if (session.accountType === "shopkeeper") {
        router.push(
          safeNext?.startsWith("/shopkeeper")
            ? safeNext
            : "/shopkeeper/dashboard",
        );
      } else {
        router.push(
          safeNext && !safeNext.startsWith("/shopkeeper") && !safeNext.startsWith("/admin")
            ? safeNext
            : "/search",
        );
      }
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to sign in right now. Please try again.";
      setStatusMessage({ type: "error", text: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      {/* Back Link */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#067134] transition hover:text-[#055c2a]"
      >
        <ArrowLeft size={15} strokeWidth={2.2} />
        Back to home
      </Link>

      {/* Heading */}
      <div className="mt-5">
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0c130f] sm:text-[32px]">
          Welcome back
        </h1>
        <p className="mt-2 text-[14.5px] leading-[1.55] text-[#4b574f]">
          Sign in to access local products, compare prices, and manage your
          shop.
        </p>
      </div>

      {/* Account Type Toggle */}
      <div
        role="tablist"
        aria-label="Sign in as"
        className="mt-6 grid grid-cols-2 gap-1.5 rounded-[12px] border border-[#dce8e0] bg-[#eef7f1] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={loginAs === "customer"}
          onClick={() => {
            setLoginAs("customer");
            setRoleManuallyPicked(true);
          }}
          className={`flex items-center justify-center gap-2 rounded-[9px] py-2.5 text-[13.5px] font-semibold transition ${
            loginAs === "customer"
              ? "bg-white text-[#067134] shadow-xs"
              : "text-[#425247] hover:text-[#0d1410]"
          }`}
        >
          <ShoppingBag size={15} strokeWidth={2} />
          Customer
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={loginAs === "shopkeeper"}
          onClick={() => {
            setLoginAs("shopkeeper");
            setRoleManuallyPicked(true);
          }}
          className={`flex items-center justify-center gap-2 rounded-[9px] py-2.5 text-[13.5px] font-semibold transition ${
            loginAs === "shopkeeper"
              ? "bg-white text-[#067134] shadow-xs"
              : "text-[#425247] hover:text-[#0d1410]"
          }`}
        >
          <Store size={15} strokeWidth={2} />
          Shopkeeper
        </button>
      </div>

      {/* Form Card */}
      <div className="mt-5 rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-[0_6px_26px_rgba(12,62,32,0.04)] sm:p-8">
        {statusMessage && (
          <div
            role="alert"
            className={`mb-5 rounded-[10px] border px-3.5 py-2.5 text-[13px] font-medium ${
              statusMessage.type === "error"
                ? "border-[#f3c6c6] bg-[#fef2f2] text-[#a62626]"
                : statusMessage.type === "success"
                  ? "border-[#cbe8d4] bg-[#edf8f0] text-[#067134]"
                  : "border-[#dbe5de] bg-[#f6faf7] text-[#334038]"
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-[13.5px] font-semibold text-[#17211b]"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              placeholder="Enter your email address"
              className="h-[44px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[14px] text-[#101813] outline-none transition placeholder:text-[#7a877f] focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-[13.5px] font-semibold text-[#17211b]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-[44px] w-full rounded-[10px] border border-[#dce4de] bg-white pl-3.5 pr-11 text-[14px] text-[#101813] outline-none transition placeholder:text-[#7a877f] focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#66736b] transition hover:text-[#17211b]"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setStatusMessage({
                    type: "info",
                    text: "Password reset flow will be available soon.",
                  })
                }
                className="text-[13px] font-semibold text-[#067134] transition hover:underline"
              >
                Forgot password?
              </button>
            </div>
          </div>

          {/* Keep me signed in */}
          <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-[#28342d]">
            <input
              type="checkbox"
              checked={keepSignedIn}
              onChange={(e) => setKeepSignedIn(e.target.checked)}
              className="h-4 w-4 rounded border-[#c4d3c9] accent-[#067134]"
            />
            <span>Keep me signed in</span>
          </label>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[#067134] text-[14.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting
              ? "Signing in..."
              : loginAs === "shopkeeper"
                ? "Sign in to Shopkeeper Center"
                : "Sign in"}
          </button>
        </form>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#e8eeea]" />
          <span className="text-[12.5px] text-[#6d7a72]">Or continue with</span>
          <div className="h-px flex-1 bg-[#e8eeea]" />
        </div>

        {/* Google Auth Button */}
        <button
          type="button"
          onClick={() =>
            setStatusMessage({
              type: "info",
              text: "Google sign-in is coming soon. Please use email and password for now.",
            })
          }
          className="flex h-[45px] w-full items-center justify-center gap-2.5 rounded-[10px] border border-[#dce4de] bg-white text-[14px] font-semibold text-[#17211b] transition hover:border-[#bfd0c5] hover:bg-[#f8fbf9]"
        >
          <GoogleIcon size={18} />
          Sign in with Google
        </button>

        {/* Bottom Switch Link */}
        <p className="mt-6 text-center text-[13.5px] text-[#4b574f]">
          New to BazaarRadar?{" "}
          <Link
            href={
              loginAs === "shopkeeper"
                ? "/register?role=shopkeeper"
                : "/register"
            }
            className="font-semibold text-[#067134] transition hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}