/*
 * 스크롤 등장 연출. 원본 PHP 테마의 js/gt.reveal.js 를 옮겼다.
 * 화면에 들어온 요소를 아래에서 떠오르게 한다. 내릴 때도 올릴 때도 들어올 때마다 다시 재생한다.
 * 숨김은 여기서 문서 뿌리에 data-reveal-ready 를 단 뒤에만 걸린다(theme.motion.css). 스크립트가 돌지 않거나
 * 움직임을 줄인 환경에서는 내용이 처음부터 보인다.
 */

/** theme.motion.css 의 선택자와 같아야 한다. 뒤의 둘은 앱이 그리는 가게 첫 화면의 분류 줄과 구역이다. */
export const REVEAL_TARGETS =
  ".gt-reveal, .gt-reveal-group > *, .shop-home-page > .ondam-catrow, .shop-home-page > .site-container > * > *";
const READY = "data-reveal-ready";
const SHOWN = "data-revealed";
const LAST_STEP = 6;
// 화면 끝의 이만큼은 아직 들어오지 않은 것으로 본다. 아래쪽은 떠오르는 거리의 한도(theme.motion.css 의 40px)와 같아야
// 막 들어온 요소가 켜졌다 꺼졌다를 되풀이하지 않는다. 위쪽은 따라다니는 머리의 높이보다 작게 둔다.
const TOP_INSET = 56;
const BOTTOM_INSET = 40;

/** 문서의 맨 위나 맨 아래에 붙어, 끝까지 스크롤해도 여유를 넘지 못하는 요소인지 */
function isStuckAtPageEdge(rect: DOMRectReadOnly): boolean {
  return rect.bottom + window.scrollY <= TOP_INSET
    || rect.top + window.scrollY >= document.documentElement.scrollHeight - BOTTOM_INSET;
}

/** 함께 들어온 형제끼리 차례를 매겨 띄운다. */
function reveal(elements: Element[]) {
  const steps = new Map<Element | null, number>();
  for (const element of elements) {
    if (element.hasAttribute(SHOWN)) continue;
    const step = steps.get(element.parentElement) ?? 0;
    steps.set(element.parentElement, step + 1);
    element.setAttribute(SHOWN, String(Math.min(step, LAST_STEP)));
  }
}

/** 지켜보기를 시작하고, 멈추는 함수를 돌려준다. */
export function startScrollReveal(): () => void {
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return () => undefined;
  }

  const watched = new Set<Element>();
  // 켜는 선과 끄는 선을 달리 둔다. 조금이라도 보이는 요소는 끄지 않아 끝에 걸쳐도 깜빡이지 않는다.
  const leaving = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) if (!isIntersecting) target.removeAttribute(SHOWN);
    reveal(entries.filter((entry) => entry.isIntersecting && isStuckAtPageEdge(entry.boundingClientRect)).map(({ target }) => target));
  });
  const entering = new IntersectionObserver(
    (entries) => reveal(entries.filter((entry) => entry.isIntersecting).map(({ target }) => target)),
    { rootMargin: `-${TOP_INSET}px 0px -${BOTTOM_INSET}px 0px` }
  );

  function watch() {
    // 화면을 옮기면 앞 화면의 요소가 사라진다. 놓아주지 않으면 쌓인다.
    for (const element of watched) {
      if (element.isConnected) continue;
      watched.delete(element);
      leaving.unobserve(element);
      entering.unobserve(element);
    }
    for (const element of document.querySelectorAll(REVEAL_TARGETS)) {
      if (watched.has(element)) continue;
      watched.add(element);
      leaving.observe(element);
      entering.observe(element);
    }
  }

  // 이미 화면에 보이던 것은 숨기지 않는다. 보이다가 사라졌다 다시 뜨면 깜빡임이다.
  for (const element of document.querySelectorAll(REVEAL_TARGETS)) {
    const { top, bottom } = element.getBoundingClientRect();
    if (bottom > 0 && top < window.innerHeight) element.setAttribute(SHOWN, "instant");
  }
  document.documentElement.setAttribute(READY, "");
  watch();

  // 늦게 불러와 끼워 넣는 요소도 지켜본다. 한 프레임에 한 번만 훑는다.
  let frame = 0;
  const mutations = new MutationObserver(() => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      watch();
    });
  });
  mutations.observe(document.body, { childList: true, subtree: true });

  return () => {
    cancelAnimationFrame(frame);
    mutations.disconnect();
    leaving.disconnect();
    entering.disconnect();
    document.documentElement.removeAttribute(READY);
  };
}
