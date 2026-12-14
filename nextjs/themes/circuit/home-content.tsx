"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, ChevronRight, Cpu, MessageSquareText, PackageSearch } from "lucide-react";
import type { ShopCategory, ShopProduct } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/utils";
import { g5ShortHref } from "@/lib/g5-short-url";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { G5ThemeConfig } from "@/lib/theme-types";
import type { Board, WritePost } from "@/lib/types";
import { getBoardPosts, getBoards } from "@/services/boards";
import { getShopHomeData } from "@/services/shop-home";
import type { CircuitBoardPanel } from "./home";
import { useCircuitSiteConfig } from "./use-theme-settings";
import { circuitProductDisplay } from "./product-display";

type ShopHomeData = Awaited<ReturnType<typeof getShopHomeData>>;

function productsForHome(data: ShopHomeData | null): ShopProduct[] {
  if (!data) return [];
  const configured = data.catalogPreview.length > 0
    ? data.catalogPreview
    : Object.values(data.products).flat();
  return Array.from(new Map(configured.map((product) => [product.it_id, product])).values()).slice(0, 8);
}

function categoriesForHome(data: ShopHomeData | null): ShopCategory[] {
  return data?.categories.slice(0, 6) ?? [];
}

function ProductCard({ product }: { product: ShopProduct }) {
  const href = g5ShortHref("/shop/products/" + encodeURIComponent(product.it_id));
  const { price, hasDiscount } = circuitProductDisplay(product);

  return (
    <li className="circuit-product-card">
      <Link href={href} className="circuit-product-card__link">
        <span className="circuit-product-card__media">
          {product.image_url ? (
            <Image src={product.image_url} alt="" fill sizes="(max-width: 639px) 72vw, (max-width: 1023px) 42vw, 22vw" unoptimized />
          ) : (
            <span className="circuit-product-card__placeholder"><Cpu aria-hidden="true" size={34} /></span>
          )}
        </span>
        {product.ca_name ? <span className="circuit-product-card__category">{product.ca_name}</span> : null}
        <strong className="circuit-product-card__title">{product.it_name}</strong>
        <span className="circuit-product-card__price">
          <b>{price}</b>
          {hasDiscount ? <del>{formatPrice(product.it_cust_price)}</del> : null}
        </span>
      </Link>
    </li>
  );
}

function PostRows({ board, posts }: { board: Board; posts: WritePost[] }) {
  return (
    <section className="circuit-board-panel" aria-labelledby={"circuit-board-" + board.bo_table}>
      <div className="circuit-board-panel__heading">
        <div>
          <span className="circuit-section__eyebrow">커뮤니티</span>
          <h3 id={"circuit-board-" + board.bo_table}>{board.bo_subject}</h3>
        </div>
        <Link href={g5ShortHref("/boards/" + encodeURIComponent(board.bo_table))} aria-label={board.bo_subject + " 글 더 보기"}>
          더 보기 <ChevronRight aria-hidden="true" size={16} />
        </Link>
      </div>
      {posts.length > 0 ? (
        <ul className="circuit-post-list">
          {posts.map((post) => (
            <li key={post.wr_id}>
              <Link href={g5ShortHref("/boards/" + encodeURIComponent(board.bo_table) + "/" + post.wr_id)}>
                <span className="circuit-post-list__subject">{post.wr_subject}</span>
                <span className="circuit-post-list__meta">
                  <span>{post.wr_name}</span>
                  <time dateTime={post.wr_datetime}>{formatDate(post.wr_datetime)}</time>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="circuit-empty-inline">아직 등록된 게시글이 없습니다.</p>
      )}
    </section>
  );
}

export function CircuitHomeContent({
  config,
  initialShopData,
  initialPanels,
}: {
  config: G5ThemeConfig;
  initialShopData: ShopHomeData | null;
  initialPanels: CircuitBoardPanel[];
}) {
  const activeConfig = useCircuitSiteConfig(config);
  const [shopData, setShopData] = useState(initialShopData);
  const [panels, setPanels] = useState(initialPanels);
  const categories = useMemo(() => categoriesForHome(shopData), [shopData]);
  const products = useMemo(() => productsForHome(shopData), [shopData]);

  useEffect(() => {
    let active = true;
    async function refreshHome() {
      const [freshShopData, boards] = await Promise.all([
        getShopHomeData().catch(() => null),
        getBoards({ revalidate: 60 }).catch(() => []),
      ]);
      const freshPanels = await Promise.all(
        boards.slice(0, 2).map(async (board): Promise<CircuitBoardPanel> => {
          const result = await getBoardPosts({ boTable: board.bo_table, page: 1, perPage: 4 });
          return { board, posts: result.list };
        })
      );
      if (active) {
        if (freshShopData) setShopData(freshShopData);
        setPanels(freshPanels);
      }
    }
    void refreshHome();
    return () => { active = false; };
  }, []);

  const title = activeConfig.site.homeTitle || activeConfig.site.name;
  const description = activeConfig.site.homeDescription || activeConfig.site.description;

  return (
    <div className="circuit-home">
      <section className="circuit-hero" aria-labelledby="circuit-hero-title">
        <div className="circuit-container circuit-hero__inner">
          <div className="circuit-hero__copy">
            <p className="circuit-eyebrow"><span aria-hidden="true" />상품과 사람을 잇는 공간</p>
            <h1 id="circuit-hero-title" data-ts="homeTitle">{title}</h1>
            <p className="circuit-hero__description" data-ts="homeDescription">{description}</p>
            <div className="circuit-hero__actions">
              <Link className="circuit-button circuit-button--primary" href={g5ShortHref("/shop/products")}>
                상품 둘러보기 <ArrowRight aria-hidden="true" size={17} />
              </Link>
              <Link className="circuit-button circuit-button--text" href={g5ShortHref("/boards")}>
                커뮤니티 보기 <ArrowRight aria-hidden="true" size={17} />
              </Link>
            </div>
          </div>
          <div className="circuit-hero__art" aria-hidden="true">
            <span className="circuit-hero__orbit circuit-hero__orbit--one" />
            <span className="circuit-hero__orbit circuit-hero__orbit--two" />
            <svg viewBox="0 0 560 440" role="presentation" focusable="false">
              <path className="circuit-art__trace" d="M30 312h96l44-44h68m54 0h68l42-42h86M74 362h98l43-43h62m85 0h80l40-40h44" />
              <circle className="circuit-art__node" cx="224" cy="268" r="8" />
              <circle className="circuit-art__node" cx="326" cy="319" r="8" />
              <rect className="circuit-art__screen" x="150" y="72" width="270" height="184" rx="18" />
              <rect className="circuit-art__screen-inner" x="166" y="88" width="238" height="150" rx="10" />
              <path className="circuit-art__screen-line" d="M202 170c33-56 88-56 120 0s72 56 104 0" />
              <circle className="circuit-art__screen-dot" cx="286" cy="164" r="22" />
              <path className="circuit-art__stand" d="M262 256v39h54v-39m-77 42h100" />
              <rect className="circuit-art__device" x="385" y="172" width="92" height="155" rx="16" />
              <circle className="circuit-art__device-ring" cx="431" cy="220" r="19" />
              <circle className="circuit-art__device-ring" cx="431" cy="278" r="19" />
              <path className="circuit-art__keyboard" d="m136 337 252-1 40 27H118z" />
            </svg>
            <span className="circuit-hero__art-label"><Cpu aria-hidden="true" size={15} />둘러보고 나누기</span>
          </div>
        </div>
      </section>

      {categories.length > 0 ? (
        <section className="circuit-category-strip" aria-label="상품 분류">
          <div className="circuit-container circuit-category-strip__inner">
            {categories.map((category) => (
              <Link key={category.ca_id} href={g5ShortHref("/shop/products?ca_id=" + encodeURIComponent(category.ca_id))}>
                <span className="circuit-category-strip__mark" aria-hidden="true"><PackageSearch size={18} /></span>
                <span>{category.ca_name}</span>
                {typeof category.item_count === "number" ? <small>{category.item_count}</small> : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="circuit-section" aria-labelledby="circuit-products-title">
        <div className="circuit-container">
          <div className="circuit-section__heading">
            <div>
              <p className="circuit-section__eyebrow">스토어</p>
              <h2 id="circuit-products-title">상품 둘러보기</h2>
            </div>
            <Link className="circuit-section__link" href={g5ShortHref("/shop/products")}>
              전체 상품 <ChevronRight aria-hidden="true" size={17} />
            </Link>
          </div>
          {products.length > 0 ? (
            <ul className="circuit-products-grid">
              {products.map((product) => <ProductCard key={product.it_id} product={product} />)}
            </ul>
          ) : (
            <div className="circuit-empty-state">
              <span><PackageSearch aria-hidden="true" size={24} /></span>
              <p>등록된 상품이 없습니다.</p>
              <Link href={g5ShortHref("/shop/products")}>상품 목록 보기 <ArrowRight aria-hidden="true" size={16} /></Link>
            </div>
          )}
        </div>
      </section>

      <section className="circuit-community" aria-labelledby="circuit-community-title">
        <div className="circuit-container">
          <div className="circuit-section__heading">
            <div>
              <p className="circuit-section__eyebrow">이야기</p>
              <h2 id="circuit-community-title">커뮤니티 글 나누기</h2>
            </div>
            <Link className="circuit-section__link" href={g5ShortHref("/boards")}>
              게시판 보기 <ChevronRight aria-hidden="true" size={17} />
            </Link>
          </div>
          {panels.length > 0 ? (
            <div className="circuit-board-grid">
              {panels.map(({ board, posts }) => <PostRows key={board.bo_table} board={board} posts={posts} />)}
            </div>
          ) : (
            <div className="circuit-empty-state circuit-empty-state--community">
              <span><MessageSquareText aria-hidden="true" size={24} /></span>
              <p>등록된 게시판이 없습니다.</p>
              <Link href={g5ShortHref("/boards")}>게시판 목록 보기 <ArrowRight aria-hidden="true" size={16} /></Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
