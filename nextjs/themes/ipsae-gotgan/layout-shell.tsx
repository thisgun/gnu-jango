"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { CommunityInnerShell } from "@/components/layout/CommunityInnerShell";
import type { G5ThemeLayoutShellProps } from "@/lib/theme-types";
import { startScrollReveal } from "./scroll-reveal";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function IpsaeLayoutShell({ config, menus = [], children }: G5ThemeLayoutShellProps) {
  const pathname = usePathname() || "/";
  const isShopHome = pathname === "/shop" || pathname === "/shop/";
  const isShop = pathname === "/shop" || pathname.startsWith("/shop/");

  useEffect(startScrollReveal, []);

  return (
    <div className="gt-shell">
      <SiteHeader config={config} menus={menus} isShop={isShop} over={pathname === "/" ? "wall" : isShopHome ? "photo" : null} />
      <div id="wrapper" className="solune-wrapper gt-body">
        <CommunityInnerShell>{children}</CommunityInnerShell>
      </div>
      <SiteFooter config={config} isShop={isShop} />
    </div>
  );
}
