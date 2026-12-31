"use client";

import { useEffect, useMemo, useState } from "react";
import { menuNavLink, type MenuItem } from "@/components/layout/menu";
import { buildNavigationMenus, type NavigationBoard } from "@/components/layout/navigation-menus";
import { useRuntimeMenus } from "@/hooks/useRuntimeMenus";
import type { ShopCategory, ShopPolicy } from "@/lib/api";
import { boardListHref, boardPostHref } from "@/lib/board-url";
import { clientNavigationBoards } from "@/lib/config";
import { g5ShortHref } from "@/lib/g5-short-url";
import type { PublicSettings } from "@/lib/schemas";
import { getBoard, getBoardPosts } from "@/services/boards";
import { getClientPublicSettings } from "@/services/settings";
import { getShopCategories, getShopPolicy } from "@/services/shop";
import { freeShippingNotice } from "./shop-data";

export type NavItem = {
  key: string;
  name: string;
  href: string;
  target?: "_blank";
  isSale?: boolean;
  children: NavItem[];
};

const MAX_COMMUNITY_MENUS = 5;
const NAV_BOARD_LIMIT = 8;
const NOTICE_BOARD = "notice";
const WRITE_BOARD = "free";

const SHOP_MENUS: NavItem[] = [
  { name: "히트상품", href: "/shop/type-1" },
  { name: "추천상품", href: "/shop/type-2" },
  { name: "최신상품", href: "/shop/type-3" },
  { name: "인기상품", href: "/shop/type-4" },
  { name: "할인상품", href: "/shop/type-5", isSale: true },
  { name: "써 본 이야기", href: "/shop/reviews" },
].map((item) => ({ ...item, key: item.href, children: [] }));

/** 서랍과 꼬리에 두는 가게 안내. 개인결제는 안내받은 손님이 찾아 들어가는 곳이라 빠지면 안 된다. */
export const SHOP_SUPPORT_LINKS = [
  { name: "주문조회", href: "/shop/orders" },
  { name: "개인결제", href: "/shop/personalpay" },
  { name: "상품문의", href: "/shop/qas" },
  { name: "쿠폰존", href: "/shop/couponzone" },
] as const;

function toNavItem(menu: MenuItem): NavItem | null {
  const children = (menu.children ?? []).flatMap((child) => toNavItem(child) ?? []);
  const link = menuNavLink(menu, children);
  return link ? { key: menu.me_code, name: menu.me_name, ...link, children } : null;
}

function toCategoryItem(category: ShopCategory): NavItem {
  return {
    key: category.ca_id,
    name: category.ca_name,
    href: `/shop/list-${encodeURIComponent(category.ca_id)}`,
    children: (category.children ?? []).map(toCategoryItem),
  };
}

/** undefined 는 서버가 게시판 목록을 주지 않았다는 뜻이다(Next 서버 실행). */
export function useNavigationBoards(): NavigationBoard[] | undefined {
  const [boards, setBoards] = useState<NavigationBoard[] | undefined>(undefined);
  useEffect(() => setBoards(clientNavigationBoards()), []);
  return boards;
}

/** 게시판이 있는지. 서버는 앞의 몇 개만 주므로(core/navigation.py 의 NAV_BOARD_LIMIT) 목록이 꽉 찼으면 없다고 할 수 없다. */
export function findBoard(boards: NavigationBoard[] | undefined, table: string): "listed" | "missing" | "unknown" {
  if (boards?.some((board) => board.bo_table === table)) return "listed";
  return boards && boards.length < NAV_BOARD_LIMIT ? "missing" : "unknown";
}

function useWriteHref(boards: NavigationBoard[] | undefined, isShop: boolean): string | null {
  const [isConfirmed, setIsConfirmed] = useState(false);
  // 첫 렌더의 undefined 는 아직 읽지 않았다는 뜻이다. 그때 물어보면 목록에 답이 있어도 요청이 나간다.
  const [isReady, setIsReady] = useState(false);
  useEffect(() => setIsReady(true), []);
  const found = findBoard(boards, WRITE_BOARD);
  useEffect(() => {
    if (!isReady || isShop || found !== "unknown") return;
    let active = true;
    void getBoard(WRITE_BOARD).then((board) => {
      if (active) setIsConfirmed(board !== null);
    });
    return () => { active = false; };
  }, [isReady, isShop, found]);
  const canLink = !isShop && (found === "listed" || (found === "unknown" && isConfirmed));
  return canLink ? g5ShortHref(`/boards/${WRITE_BOARD}/write`) : null;
}

export function useNavigation(initialMenus: MenuItem[], isShop: boolean) {
  const menus = useRuntimeMenus(initialMenus);
  const boards = useNavigationBoards();
  const writeHref = useWriteHref(boards, isShop);
  const [categories, setCategories] = useState<NavItem[]>([]);

  useEffect(() => {
    if (!isShop) return;
    let active = true;
    getShopCategories()
      .then((items) => {
        if (active) setCategories(items.map(toCategoryItem));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [isShop]);

  // 가게 첫 화면은 로고 옆의 「모임/가게」가 맡으므로 모임 메뉴에서는 뺀다.
  const community = useMemo(
    () => buildNavigationMenus(menus, boards)
      .flatMap((menu) => toNavItem(menu) ?? [])
      .filter((item) => item.href !== g5ShortHref("/shop"))
      .slice(0, MAX_COMMUNITY_MENUS),
    [menus, boards]
  );
  return isShop
    ? { items: SHOP_MENUS, categories, writeHref }
    : { items: community, categories: [], writeHref };
}

export function usePublicSettings(): PublicSettings | null {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  useEffect(() => {
    let active = true;
    getClientPublicSettings()
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return settings;
}

type Notice = { subject: string; href: string };
let noticeRequest: Promise<Notice | null> | null = null;

/** 안내 띠의 글: 공지 게시판의 가장 새 글. 화면을 옮겨도 다시 읽지 않는다. */
export function useLatestNotice(settings: PublicSettings | null): Notice | null {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!settings || findBoard(clientNavigationBoards(), NOTICE_BOARD) === "missing") return;
    let active = true;
    noticeRequest ??= getBoardPosts({ boTable: NOTICE_BOARD, page: 1, perPage: 1 })
      .then(({ list: [post] }) => post
        ? { subject: post.wr_subject, href: boardPostHref(NOTICE_BOARD, post, settings.cf_bbs_rewrite) }
        : null)
      .catch(() => null);
    void noticeRequest.then((value) => {
      if (active) setNotice(value);
    });
    return () => { active = false; };
  }, [settings]);
  return notice;
}

export function noticeBoardHref(boards: NavigationBoard[] | undefined): string | null {
  return findBoard(boards, NOTICE_BOARD) === "missing" ? null : boardListHref(NOTICE_BOARD);
}

let policyRequest: Promise<ShopPolicy | null> | null = null;

/** 배송비 설정. 안내 띠와 첫 화면이 함께 쓰므로 한 번만 읽는다. 읽지 못하면 null 이고 다음에 다시 읽는다. */
export function loadShopPolicy(): Promise<ShopPolicy | null> {
  policyRequest ??= getShopPolicy().catch(() => null).then((policy) => {
    if (!policy) policyRequest = null;
    return policy;
  });
  return policyRequest;
}

/** 가게의 안내 띠에 낼 배송비 혜택. 모임이거나 혜택이 없으면 null. */
export function useShippingNotice(isShop: boolean): Notice | null {
  const [subject, setSubject] = useState<string | null>(null);
  useEffect(() => {
    if (!isShop) return;
    let active = true;
    void loadShopPolicy().then((policy) => {
      if (active) setSubject(policy ? freeShippingNotice(policy) : null);
    });
    return () => { active = false; };
  }, [isShop]);
  return isShop && subject ? { subject, href: SHOP_MENUS[0].href } : null;
}

/** 게시판의 이름. 없는 게시판이면 null. 서버가 준 목록에 없고 목록이 다 온 것도 아니면 물어본다. */
export function useBoardName(table: string): string | null {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const boards = clientNavigationBoards();
    const found = findBoard(boards, table);
    if (found === "listed") setName(boards?.find((board) => board.bo_table === table)?.bo_subject || table);
    if (found !== "unknown") return;
    let active = true;
    void getBoard(table).then((board) => {
      if (active) setName(board ? board.bo_subject || table : null);
    });
    return () => { active = false; };
  }, [table]);
  return name;
}
