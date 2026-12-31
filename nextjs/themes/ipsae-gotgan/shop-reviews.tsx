"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { reviewImageUrls } from "@/components/shop/productDetailHelpers";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { ShopReview } from "@/lib/api";
import type { BbsRewriteMode } from "@/lib/board-url";
import { htmlToPlainText } from "@/lib/client-metadata";
import { shopProductHref } from "@/lib/product-url";
import { NoPhoto } from "./art";
import { scrollBehavior } from "./motion";
import { shorten } from "./text";
import { useDragScroll } from "./use-drag-scroll";

const EXCERPT_LENGTH = 110;
const EDGE_PX = 2;

function stepOf(track: HTMLElement): number {
  const [first, second] = track.children;
  return first instanceof HTMLElement && second instanceof HTMLElement ? second.offsetLeft - first.offsetLeft : track.clientWidth;
}

function reviewHref(review: ShopReview, rewriteMode?: BbsRewriteMode): string {
  return `${shopProductHref(review, rewriteMode)}?is_id=${encodeURIComponent(review.is_id)}`;
}

/** 후기의 사진. 읽지 못하면(지워진 바깥 주소 등) 다음 후보인 상품 사진으로 넘어간다. */
function ReviewPhoto({ review }: { review: ShopReview }) {
  const [failedCount, setFailedCount] = useState(0);
  const candidates = [...reviewImageUrls(review.is_content).slice(0, 1), review.product_image_url].filter(Boolean);
  const src = candidates[failedCount];
  return (
    <span className="gt-ph">
      {src ? <img key={src} src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailedCount((count) => count + 1)} /> : <NoPhoto />}
    </span>
  );
}

export function ReviewRail({ reviews, rewriteMode }: { reviews: ShopReview[]; rewriteMode?: BbsRewriteMode }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [edge, setEdge] = useState({ atStart: true, atEnd: true });

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const atStart = track.scrollLeft < EDGE_PX;
    const atEnd = track.scrollLeft + track.clientWidth > track.scrollWidth - EDGE_PX;
    // 누르던 단추가 사라지면 초점을 잃으므로 반대쪽으로 옮긴다. 숨기기 전에 옮길 곳을 먼저 연다.
    const focused = document.activeElement;
    const other = focused === nextRef.current && atEnd && !atStart ? previousRef.current
      : focused === previousRef.current && atStart && !atEnd ? nextRef.current : null;
    if (other) {
      other.hidden = false;
      other.focus();
    }
    setEdge((value) => (value.atStart === atStart && value.atEnd === atEnd ? value : { atStart, atEnd }));
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, reviews]);

  const scrollTo = useCallback((left: number) => {
    const track = trackRef.current;
    if (!track) return;
    const step = stepOf(track);
    track.scrollTo({ left: Math.round(left / step) * step, behavior: scrollBehavior() });
  }, []);
  const turn = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const step = stepOf(track);
    scrollTo(track.scrollLeft + direction * Math.max(1, Math.floor(track.clientWidth / step)) * step);
  };
  useDragScroll(trackRef, useCallback(() => scrollTo(trackRef.current?.scrollLeft ?? 0), [scrollTo]));

  return (
    <section className="gt-story" aria-labelledby="gt-reviews">
      <div className="gt-wrap">
        <header className="gt-section__head gt-reveal">
          <div><h2 id="gt-reviews">써 본 이야기</h2><p>좋았던 점과 아쉬운 점을 그대로 옮겼어요.</p></div>
          <Link className="gt-go" href="/shop/reviews">후기 모두 보기<ChevronRight className="gt-icon" aria-hidden="true" /></Link>
        </header>
        <ul ref={trackRef} className="gt-story__track" onScroll={measure}>
          {reviews.map((review) => (
            <li key={review.is_id}>
              <Link href={reviewHref(review, rewriteMode)} draggable={false}>
                <ReviewPhoto review={review} />
                <strong>{review.is_subject}</strong>
                <span className="gt-story__text">{shorten(htmlToPlainText(review.is_content), EXCERPT_LENGTH)}</span>
                <small>{review.it_name}, {review.is_name || review.mb_nick}, <span className="gt-sr">별점 5점에 </span>{review.is_score}점</small>
              </Link>
            </li>
          ))}
        </ul>
        <div className="gt-story__ctrl">
          <button ref={previousRef} type="button" className="gt-round" hidden={edge.atStart} onClick={() => turn(-1)}>
            <ChevronLeft className="gt-icon" aria-hidden="true" /><span className="gt-sr">이전 이야기</span>
          </button>
          <button ref={nextRef} type="button" className="gt-round" hidden={edge.atEnd} onClick={() => turn(1)}>
            <ChevronRight className="gt-icon" aria-hidden="true" /><span className="gt-sr">다음 이야기</span>
          </button>
        </div>
      </div>
    </section>
  );
}
