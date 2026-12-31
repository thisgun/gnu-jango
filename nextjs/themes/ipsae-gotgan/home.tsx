import { loadReferenceHomeData } from "@/app/reference-home-data";
import type { G5ThemeComponentProps } from "@/lib/theme-types";
import { getRecentItems } from "@/services/recent";
import { getShopHomeData } from "@/services/shop-home";
import { HomeContent } from "./home-content";
import { NEW_POST_COUNT, pickGoods, type IpsaeHomeData } from "./home-data";

/** 정적 빌드는 여러 설치본이 함께 쓰므로 빌드한 곳의 글을 굽지 않는다. 서버 실행일 때만 미리 읽는다. */
async function loadInitialData(): Promise<IpsaeHomeData> {
  if (process.env.G5_NEXT_RUNTIME !== "server") return { community: null, newPosts: null, goods: null };
  const [community, recent, shop] = await Promise.all([
    loadReferenceHomeData().catch(() => null),
    getRecentItems({ view: "w", limit: NEW_POST_COUNT }).catch(() => null),
    getShopHomeData().catch(() => null),
  ]);
  return { community, newPosts: recent?.items ?? null, goods: shop ? pickGoods(shop) : null };
}

export async function IpsaeHomePage({ config }: G5ThemeComponentProps) {
  return <HomeContent config={config} initialData={await loadInitialData()} />;
}
