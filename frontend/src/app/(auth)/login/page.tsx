import { Suspense } from "react";
import type { Metadata } from "next";

import LoginForm from "@/features/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in | BazaarRadar",
  description:
    "Sign in to BazaarRadar to explore nearby products, compare local prices, or manage your shop.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-[#556259]">
          Loading sign in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}