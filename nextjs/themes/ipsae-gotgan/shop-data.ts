import { z } from "zod";
import { apiClient, type ShopBanner, type ShopCategory, type ShopPolicy, type ShopProduct } from "@/lib/api";
import { shopProductSchema, shopReviewListSchema } from "@/lib/schemas";
import { hasProductDiscount } from "@/lib/shop-product-state";
import type { getShopHomeData } from "@/services/shop-home";

const shelfSchema = z.object({
  ca_id: z.string(),
  name: z.string(),
  items: z.string().array(),
}).array();

const shopShelvesSchema = z.object({
  shortcuts: z.object({ ca_id: z.string(), ca_name: z.string(), image_url: z.string() }).array(),
  best: z.object({
    is_ranked: z.boolean(),
    items: z.object({ it_id: z.string(), review_count: z.number(), review_avg: z.number() }).array(),
  }),
  shelves: z.object({ type2: shelfSchema, type3: shelfSchema }),
  reviews: shopReviewListSchema,
  products: z.record(z.string(), shopProductSchema),
});

export type ShopShelves = z.infer<typeof shopShelvesSchema>;
export type ShelfTab = ShopShelves["shelves"]["type2"][number];
export type ShopHome = Awaited<ReturnType<typeof getShopHomeData>>;

/** null 은 아직 읽지 못했다는 뜻이다. */
export type IpsaeShopData = {
  home: ShopHome | null;
  shelves: ShopShelves | null;
  policy: ShopPolicy | null;
};

export async function getShopShelves(): Promise<ShopShelves> {
  const response = await apiClient.get<unknown>("/shop/home/shelves");
  return shopShelvesSchema.parse(response.data);
}

export type BannerCopy = { eyebrow: string; title: string; accent: string; description: string; button: string };

/**
 * 배너의 「대체텍스트」에 | 가 있으면 사진 위에 얹을 글이다: 작은 글 | 큰 글 | 설명 | 단추 글(뒤의 둘은 없어도 된다).
 * 큰 글에 앞뒤를 띄어 쓴 / 를 넣으면 거기서 줄을 바꾸고 뒤쪽을 강조색으로 낸다. | 가 없으면 글까지 그려 넣은 그림이라 null.
 */
export function parseBannerCopy(alt: string): BannerCopy | null {
  if (!alt.includes("|")) return null;
  const [eyebrow = "", text = "", description = "", ...rest] = alt.split("|").map((part) => part.trim());
  const [title, ...accent] = text.split(" / ");
  return { eyebrow, title, accent: accent.join(" / "), description, button: rest.join("|") || "자세히 보기" };
}

export function hasBannerLink(banner: Pick<ShopBanner, "bn_url">): boolean {
  const url = banner.bn_url.trim();
  return url !== "" && url !== "http://";
}

/** 할인율은 내림한다. 19.9% 할인을 20% 라고 하지 않는다. */
export function discountPercent(product: ShopProduct): number {
  if (!hasProductDiscount(product)) return 0;
  return Math.floor(((product.it_cust_price - product.it_price) / product.it_cust_price) * 100);
}

const toAmount = (text: string) => Number(text.replace(/\D/g, "")) || 0;
type ShippingPolicy = Pick<ShopPolicy, "send_cost_case" | "send_cost_limit" | "send_cost_list">;

/**
 * 이 금액부터는 늘 배송비가 없는 금액. 조건이 없으면 0, 배송비를 정하지 않았으면 null.
 * 서버처럼 적힌 순서대로 처음 맞는 칸의 배송비를 쓴다. 관리자가 금액을 섞어 적어도 맞는다.
 */
export function freeShippingFrom(policy: ShippingPolicy): number | null {
  if (policy.send_cost_case === "무료") return 0;
  if (policy.send_cost_case !== "차등" || !/\d/.test(policy.send_cost_limit)) return null;
  const limits = policy.send_cost_limit.split(";").map(toAmount);
  const costs = policy.send_cost_list.split(";").map(toAmount);
  const costAt = (amount: number) => {
    const index = limits.findIndex((limit) => amount < limit);
    return index < 0 ? 0 : costs[index] ?? 0;
  };
  let freeFrom: number | null = null;
  for (const amount of [...new Set([0, ...limits])].sort((a, b) => b - a)) {
    if (costAt(amount) > 0) break;
    freeFrom = amount;
  }
  return freeFrom;
}

const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;

/** 가게의 안내 띠. 배송비를 따로 정한 상품은 이 규칙을 따르지 않으므로 「기본 배송 상품」이라고 밝힌다. */
export function freeShippingNotice(policy: ShippingPolicy): string | null {
  const from = freeShippingFrom(policy);
  if (from === null) return null;
  return from > 0 ? `기본 배송 상품은 ${won(from)}부터 배송비가 없어요` : "기본 배송 상품은 배송비가 없어요";
}

/** 배송비를 한 줄로. 정하지 않았으면 빈 글자다. */
export function shippingText(policy: ShippingPolicy): string {
  const from = freeShippingFrom(policy);
  if (from === 0) return "없어요.";
  const costs = policy.send_cost_list.split(";").map(toAmount).filter((cost) => cost > 0);
  if (policy.send_cost_case !== "차등" || costs.length === 0) return "";
  const [low, high] = [Math.min(...costs), Math.max(...costs)];
  const cost = low < high ? `${won(low)}에서 ${won(high)} 사이(주문 금액에 따라 달라요)` : won(high);
  return from === null ? cost : `${cost}, ${won(from)} 이상 사면 없어요.`;
}

const SOIL_WORDS = ["흙", "식물", "가드닝"];

/** 흙을 파는 분류: 이름에 이 말이 든 첫 분류. 앞의 말부터 찾고, 상품이 없는 분류는 건너뛴다. */
export function findSoilCategory(categories: ShopCategory[]): ShopCategory | null {
  const all = categories.flatMap((category) => [...(category.children ?? []), category])
    .filter((category) => category.item_count !== 0);
  for (const word of SOIL_WORDS) {
    const found = all.find((category) => category.ca_name.includes(word));
    if (found) return found;
  }
  return null;
}

export const POT_SIZES = [12, 15, 18, 21, 24] as const;
export const POT_SHAPES = [{ name: "보통 높이", ratio: 0.9 }, { name: "낮은 화분", ratio: 0.5 }] as const;
const FILL = 0.72; // 아래로 좁아지는 모양과 위쪽 여유를 뺀 비율
const SOIL_BAG_LITERS = 5;

/** 화분의 지름(cm)과 높이 비율에서 필요한 흙을 어림한다. 그림의 화분도 같은 비율로 바뀐다. */
export function soilFor(size: number, ratio: number) {
  const liters = Math.max(0.1, ((Math.PI / 4) * size ** 3 * ratio * FILL) / 1000);
  const times = Math.floor(SOIL_BAG_LITERS / liters);
  const width = size / Math.max(...POT_SIZES) + 0.1;
  return {
    amount: `${liters.toFixed(1)}L`,
    tip: times > 1
      ? `${SOIL_BAG_LITERS}L 한 봉지로 ${times}번 심을 수 있어요.`
      : `${SOIL_BAG_LITERS}L 봉지 ${Math.ceil(liters / SOIL_BAG_LITERS)}개를 준비하세요.`,
    potWidth: Math.min(1, width),
    potHeight: Math.min(1, (width * ratio) / POT_SHAPES[0].ratio),
  };
}
