import { Suspense, type ReactNode } from "react";

import CustomerNavbar from "@/components/customer/CustomerNavbar";
import CustomerFooter from "@/components/customer/CustomerFooter";

export default function CustomerLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#101813]">
      <Suspense fallback={<div className="h-[72px] border-b border-[#edf1ee] bg-white" />}>
        <CustomerNavbar />
      </Suspense>
      <div className="flex-1">{children}</div>
      <CustomerFooter />
    </div>
  );
}