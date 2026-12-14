"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, LogOut, Menu, Search, ShoppingCart, UserRound, X } from "lucide-react";
import { usePathname } from "next/navigation";
import type { G5ThemeConfig } from "@/lib/theme-types";
import type { MenuItem } from "@/components/layout/menu";
import { isExternalMenuLink, menuAnchorTarget, menuHref } from "@/components/layout/menu";
import { buildNavigationMenus, type NavigationBoard } from "@/components/layout/navigation-menus";
import { ThemeToggle } from "@/components/theme-toggle";
import { G5Link as Link } from "@/components/ui/g5-link";
import { clientNavigationBoards, currentPathForRuntime } from "@/lib/config";
import { g5ShortHref } from "@/lib/g5-short-url";
import { useRuntimeMenus } from "@/hooks/useRuntimeMenus";
import { useAuthStore } from "@/store/auth";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { CircuitSiteConfigProvider, useCircuitThemeSettings } from "./use-theme-settings";
import { withCircuitSiteTexts } from "@/lib/circuit-theme-settings";

function SiteMenuLink({
  item,
  className,
}: {
  item: MenuItem;
  className: string;
}) {
  const href = menuHref(item.me_link);
  if (!href || href === "#") return <span className={className}>{item.me_name}</span>;

  const target = menuAnchorTarget(item.me_target);
  const external = isExternalMenuLink(item.me_link) || /^(mailto:|tel:)/i.test(href);
  if (external) {
    return (
      <a className={className} href={href} target={target} rel={target ? "noopener noreferrer" : undefined}>
        {item.me_name}
        {target ? <ArrowUpRight aria-hidden="true" size={14} /> : null}
      </a>
    );
  }

  return (
    <Link className={className} href={href} target={target} rel={target ? "noopener noreferrer" : undefined}>
      {item.me_name}
    </Link>
  );
}

function UtilityLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link className="circuit-action" href={g5ShortHref(href)} aria-label={label} title={label}>
      {children}
    </Link>
  );
}

function DesktopNavigation({ items }: { items: MenuItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const triggerRefs = useRef(new Map<number, HTMLButtonElement>());
  const itemRefs = useRef(new Map<number, HTMLLIElement>());

  function focusPanelItem(index: number) {
    window.requestAnimationFrame(() => {
      itemRefs.current.get(index)?.querySelector<HTMLAnchorElement>(".circuit-nav__panel a[href]")?.focus();
    });
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>, index: number, panelId: string) {
    const panel = document.getElementById(panelId);
    const links = Array.from(panel?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []);
    if (event.key === "Escape") {
      event.preventDefault();
      setOpenIndex(null);
      triggerRefs.current.get(index)?.focus();
      return;
    }
    if (!links.length) return;
    const currentIndex = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      links[(currentIndex + direction + links.length) % links.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      links[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      links[links.length - 1]?.focus();
    }
  }

  return (
    <nav className="circuit-nav" aria-label="주 메뉴">
      <ul className="circuit-nav__list">
        {items.map((item, index) => {
          const children = item.children ?? [];
          const hasChildren = children.length > 0;
          const panelId = "circuit-nav-panel-" + index;
          const isOpen = openIndex === index;

          return (
            <li
              key={item.me_code}
              ref={(node) => {
                if (node) itemRefs.current.set(index, node);
                else itemRefs.current.delete(index);
              }}
              className={"circuit-nav__item" + (isOpen ? " is-open" : "")}
              onMouseEnter={() => hasChildren && setOpenIndex(index)}
              onMouseLeave={() => setOpenIndex((current) => (current === index ? null : current))}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setOpenIndex((current) => (current === index ? null : current));
                }
              }}
            >
              <div className="circuit-nav__topline">
                <SiteMenuLink item={item} className="circuit-nav__link" />
                {hasChildren ? (
                  <button
                    ref={(node) => {
                      if (node) triggerRefs.current.set(index, node);
                      else triggerRefs.current.delete(index);
                    }}
                    type="button"
                    className="circuit-nav__toggle"
                    aria-label={item.me_name + " 하위 메뉴"}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex((current) => (current === index ? null : index))}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault();
                        setOpenIndex(null);
                      } else if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setOpenIndex(index);
                        focusPanelItem(index);
                      }
                    }}
                  >
                    <ChevronDown aria-hidden="true" size={15} />
                  </button>
                ) : null}
              </div>
              {hasChildren ? (
                <div
                  className="circuit-nav__panel"
                  id={panelId}
                  hidden={!isOpen}
                  aria-label={item.me_name + " 하위 메뉴"}
                  onKeyDown={(event) => handlePanelKeyDown(event, index, panelId)}
                >
                  <p className="circuit-nav__panel-title">{item.me_name}</p>
                  <ul>
                    {children.map((child) => (
                      <li key={child.me_code}>
                        <SiteMenuLink item={child} className="circuit-nav__panel-link" />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileNavigation({ items, onNavigate }: { items: MenuItem[]; onNavigate: () => void }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <nav className="circuit-mobile-nav" aria-label="모바일 주 메뉴">
      <ul>
        {items.map((item, index) => {
          const children = item.children ?? [];
          const hasChildren = children.length > 0;
          const open = openIndex === index;
          return (
            <li key={item.me_code}>
              <div className="circuit-mobile-nav__row">
                <SiteMenuLink item={item} className="circuit-mobile-nav__link" />
                {hasChildren ? (
                  <button
                    type="button"
                    aria-label={item.me_name + " 하위 메뉴"}
                    aria-expanded={open}
                    onClick={() => setOpenIndex((current) => (current === index ? null : index))}
                  >
                    <ChevronDown aria-hidden="true" size={17} />
                  </button>
                ) : null}
              </div>
              {hasChildren && open ? (
                <ul className="circuit-mobile-nav__children">
                  {children.map((child) => (
                    <li key={child.me_code}>
                      <span onClick={onNavigate}>
                        <SiteMenuLink item={child} className="circuit-mobile-nav__child" />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function CircuitShell({
  config,
  menus: initialMenus = [],
  children,
}: {
  config: G5ThemeConfig;
  menus?: MenuItem[];
  children: ReactNode;
}) {
  const settings = useCircuitThemeSettings(null);
  const siteConfig = useMemo(() => withCircuitSiteTexts(config, settings), [config, settings]);
  const pathname = currentPathForRuntime(usePathname() || "/");
  const shopRoute = pathname === "/shop" || pathname.startsWith("/shop/");
  const mypageRoute = pathname === "/mypage" || pathname.startsWith("/mypage/");
  const { user, isInitialized, logout } = useAuthStore();
  const menus = useRuntimeMenus(initialMenus);
  const [navigationBoards, setNavigationBoards] = useState<NavigationBoard[] | undefined>(undefined);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setNavigationBoards(clientNavigationBoards());
  }, []);

  const navigation = buildNavigationMenus(menus, navigationBoards);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
        menuTrigger.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  function closeMobileMenu() {
    setMobileOpen(false);
    menuTrigger.current?.focus();
  }

  const userLabel = user?.mb_nick || user?.mb_name || user?.mb_id || "마이페이지";

  return (
    <CircuitSiteConfigProvider config={siteConfig}>
    <div className="circuit-shell">
      <header className="circuit-header">
        <div className="circuit-topbar">
          <div className="circuit-container circuit-topbar__inner">
            <p>{siteConfig.site.description}</p>
            <div>
              <Link href={g5ShortHref("/boards")}>커뮤니티</Link>
              <Link href={g5ShortHref("/shop/products")}>상품 둘러보기</Link>
            </div>
          </div>
        </div>
        <div className="circuit-container circuit-header__main">
          <Link className="circuit-brand" href={g5ShortHref("/")} aria-label={siteConfig.site.name + " 홈"}>
            <span className="circuit-brand__mark" aria-hidden="true">{siteConfig.site.logoMark}</span>
            <span className="circuit-brand__copy">
              <strong>{siteConfig.site.logoText}</strong>
              <small>{siteConfig.site.name}</small>
            </span>
          </Link>
          <DesktopNavigation items={navigation} />
          <div className="circuit-header__actions">
            <UtilityLink href="/shop/search" label="상품 검색"><Search aria-hidden="true" size={18} /></UtilityLink>
            <UtilityLink href="/shop/cart" label="장바구니"><ShoppingCart aria-hidden="true" size={18} /></UtilityLink>
            {isInitialized && user ? (
              <span className="circuit-header-notification"><NotificationBell /></span>
            ) : null}
            {isInitialized ? user ? (
              <div className="circuit-account-actions">
                <UtilityLink href="/mypage" label={`${userLabel} 마이페이지`}><UserRound aria-hidden="true" size={18} /></UtilityLink>
                <button type="button" className="circuit-action" aria-label="로그아웃" title="로그아웃" onClick={() => void logout()}>
                  <LogOut aria-hidden="true" size={17} />
                </button>
              </div>
            ) : (
              <UtilityLink href="/login" label="로그인"><UserRound aria-hidden="true" size={18} /></UtilityLink>
            ) : null}
            <div className="circuit-theme-toggle"><ThemeToggle /></div>
            <button
              ref={menuTrigger}
              type="button"
              className="circuit-mobile-toggle"
              aria-label={mobileOpen ? "전체 메뉴 닫기" : "전체 메뉴 열기"}
              aria-expanded={mobileOpen}
              aria-controls="circuit-mobile-menu"
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
            </button>
          </div>
        </div>
        {mobileOpen ? (
          <div className="circuit-mobile-drawer" id="circuit-mobile-menu">
            <MobileNavigation items={navigation} onNavigate={closeMobileMenu} />
            <div className="circuit-mobile-drawer__tools">
              <Link href={g5ShortHref("/shop/cart")} onClick={closeMobileMenu}>장바구니</Link>
              {isInitialized ? user ? (
                <>
                  <Link href={g5ShortHref("/mypage")} onClick={closeMobileMenu}>{userLabel} · 마이페이지</Link>
                  <button type="button" onClick={() => { closeMobileMenu(); void logout(); }}>로그아웃</button>
                </>
              ) : <Link href={g5ShortHref("/login")} onClick={closeMobileMenu}>로그인</Link> : null}
              <span className="circuit-theme-toggle"><ThemeToggle /></span>
            </div>
          </div>
        ) : null}
      </header>
      {shopRoute || mypageRoute ? (
        <div
          id={mypageRoute ? "main-content" : undefined}
          tabIndex={mypageRoute ? -1 : undefined}
          className="circuit-main"
        >
          {children}
        </div>
      ) : (
        <main id="main-content" className="circuit-main">{children}</main>
      )}
      {!shopRoute && (
      <footer className="circuit-footer">
        <div className="circuit-container circuit-footer__inner">
          <div>
            <Link className="circuit-footer__brand" href={g5ShortHref("/")}>{siteConfig.site.logoText}</Link>
            {siteConfig.site.footerDescription ? <p>{siteConfig.site.footerDescription}</p> : null}
            <p className="circuit-footer__copyright">© {siteConfig.site.copyrightName}</p>
          </div>
          {siteConfig.site.customerCenterLines.length > 0 ? (
            <div className="circuit-footer__contact">
              {siteConfig.site.customerCenterTitle ? <strong>{siteConfig.site.customerCenterTitle}</strong> : null}
              {siteConfig.site.customerCenterLines.map((line) => <p key={line}>{line}</p>)}
            </div>
          ) : null}
          <div className="circuit-footer__links">
            <Link href={g5ShortHref("/boards")}>커뮤니티</Link>
            <Link href={g5ShortHref("/shop/products")}>상품</Link>
          </div>
        </div>
      </footer>
      )}
    </div>
    </CircuitSiteConfigProvider>
  );
}
