import type { G5ThemeComponentProps } from "@/lib/theme-types";
import { getShopHomeData } from "@/services/shop-home";
import { getShopPolicy } from "@/services/shop";
import { getShopShelves, type IpsaeShopData } from "./shop-data";
import { ShopHomeContent } from "./shop-home-content";

/** 정적 빌드에는 빌드한 곳의 상품을 굽지 않는다(home.tsx 와 같다). 서버 실행일 때만 미리 읽는다. */
async function loadInitialData(): Promise<IpsaeShopData> {
  if (process.env.G5_NEXT_RUNTIME !== "server") return { home: null, shelves: null, policy: null };
  const [home, shelves, policy] = await Promise.all([
    getShopHomeData().catch(() => null),
    getShopShelves().catch(() => null),
    getShopPolicy().catch(() => null),
  ]);
  return { home, shelves, policy };
}

export async function IpsaeShopHomePage({ config }: G5ThemeComponentProps) {
  return <ShopHomeContent config={config} initialData={await loadInitialData()} />;
}
