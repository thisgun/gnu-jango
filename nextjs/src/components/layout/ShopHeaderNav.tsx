"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { ChevronRight, Menu, X } from "lucide-react";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { ShopCategory } from "@/lib/api";
import { getShopCategories } from "@/services/shop";

const PRIMARY_LINKS = [
  { href: "/shop/type-1", label: "히트상품" },
  { href: "/shop/type-2", label: "추천상품" },
  { href: "/shop/type-3", label: "최신상품" },
  { href: "/shop/type-4", label: "인기상품" },
  { href: "/shop/type-5", label: "할인상품" },
] as const;

function getVisibleCategories(categories: ShopCategory[]) {
  return categories.flatMap((category) => (
    category.ca_id === "z0" && category.children?.length
      ? category.children
      : [category]
  ));
}

function categoryHref(category: ShopCategory) {
  return `/shop/list-${encodeURIComponent(category.ca_id)}`;
}

function clearPendingMenuClose(timerRef: { current: number | null }) {
  if (timerRef.current === null) return;
  clearTimeout(timerRef.current);
  timerRef.current = null;
}

export function ShopHeaderNav() {
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuCloseTimerRef = useRef<number | null>(null);
  const suppressTriggerFocus = useRef(false);
  const id = useId();
  const categoryPanelId = `${id}-category-panel`;
  const visibleCategories = getVisibleCategories(categories);
  const activeCategory = visibleCategories.find((category) => category.ca_id === activeCategoryId)
    ?? visibleCategories[0];

  function cancelPendingMenuClose() {
    clearPendingMenuClose(menuCloseTimerRef);
  }

  function openCategoryMenu() {
    cancelPendingMenuClose();
    setIsCategoryMenuOpen(true);
  }

  function closeCategoryMenu() {
    cancelPendingMenuClose();
    setIsCategoryMenuOpen(false);
  }

  function scheduleCategoryMenuClose() {
    cancelPendingMenuClose();
    if (navRef.current?.contains(document.activeElement)) return;
    menuCloseTimerRef.current = window.setTimeout(() => {
      menuCloseTimerRef.current = null;
      if (!navRef.current?.contains(document.activeElement)) setIsCategoryMenuOpen(false);
    }, 180);
  }

  useEffect(() => () => clearPendingMenuClose(menuCloseTimerRef), []);

  useEffect(() => {
    let active = true;
    getShopCategories().then((items) => {
      if (active) setCategories(items);
    }).catch(() => {
      if (active) setCategories([]);
    }).finally(() => {
      if (active) setCategoriesLoaded(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isCategoryMenuOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      clearPendingMenuClose(menuCloseTimerRef);
      suppressTriggerFocus.current = true;
      setIsCategoryMenuOpen(false);
      triggerRef.current?.focus();
      window.setTimeout(() => { suppressTriggerFocus.current = false; }, 0);
    };
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        clearPendingMenuClose(menuCloseTimerRef);
        setIsCategoryMenuOpen(false);
      }
    };

    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
    };
  }, [isCategoryMenuOpen]);

  function closeMenuAndRestoreFocus() {
    cancelPendingMenuClose();
    suppressTriggerFocus.current = true;
    setIsCategoryMenuOpen(false);
    triggerRef.current?.focus();
    window.setTimeout(() => { suppressTriggerFocus.current = false; }, 0);
  }

  function handleCategoryTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") nextIndex = (index + 1) % visibleCategories.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") nextIndex = (index - 1 + visibleCategories.length) % visibleCategories.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = visibleCategories.length - 1;
    if (nextIndex === null || visibleCategories.length === 0) return;

    event.preventDefault();
    const nextCategory = visibleCategories[nextIndex];
    setActiveCategoryId(nextCategory.ca_id);
    navRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
  }

  return (
    <nav
      ref={navRef}
      aria-label="쇼핑몰 주요 메뉴"
      className="solune-shop-header-nav"
      onMouseLeave={scheduleCategoryMenuClose}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget as Node | null;
        if (!nextTarget || !event.currentTarget.contains(nextTarget)) setIsCategoryMenuOpen(false);
      }}
    >
      <div className="solune-shop-category-dropdown">
        <button
          ref={triggerRef}
          type="button"
          className="btn btn-sm solune-shop-category-trigger"
          aria-haspopup="dialog"
          aria-expanded={isCategoryMenuOpen}
          aria-controls={categoryPanelId}
          onMouseEnter={openCategoryMenu}
          onFocus={() => {
            if (!suppressTriggerFocus.current) openCategoryMenu();
          }}
          onClick={openCategoryMenu}
        >
          <Menu aria-hidden="true" className="size-[15px]" />
          <span>카테고리</span>
        </button>
      </div>

      <div
        id={categoryPanelId}
        className={`solune-shop-category-panel${isCategoryMenuOpen ? " is-open" : ""}`}
        role="dialog"
        aria-label="상품 카테고리"
        aria-hidden={!isCategoryMenuOpen}
        inert={!isCategoryMenuOpen}
        onMouseEnter={openCategoryMenu}
      >
        <div className="solune-shop-category-panel-heading">
          <h2>상품 카테고리</h2>
          <button
            type="button"
            className="solune-shop-category-close"
            aria-label="상품 카테고리 닫기"
            onClick={closeMenuAndRestoreFocus}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        {visibleCategories.length > 0 ? (
          <div className="solune-shop-category-panel-content">
            <div className="solune-shop-category-rail" role="tablist" aria-label="상품 분류">
              {visibleCategories.map((category, index) => {
                const isActive = activeCategory?.ca_id === category.ca_id;
                const tabId = `${id}-category-${index}`;
                return (
                  <button
                    key={category.ca_id}
                    id={tabId}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`${id}-category-content`}
                    tabIndex={isActive ? 0 : -1}
                    className={`solune-shop-category-tab${isActive ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveCategoryId(category.ca_id)}
                    onFocus={() => setActiveCategoryId(category.ca_id)}
                    onClick={() => setActiveCategoryId(category.ca_id)}
                    onKeyDown={(event) => handleCategoryTabKeyDown(event, index)}
                  >
                    <span>{category.ca_name}</span>
                    <ChevronRight aria-hidden="true" className="solune-shop-category-tab-arrow" />
                  </button>
                );
              })}
            </div>

            {activeCategory ? (
              <section
                id={`${id}-category-content`}
                className="solune-shop-category-submenu"
                role="tabpanel"
                aria-labelledby={`${id}-category-${visibleCategories.indexOf(activeCategory)}`}
                tabIndex={0}
              >
                <div className="solune-shop-category-submenu-heading">
                  <h3>{activeCategory.ca_name}</h3>
                  <Link href={categoryHref(activeCategory)} onClick={closeCategoryMenu}>
                    전체 보기 <ChevronRight aria-hidden="true" className="size-3" />
                  </Link>
                </div>
                {activeCategory.children?.length ? (
                  <div className="solune-shop-category-links">
                    {activeCategory.children.map((child) => (
                      <Link key={child.ca_id} href={categoryHref(child)} onClick={closeCategoryMenu}>
                        {child.ca_name}
                        {child.item_count ? <span>{child.item_count}</span> : null}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="solune-shop-category-empty">
                    {categoriesLoaded ? "등록된 하위 분류가 없습니다." : "상품 분류를 불러오는 중입니다."}
                  </p>
                )}
              </section>
            ) : null}
          </div>
        ) : (
          <div className="solune-shop-category-empty-state">
            <p>{categoriesLoaded ? "상품 분류를 불러오지 못했습니다." : "상품 분류를 불러오는 중입니다."}</p>
            <Link href="/shop/products" onClick={closeCategoryMenu}>전체 상품 보기</Link>
          </div>
        )}
      </div>

      <div className="solune-shop-type-nav">
        {PRIMARY_LINKS.map((item) => (
          <Link key={item.href} href={item.href} className="solune-shop-type-link">
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
