"use client";

import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { G5Link as Link } from "@/components/ui/g5-link";
import { useAuthStore } from "@/store/auth";
import { NavLink } from "./nav-link";
import type { NavItem } from "./use-site-data";

const ALL_PRODUCTS = "all-products";

function MemberNote() {
  const user = useAuthStore((state) => state.user);
  if (user) {
    return (
      <p className="gt-mega__note">
        <strong>{user.mb_nick || user.mb_name || user.mb_id}님, 반가워요</strong> 내가 쓴 글과 댓글을 한 번에 볼 수 있어요.
        <Link href={`/recent?mb_id=${encodeURIComponent(user.mb_id)}`}>내 글 보기</Link>
      </p>
    );
  }
  return (
    <p className="gt-mega__note">
      <strong>처음 오셨나요?</strong> 로그인하면 글을 쓰고 댓글을 남길 수 있어요.
      <Link href="/login">로그인하기</Link>
    </p>
  );
}

export function DesktopNav({ items, categories }: { items: NavItem[]; categories: NavItem[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const close = () => setOpenKey(null);

  useEffect(() => {
    if (openKey === null) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // 초점을 받으면 메뉴가 열리므로 초점을 먼저 옮기고 닫는다.
      navRef.current?.querySelector<HTMLElement>(".is-open > .gt-nav__link")?.focus();
      setOpenKey(null);
    };
    const closeOutside = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpenKey(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [openKey]);

  function menuProps(key: string) {
    return {
      onMouseEnter: () => setOpenKey(key),
      onMouseLeave: (event: MouseEvent<HTMLLIElement>) => {
        // 키보드로 안을 다니는 중이면 마우스가 스쳐도 닫지 않는다.
        if (!event.currentTarget.querySelector(":focus-visible")) close();
      },
      onBlur: (event: FocusEvent<HTMLLIElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      },
    };
  }

  function panel(key: string, children: ReactNode) {
    return <div className="gt-mega" inert={openKey !== key}>{children}</div>;
  }

  const itemClass = (key: string, item?: NavItem) =>
    `gt-nav__item${item && item.children.length === 0 ? "" : " gt-nav__item--mega"}${item?.isSale ? " is-sale" : ""}${openKey === key ? " is-open" : ""}`;

  return (
    <nav ref={navRef} className="gt-nav" aria-label="주 메뉴">
      <ul>
        {categories.length > 0 ? (
          <li className={itemClass(ALL_PRODUCTS)} {...menuProps(ALL_PRODUCTS)}>
            <button
              type="button"
              className="gt-nav__link gt-nav__all"
              aria-expanded={openKey === ALL_PRODUCTS}
              onClick={(event) => {
                // 마우스와 손가락은 올리는 순간 이미 열렸다. 키보드(detail 0)만 눌러서 여닫는다.
                const isKeyboard = event.detail === 0;
                setOpenKey((current) => (isKeyboard && current === ALL_PRODUCTS ? null : ALL_PRODUCTS));
              }}
            >
              <Menu className="gt-icon" aria-hidden="true" />전체 상품
            </button>
            {panel(ALL_PRODUCTS, (
              <ul className="gt-mega__in">
                {categories.map((category) => (
                  <li key={category.key}>
                    <NavLink item={category} className="gt-mega__title" onClick={close} />
                    {category.children.length > 0 ? (
                      <ul>{category.children.map((child) => <li key={child.key}><NavLink item={child} onClick={close} /></li>)}</ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            ))}
          </li>
        ) : null}
        {items.map((item) => item.children.length === 0 ? (
          <li key={item.key} className={itemClass(item.key, item)}><NavLink item={item} className="gt-nav__link" /></li>
        ) : (
          <li key={item.key} className={itemClass(item.key, item)} {...menuProps(item.key)} onFocus={() => setOpenKey(item.key)}>
            <NavLink item={item} className="gt-nav__link" onClick={close} isExpanded={openKey === item.key} />
            {panel(item.key, (
              <div className="gt-mega__in gt-mega__in--talk">
                <div>
                  <NavLink item={item} className="gt-mega__title" onClick={close} />
                  <ul className="gt-mega__links">
                    {item.children.map((child) => <li key={child.key}><NavLink item={child} onClick={close} /></li>)}
                  </ul>
                </div>
                <MemberNote />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </nav>
  );
}
