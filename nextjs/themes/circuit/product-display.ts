import type { ShopProduct } from "@/lib/api";
import { formatProductPrice, hasProductDiscount } from "@/lib/shop-product-state";

export function circuitProductDisplay(product: Pick<ShopProduct, "it_price" | "it_cust_price" | "it_tel_inq">) {
  return {
    price: formatProductPrice(product),
    hasDiscount: hasProductDiscount(product),
  };
}
