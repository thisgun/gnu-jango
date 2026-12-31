import { useEffect, type RefObject } from "react";
import { prefersReducedMotion } from "./motion";

const DRAG_START_PX = 6;
const SNAP_BACK_MS = 450;

/**
 * 옆으로 미는 줄을 마우스로 끈다. 손가락은 브라우저의 스크롤이 맡는다.
 * settle(처음 자리, 끈 거리)이 놓았을 때 멈출 곳으로 보낸다.
 */
export function useDragScroll(trackRef: RefObject<HTMLElement | null>, settle: (from: number, distance: number) => void) {
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const controller = new AbortController();
    const { signal } = controller;
    let start: { x: number; left: number; moved: boolean } | null = null;

    track.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      start = { x: event.clientX, left: track.scrollLeft, moved: false };
    }, { signal });
    window.addEventListener("pointermove", (event) => {
      if (!start) return;
      const distance = event.clientX - start.x;
      if (!start.moved && Math.abs(distance) < DRAG_START_PX) return;
      start.moved = true;
      track.classList.add("is-dragging");
      track.scrollLeft = start.left - distance;
    }, { signal });
    window.addEventListener("pointerup", (event) => {
      const drag = start;
      start = null;
      if (!drag?.moved) return;
      settle(drag.left, event.clientX - drag.x);
      window.setTimeout(() => track.classList.remove("is-dragging"), prefersReducedMotion() ? 0 : SNAP_BACK_MS);
    }, { signal });
    window.addEventListener("pointercancel", () => {
      start = null;
      track.classList.remove("is-dragging");
    }, { signal });
    // 브라우저가 그림이나 링크 끌기를 시작하면 pointerup 이 오지 않는다
    track.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
    track.addEventListener("click", (event) => {
      if (!track.classList.contains("is-dragging")) return;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true, signal });
    return () => controller.abort();
  }, [trackRef, settle]);
}
