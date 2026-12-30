"use client";

import { useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};

/**
 * 올해. 서버 HTML 에는 null 이다. 정적 테마는 한 번 만들어 해를 넘겨 쓰므로, 만든 해를 구우면 새해부터
 * 브라우저의 글자와 어긋나 React 가 화면 전체를 다시 그린다.
 */
export function useCurrentYear(): number | null {
  return useSyncExternalStore(subscribeNothing, () => new Date().getFullYear(), () => null);
}
