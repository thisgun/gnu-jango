"use client";

import { usePathname } from "next/navigation";
import { CommunityInnerShell } from "@/components/layout/CommunityInnerShell";
import type { G5ThemeLayoutShellProps } from "@/lib/theme-types";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function IpsaeLayoutShell({ config, menus = [], children }: G5ThemeLayoutShellProps) {
  const pathname = usePathname() || "/";
  const isShop = pathname === "/shop" || pathname.startsWith("/shop/");

  return (
    <div className="gt-shell">
      <SiteHeader config={config} menus={menus} isShop={isShop} overWall={pathname === "/"} />
      <div id="wrapper" className="solune-wrapper gt-body">
        <CommunityInnerShell>{children}</CommunityInnerShell>
      </div>
      <SiteFooter config={config} isShop={isShop} />
    </div>
  );
}
