import type { ReferenceBoardPanel, ReferenceHomeData } from "@/app/reference-home-data";
import type { ShopProduct } from "@/lib/api";
import type { RecentItem, WritePost } from "@/lib/types";
import type { getShopHomeData } from "@/services/shop-home";

export const NEW_POST_COUNT = 8;
const HOT_POST_COUNT = 5;
const MIN_HOT_POSTS = 3;
const GOODS_COUNT = 3;
const BOARD_ORDER = ["notice", "free", "qa"];

/** null 은 아직 읽지 못했다는 뜻이다. 읽었는데 없으면 빈 목록이다. */
export type IpsaeHomeData = {
  community: ReferenceHomeData | null;
  newPosts: RecentItem[] | null;
  goods: ShopProduct[] | null;
};

/** 가게로 이어지는 띠의 상품: 인기상품이 먼저고, 모자라면 다른 진열 상품으로 채운다. */
export function pickGoods(shop: Awaited<ReturnType<typeof getShopHomeData>>): ShopProduct[] {
  const { type1, type2, type3, type4, type5 } = shop.products;
  const candidates = [...type4, ...type1, ...type2, ...type3, ...type5, ...shop.catalogPreview];
  return [...new Map(candidates.map((product) => [product.it_id, product])).values()].slice(0, GOODS_COUNT);
}

export function orderPanels(panels: ReferenceBoardPanel[]): ReferenceBoardPanel[] {
  const rank = (table: string) => {
    const index = BOARD_ORDER.indexOf(table);
    return index < 0 ? BOARD_ORDER.length : index;
  };
  return panels.filter((panel) => panel.posts.length > 0)
    .sort((a, b) => rank(a.board.bo_table) - rank(b.board.bo_table));
}

export type HotPost = { table: string; post: WritePost };

/** 첫 화면이 읽은 글 가운데 조회수가 많은 글. 몇 개 안 되면 순위라고 하기 어려워 비운다. */
export function hotPosts(home: ReferenceHomeData): HotPost[] {
  const panels = home.gallery ? [...home.boardPanels, home.gallery] : home.boardPanels;
  const ranked = panels
    .flatMap(({ board, posts }) => posts.map((post) => ({ table: board.bo_table, post })))
    .filter(({ post }) => !post.is_secret && Number(post.wr_hit) > 0)
    .sort((a, b) => Number(b.post.wr_hit) - Number(a.post.wr_hit))
    .slice(0, HOT_POST_COUNT);
  return ranked.length >= MIN_HOT_POSTS ? ranked : [];
}

/** 사진 벽은 빈칸이 남지 않는 장수로만 낸다: 큰 사진 하나와 작은 사진(9, 5장), 또는 작은 사진 네 장. */
export function photoPosts(home: ReferenceHomeData): WritePost[] {
  const posts = (home.gallery?.posts ?? []).filter((post) => post.thumbnail || post.images?.[0]);
  const count = [9, 5, 4].find((size) => posts.length >= size) ?? 0;
  return posts.slice(0, count);
}

/** "2026-12-30T…" 를 "12.30" 으로. */
export function shortDate(datetime: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(datetime);
  return match ? `${match[1]}.${match[2]}` : "";
}
