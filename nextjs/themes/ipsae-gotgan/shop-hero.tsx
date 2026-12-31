"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { ShopBanner } from "@/lib/api";
import { bannerLink, selectShopBanners } from "@/lib/shop-banner";
import { prefersReducedMotion, scrollBehavior } from "./motion";
import { hasBannerLink, parseBannerCopy } from "./shop-data";
import { useDragScroll } from "./use-drag-scroll";

const INTERVAL_MS = 5000;
const DRAG_TURN_RATIO = 0.12;

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return isMobile;
}

function Slide({ banner, index, total, onError }: { banner: ShopBanner; index: number; total: number; onError: (id: number) => void }) {
  const copy = parseBannerCopy(banner.bn_alt);
  const isLinked = hasBannerLink(banner);
  const content = (
    <>
      <img
        src={banner.image_url}
        alt={copy ? "" : banner.bn_alt}
        loading={index === 0 ? "eager" : "lazy"}
        fetchPriority={index === 0 ? "high" : "auto"}
        draggable={false}
        onError={() => onError(banner.bn_id)}
      />
      {copy ? (
        <span className="gt-hero__copy">
          {copy.eyebrow ? <span className="gt-hero__eyebrow">{copy.eyebrow}</span> : null}
          <strong>{copy.title}{copy.accent ? <><br /><em>{copy.accent}</em></> : null}</strong>
          {copy.description ? <span className="gt-hero__desc">{copy.description}</span> : null}
          {isLinked ? <span className="gt-btn gt-btn--cta">{copy.button}</span> : null}
        </span>
      ) : null}
    </>
  );
  const { href, openNew } = bannerLink(banner);
  return (
    <div className={`gt-hero__slide${copy ? " has-copy" : ""}`} role="group" aria-roledescription="slide" aria-label={`${index + 1} / ${total}`}>
      {isLinked ? (
        <a
          href={banner.bn_url.startsWith("#") ? banner.bn_url : href}
          target={openNew ? "_blank" : undefined}
          rel={openNew ? "noopener noreferrer" : undefined}
          aria-label={banner.bn_alt.trim() ? undefined : `배너 ${index + 1} 자세히 보기`}
          draggable={false}
        >
          {content}
        </a>
      ) : <div>{content}</div>}
    </div>
  );
}

function Carousel({ banners, onError }: { banners: ShopBanner[]; onError: (id: number) => void }) {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const isHeld = useRef(false);
  const [current, setCurrent] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const total = banners.length;

  const go = useCallback((index: number) => {
    const track = trackRef.current;
    track?.scrollTo({ left: ((index + total) % total) * track.clientWidth, behavior: scrollBehavior() });
  }, [total]);

  useDragScroll(trackRef, useCallback((from: number, distance: number) => {
    const width = trackRef.current?.clientWidth ?? 1;
    const step = Math.abs(distance) > width * DRAG_TURN_RATIO ? -Math.sign(distance) : 0;
    go(Math.min(total - 1, Math.max(0, Math.round(from / width) + step)));
  }, [go, total]));

  useEffect(() => setIsPaused(prefersReducedMotion()), []);
  useEffect(() => {
    if (isPaused || total < 2) return;
    const timer = window.setInterval(() => {
      // 마우스로 누른 단추에 남은 초점은 멈출 이유가 아니다. 키보드로 들어와 있을 때만 멈춘다
      if (!isHeld.current && !document.hidden && !rootRef.current?.querySelector(":focus-visible")) go(current + 1);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, total, current, go]);

  const isPlain = banners.every((banner) => !parseBannerCopy(banner.bn_alt));
  return (
    <section
      ref={rootRef}
      className={`gt-hero${isPlain ? " is-plain" : ""}`}
      aria-roledescription="carousel"
      aria-label="주요 소식"
      onPointerEnter={() => { isHeld.current = true; }}
      onPointerLeave={() => { isHeld.current = false; }}
    >
      <div
        ref={trackRef}
        className="gt-hero__track"
        onScroll={({ currentTarget }) => setCurrent(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))}
      >
        {banners.map((banner, index) => <Slide key={banner.bn_id} banner={banner} index={index} total={total} onError={onError} />)}
      </div>
      {total > 1 ? (
        <div className="gt-hero__control">
          <span className="gt-hero__count"><b>{current + 1}</b> / {total}</span>
          <span className="gt-hero__bars" aria-hidden="true">
            {banners.map((banner, index) => <i key={banner.bn_id} className={index === current ? "is-on" : undefined} />)}
          </span>
          <button type="button" className="gt-round" onClick={() => go(current - 1)}><ChevronLeft className="gt-icon" aria-hidden="true" /><span className="gt-sr">이전 배너</span></button>
          <button type="button" className="gt-round" onClick={() => go(current + 1)}><ChevronRight className="gt-icon" aria-hidden="true" /><span className="gt-sr">다음 배너</span></button>
          <button type="button" className="gt-round" aria-pressed={isPaused} onClick={() => setIsPaused((value) => !value)}>
            {isPaused ? <Play className="gt-icon" aria-hidden="true" /> : <Pause className="gt-icon" aria-hidden="true" />}
            <span className="gt-sr">자동 넘김 멈춤</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** 가게 첫 화면의 큰 배너. banners 가 null 이면 받는 동안 같은 높이의 빈자리를 둔다. */
export function ShopHero({ banners }: { banners: ShopBanner[] | null }) {
  const isMobile = useIsMobile();
  const [failedIds, setFailedIds] = useState<number[]>([]);
  const handleError = useCallback((id: number) => setFailedIds((ids) => (ids.includes(id) ? ids : [...ids, id])), []);
  if (banners === null) return <div className="gt-hero" aria-hidden="true"><div className="gt-hero__slide" /></div>;
  const shown = selectShopBanners(banners, { isMobile, failedIds });
  if (shown.length === 0) return null;
  // 배너 묶음이 바뀌면 처음부터 다시 센다.
  return <Carousel key={shown.map(({ bn_id }) => bn_id).join(",")} banners={shown} onError={handleError} />;
}
