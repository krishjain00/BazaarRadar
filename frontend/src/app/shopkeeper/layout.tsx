import type { ReactNode } from "react";

import ShopkeeperShell from "@/components/shopkeeper/ShopkeeperShell";

export default function ShopkeeperLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <ShopkeeperShell>{children}</ShopkeeperShell>;
}