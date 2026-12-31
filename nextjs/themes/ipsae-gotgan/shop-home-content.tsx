"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { GalleryThumbnail } from "@/app/boards/[bo_table]/GalleryThumbnail";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { G5ThemeConfig } from "@/lib/theme-types";
import { getShopHomeData } from "@/services/shop-home";
import { findSoilCategory, getShopShelves, type IpsaeShopData, type ShopShelves } from "./shop-data";
import { ShopDesk } from "./shop-desk";
import { ShopHero } from "./shop-hero";
import { ReviewRail } from "./shop-reviews";
import { BestSection, ShelfSection } from "./shop-shelf";
import { SoilCalculator } from "./shop-soil";
import { loadShopPolicy } from "./use-site-data";

const MIN_SHORTCUTS = 2;
const MIN_REVIEWS = 2;
const SKELETON_CARDS = 4;

function Shortcuts({ shortcuts }: { shortcuts: ShopShelves["shortcuts"] }) {
  if (shortcuts.length < MIN_SHORTCUTS) return null;
  return (
    <nav className="gt-wrap gt-cats" aria-label="종류로 찾기" style={{ "--gt-cats": shortcuts.length } as CSSProperties}>
      <ul className="gt-reveal-group">
        {shortcuts.map((shortcut) => (
          <li key={shortcut.ca_id}>
            <Link href={`/shop/list-${encodeURIComponent(shortcut.ca_id)}`}>
              <span>{shortcut.ca_name}</span>
              <i aria-hidden="true">{shortcut.image_url ? <GalleryThumbnail src={shortcut.image_url} alt="" sizes="84px" /> : null}</i>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function LoadingShelf() {
  return (
    <div className="gt-section" role="status">
      <span className="gt-sr">상품을 불러오고 있어요.</span>
      <div className="gt-cards gt-cards--loading" aria-hidden="true">
        {Array.from({ length: SKELETON_CARDS }, (_, index) => <span key={index} className="gt-card__img" />)}
      </div>
    </div>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="gt-section" role="alert">
      <p>상품을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</p>
      <button type="button" className="gt-btn gt-retry" onClick={onRetry}>다시 불러오기</button>
    </div>
  );
}

function useShopData(initialData: IpsaeShopData) {
  const [data, setData] = useState(initialData);
  const [isSettled, setIsSettled] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const merge = (part: Partial<IpsaeShopData>) => {
      if (active) setData((current) => ({ ...current, ...part }));
    };
    const report = (name: string) => (error: unknown) => console.error(`[ipsae-shop:${name}]`, error);
    setIsSettled(false);
    void Promise.all([
      getShopHomeData().then((home) => merge({ home })).catch(report("home")),
      getShopShelves().then((shelves) => merge({ shelves })).catch(report("shelves")),
      loadShopPolicy().then((policy) => { if (policy) merge({ policy }); }),
    ]).then(() => {
      if (active) setIsSettled(true);
    });
    return () => { active = false; };
  }, [attempt]);
  return { ...data, isSettled, retry: useCallback(() => setAttempt((count) => count + 1), []) };
}

export function ShopHomeContent({ config, initialData }: { config: G5ThemeConfig; initialData: IpsaeShopData }) {
  const { home, shelves, policy, isSettled, retry } = useShopData(initialData);
  const rewriteMode = home?.settings.cf_bbs_rewrite;
  const banners = home?.banners ?? (isSettled ? [] : null);
  return (
    <div className="gt-main--home gt-main--shop" aria-busy={!isSettled && shelves === null}>
      <h1 className="gt-sr">{config.site.name} 가게</h1>
      <ShopHero banners={banners} />
      {shelves ? (
        <>
          <Shortcuts shortcuts={shelves.shortcuts} />
          <BestSection best={shelves.best} products={shelves.products} rewriteMode={rewriteMode} />
          <ShelfSection id="gt-shelf-recommended" name="추천상품" tabs={shelves.shelves.type2} products={shelves.products} rewriteMode={rewriteMode} />
        </>
      ) : isSettled ? <LoadFailed onRetry={retry} /> : <LoadingShelf />}
      {shelves || isSettled ? <SoilCalculator category={home ? findSoilCategory(home.categories) : null} /> : null}
      {shelves ? (
        <>
          <ShelfSection id="gt-shelf-new" name="최신상품" tabs={shelves.shelves.type3} products={shelves.products} rewriteMode={rewriteMode} />
          {shelves.reviews.length >= MIN_REVIEWS ? <ReviewRail reviews={shelves.reviews} rewriteMode={rewriteMode} /> : null}
        </>
      ) : null}
      {home && (shelves || isSettled) ? <ShopDesk home={home} policy={policy} /> : null}
    </div>
  );
}
