"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, Moon, Pencil, Search, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { CartMiniPopover } from "@/components/layout/CartMiniPopover";
import type { MenuItem } from "@/components/layout/menu";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { hasShopLogo, ShopLogoPicture, shopLogoSources } from "@/components/layout/ShopLogo";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { G5ThemeConfig } from "@/lib/theme-types";
import { useAuthStore } from "@/store/auth";
import { DesktopNav } from "./desktop-nav";
import { LogoMark } from "./art";
import { MenuDrawer } from "./menu-drawer";
import { SearchDialog } from "./search-dialog";
import { useLatestNotice, useNavigation, usePublicSettings, useShippingNotice } from "./use-site-data";

const STUCK_AFTER_PX = 8;

function useIsStuck(): boolean {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const update = () => setStuck(window.scrollY > STUCK_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return stuck;
}

export function useToggleColorMode(): () => void {
  const { resolvedTheme, setTheme } = useTheme();
  return () => setTheme(resolvedTheme === "dark" ? "light" : "dark");
}

function AccountLinks({ isShop }: { isShop: boolean }) {
  const { user, isInitialized, logout } = useAuthStore();
  return (
    <ul className="gt-band__links">
      {isInitialized && user ? (
        <>
          {user.is_super_admin ? <li><a href="/admin/">관리자</a></li> : null}
          <li><Link href="/mypage">마이페이지</Link></li>
          <li><button type="button" onClick={() => void logout()}>로그아웃</button></li>
        </>
      ) : (
        <>
          <li><Link href="/login">로그인</Link></li>
          <li><Link href="/register">회원가입</Link></li>
        </>
      )}
      {isShop ? (
        <>
          <li><Link href="/shop/orders">주문조회</Link></li>
          <li><Link href="/mypage/qas">1:1 문의</Link></li>
        </>
      ) : <li><Link href="/faq">자주 묻는 질문</Link></li>}
    </ul>
  );
}

export function SiteHeader({ config, menus, isShop, over }: {
  config: G5ThemeConfig;
  menus: MenuItem[];
  isShop: boolean;
  /** 첫 화면의 큰 그림 위에 투명하게 얹혀 있다가 스크롤하면 바탕이 생긴다: 모임은 창가(wall), 가게는 배너 사진(photo). */
  over: "wall" | "photo" | null;
}) {
  const pathname = usePathname();
  const settings = usePublicSettings();
  const latestNotice = useLatestNotice(settings);
  const shippingNotice = useShippingNotice(isShop);
  const notice = shippingNotice ?? latestNotice;
  const navigation = useNavigation(menus, isShop);
  const stuck = useIsStuck();
  const user = useAuthStore((state) => state.user);
  const toggleColorMode = useToggleColorMode();
  const searchRef = useRef<HTMLDialogElement>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const shopLogo = shopLogoSources(settings, "header");
  const siteName = config.site.logoText || settings?.cf_title?.trim() || config.site.name;

  useEffect(() => {
    searchRef.current?.close();
    drawerRef.current?.close();
  }, [pathname]);

  return (
    <>
      <div className="gt-band">
        <div className="gt-band__in">
          <p className="gt-band__notice">
            {notice ? <Link href={notice.href}>{notice.subject}</Link> : <span>{config.site.description}</span>}
          </p>
          <AccountLinks isShop={isShop} />
        </div>
      </div>
      <header className={`gt-header${over ? ` gt-header--${over}` : ""}${stuck ? " is-stuck" : ""}`}>
        <div className="gt-header__in">
          <button type="button" className="gt-header__btn gt-header__menu" aria-haspopup="dialog" onClick={() => drawerRef.current?.showModal()}>
            <Menu className="gt-icon" aria-hidden="true" /><span className="gt-sr">전체 메뉴</span>
          </button>
          <p className="gt-logo">
            <Link href={isShop ? "/shop" : "/"}>
              {isShop && hasShopLogo(shopLogo)
                ? <ShopLogoPicture sources={shopLogo} alt={siteName} className="gt-logo__img" />
                : <><LogoMark /><span className="gt-logo__text">{siteName}</span></>}
            </Link>
          </p>
          <nav className="gt-side" aria-label="모임과 가게 오가기">
            <Link href="/" aria-current={isShop ? undefined : "true"}>모임</Link>
            <Link href="/shop" aria-current={isShop ? "true" : undefined}>가게</Link>
          </nav>
          <DesktopNav items={navigation.items} categories={navigation.categories} />
          <div className="gt-header__tools">
            <button type="button" className="gt-header__btn gt-header__search" aria-haspopup="dialog" onClick={() => searchRef.current?.showModal()}>
              <Search className="gt-icon" aria-hidden="true" /><span className="gt-sr">검색</span>
            </button>
            <button type="button" className="gt-header__btn gt-mode gt-mode--bar" onClick={toggleColorMode}>
              <Sun className="gt-icon" aria-hidden="true" /><Moon className="gt-icon" aria-hidden="true" />
              <span className="gt-sr">밝은 화면과 어두운 화면 바꾸기</span>
            </button>
            {user ? <NotificationBell /> : null}
            {navigation.writeHref ? (
              <a className="gt-header__btn gt-write" href={navigation.writeHref}>
                <Pencil className="gt-icon" aria-hidden="true" /><span>글쓰기</span>
              </a>
            ) : null}
            {isShop ? <CartMiniPopover /> : null}
          </div>
        </div>
      </header>
      <SearchDialog ref={searchRef} isShop={isShop} />
      <MenuDrawer
        ref={drawerRef}
        siteName={siteName}
        isShop={isShop}
        items={navigation.items}
        categories={navigation.categories}
        onSearch={() => searchRef.current?.showModal()}
        onToggleColorMode={toggleColorMode}
      />
    </>
  );
}
