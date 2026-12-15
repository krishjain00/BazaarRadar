"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Eye, EyeOff, ShoppingBag, Store } from "lucide-react";

import GoogleIcon from "@/components/common/GoogleIcon";
import { loginUser, registerUser } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { saveAuthSession } from "@/lib/auth/session";

type AccountRole = "customer" | "shopkeeper";

function sanitizePhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "").trim();
  return cleaned.length > 0 ? cleaned : null;
}

export default function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole: AccountRole =
    searchParams.get("role") === "shopkeeper" ? "shopkeeper" : "customer";

  const [role, setRole] = useState<AccountRole>(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "info" | "success";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const cleanedPhone = sanitizePhone(phone);

    if (!trimmedName || !normalizedEmail || !password) {
      setStatusMessage({
        type: "error",
        text: "Please enter your full name, email address, and password.",
      });
      return;
    }

    if (
      cleanedPhone !== null &&
      (cleanedPhone.length > 15 || !/^\+?[0-9]{7,15}$/.test(cleanedPhone))
    ) {
      setStatusMessage({
        type: "error",
        text: "Enter a valid phone number (7–15 digits, optional leading +).",
      });
      return;
    }

    if (password.length < 8) {
      setStatusMessage({
        type: "error",
        text: "Password must be at least 8 characters long.",
      });
      return;
    }

    if (!agreedToTerms) {
      setStatusMessage({
        type: "error",
        text: "Please agree to the Terms of Service and Privacy Policy to continue.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Register user on backend
      await registerUser({
        name: trimmedName,
        email: normalizedEmail,
        phone: cleanedPhone,
        password,
      });

      // 2. Auto-login to receive JWT access token
      const tokenRes = await loginUser({
        email: normalizedEmail,
        password,
      });

      saveAuthSession(tokenRes.access_token, {
        remember: true,
        email: normalizedEmail,
        accountType: role,
      });

      // 3. Redirect based on selected onboarding intent
      if (role === "shopkeeper") {
        router.push("/shopkeeper/dashboard");
      } else {
        router.push("/search");
      }
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to create account right now. Please try again.";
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
          Create your account
        </h1>
        <p className="mt-2 text-[14.5px] leading-[1.55] text-[#4b574f]">
          Join our local retail network and discover what&apos;s nearby.
        </p>
      </div>

      {/* Role Selector Cards */}
      <div
        role="radiogroup"
        aria-label="Account type"
        className="mt-6 grid grid-cols-2 gap-3.5"
      >
        <button
          type="button"
          role="radio"
          aria-checked={role === "customer"}
          onClick={() => setRole("customer")}
          className={`relative flex flex-col items-start rounded-[14px] border p-4 text-left transition ${
            role === "customer"
              ? "border-[#067134] bg-[#e9f6ec] shadow-[0_2px_10px_rgba(6,113,52,0.08)]"
              : "border-[#e2eae4] bg-white hover:border-[#b7d6c2]"
          }`}
        >
          {role === "customer" && (
            <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#067134] text-white">
              <Check size={12} strokeWidth={3} />
            </span>
          )}

          <ShoppingBag
            size={20}
            strokeWidth={1.9}
            className={
              role === "customer" ? "text-[#067134]" : "text-[#556259]"
            }
          />
          <span className="mt-2.5 text-[14.5px] font-bold text-[#0d1410]">
            I&apos;m a Customer
          </span>
          <span className="mt-0.5 text-[12px] leading-[1.4] text-[#4b574f]">
            Find &amp; compare nearby products
          </span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={role === "shopkeeper"}
          onClick={() => setRole("shopkeeper")}
          className={`relative flex flex-col items-start rounded-[14px] border p-4 text-left transition ${
            role === "shopkeeper"
              ? "border-[#067134] bg-[#e9f6ec] shadow-[0_2px_10px_rgba(6,113,52,0.08)]"
              : "border-[#e2eae4] bg-white hover:border-[#b7d6c2]"
          }`}
        >
          {role === "shopkeeper" && (
            <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#067134] text-white">
              <Check size={12} strokeWidth={3} />
            </span>
          )}

          <Store
            size={20}
            strokeWidth={1.9}
            className={
              role === "shopkeeper" ? "text-[#067134]" : "text-[#556259]"
            }
          />
          <span className="mt-2.5 text-[14.5px] font-bold text-[#0d1410]">
            I&apos;m a Shopkeeper
          </span>
          <span className="mt-0.5 text-[12px] leading-[1.4] text-[#4b574f]">
            List shop, manage inventory &amp; demand
          </span>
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
          {/* Full Name */}
          <div>
            <label
              htmlFor="register-name"
              className="mb-1.5 block text-[13.5px] font-semibold text-[#17211b]"
            >
              Full Name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="h-[44px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[14px] text-[#101813] outline-none transition placeholder:text-[#7a877f] focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-[13.5px] font-semibold text-[#17211b]"
            >
              Email Address
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="h-[44px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[14px] text-[#101813] outline-none transition placeholder:text-[#7a877f] focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
            />
          </div>

          {/* Phone */}
          <div>
            <label
              htmlFor="register-phone"
              className="mb-1.5 block text-[13.5px] font-semibold text-[#17211b]"
            >
              Phone Number{" "}
              <span className="font-normal text-[#6d7a72]">(optional)</span>
            </label>
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="h-[44px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[14px] text-[#101813] outline-none transition placeholder:text-[#7a877f] focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-[13.5px] font-semibold text-[#17211b]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create password (min. 8 characters)"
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
          </div>

          {/* Terms */}
          <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-[13px] leading-[1.45] text-[#334038]">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#c4d3c9] accent-[#067134]"
            />
            <span>
              I agree to the{" "}
              <Link
                href="/#about"
                className="font-semibold text-[#067134] hover:underline"
              >
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link
                href="/#about"
                className="font-semibold text-[#067134] hover:underline"
              >
                Privacy Policy
              </Link>
            </span>
          </label>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[#067134] text-[14.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting ? "Creating account..." : "Create account"}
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
              text: "Google sign-up is coming soon. Please register using the form above.",
            })
          }
          className="flex h-[45px] w-full items-center justify-center gap-2.5 rounded-[10px] border border-[#dce4de] bg-white text-[14px] font-semibold text-[#17211b] transition hover:border-[#bfd0c5] hover:bg-[#f8fbf9]"
        >
          <GoogleIcon size={18} />
          Sign up with Google
        </button>

        {/* Bottom Switch Link */}
        <p className="mt-6 text-center text-[13.5px] text-[#4b574f]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#067134] transition hover:underline"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}