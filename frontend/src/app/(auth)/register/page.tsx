import { Suspense } from "react";
import type { Metadata } from "next";

import RegisterForm from "@/features/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Create Account | BazaarRadar",
  description:
    "Join BazaarRadar as a customer or shopkeeper to discover local products and manage shop inventory.",
};

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-[#556259]">
          Loading registration form...
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}