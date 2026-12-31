"use client";

import { GalleryThumbnail } from "@/app/boards/[bo_table]/GalleryThumbnail";
import { ProductQuickAdd } from "@/components/shop/ProductQuickAdd";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { ShopProduct } from "@/lib/api";
import type { BbsRewriteMode } from "@/lib/board-url";
import { htmlToPlainText } from "@/lib/client-metadata";
import { shopProductHref } from "@/lib/product-url";
import { formatProductPrice } from "@/lib/shop-product-state";
import { NoPhoto } from "./art";
import { discountPercent } from "./shop-data";
import { shorten } from "./text";

const DESCRIPTION_LENGTH = 44;
const BIG_DESCRIPTION_LENGTH = 80;

export type CardRank = { place: number; reviewCount: number; reviewAverage: number };

export function ShopCard({ product, rewriteMode, rank }: { product: ShopProduct; rewriteMode?: BbsRewriteMode; rank?: CardRank }) {
  const href = shopProductHref(product, rewriteMode);
  const isBig = rank?.place === 1;
  const percent = discountPercent(product);
  const description = shorten(htmlToPlainText(product.it_basic), isBig ? BIG_DESCRIPTION_LENGTH : DESCRIPTION_LENGTH);
  return (
    <li className={`gt-card${isBig ? " gt-card--big" : ""}`}>
      <Link href={href}>
        <span className="gt-card__img">
          {product.image_url ? (
            <GalleryThumbnail
              src={product.image_url}
              alt=""
              sizes={isBig ? "(max-width: 767px) 100vw, 640px" : "(max-width: 767px) 50vw, 310px"}
            />
          ) : <NoPhoto />}
          {rank ? <span className="gt-card__rank"><span className="gt-sr">순위 </span>{rank.place}</span> : null}
        </span>
        <span className="gt-card__name">{product.it_name}</span>
        {description ? <span className="gt-card__desc">{description}</span> : null}
        <span className="gt-card__price">
          {percent > 0 ? <em>{percent}%</em> : null}
          <strong>{formatProductPrice(product)}</strong>
          {percent > 0 ? <del><span className="gt-sr">정가 </span>{formatProductPrice(product, product.it_cust_price)}</del> : null}
        </span>
        {rank ? (
          <span className="gt-card__score">
            <i aria-hidden="true">★</i><span className="gt-sr">별점 </span>{rank.reviewAverage.toFixed(1)} (후기 {rank.reviewCount.toLocaleString("ko-KR")})
          </span>
        ) : null}
      </Link>
      <ProductQuickAdd product={product} href={href} className="gt-add" />
    </li>
  );
}
