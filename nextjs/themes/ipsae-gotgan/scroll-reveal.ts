/*
 * 스크롤 등장 연출. 원본 PHP 테마의 js/gt.reveal.js 와 css/gt.motion.css 를 옮겼다.
 * 화면에 들어온 요소를 아래에서 떠오르게 한다. 내릴 때도 올릴 때도 들어올 때마다 다시 재생한다.
 *   gt-reveal        이 요소가 떠오른다
 *   gt-reveal-group  이 요소의 자식들이 저마다 떠오른다. 함께 들어온 자식은 차례로 나온다
 *
 * 원본과 달리 요소에 속성을 달지 않고 Web Animations 로만 숨기고 띄운다. React 가 서버의 HTML 을 이어받기 전에 속성을
 * 달면 어긋난 것으로 보고 오류를 낸다. 스크립트가 돌지 않으면 아무것도 숨지 않는다.
 */

// 뒤의 둘은 앱이 그려 클래스를 달 수 없는 가게 첫 화면의 분류 줄과 구역이다.
const TARGETS =
  ".gt-reveal, .gt-reveal-group > *, .shop-home-page > .ondam-catrow, .shop-home-page > .site-container > * > *";
export const REVEAL_ANIMATION_ID = "gt-reveal-in";
const DURATION_MS = 700;
const STEP_MS = 80;
const LAST_STEP = 6;
const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const SHIFT = "1.5rem";
// 화면 끝의 이만큼은 아직 들어오지 않은 것으로 본다. 아래쪽은 SHIFT 보다 커야 막 들어온 요소가 켜졌다 꺼졌다를
// 되풀이하지 않는다. 위쪽은 따라다니는 머리의 높이보다 작게 둔다.
const TOP_INSET = 56;
const BOTTOM_INSET = 40;

/** 문서의 맨 위나 맨 아래에 붙어, 끝까지 스크롤해도 여유를 넘지 못하는 요소인지 */
function isStuckAtPageEdge(rect: DOMRectReadOnly): boolean {
  return rect.bottom + window.scrollY <= TOP_INSET
    || rect.top + window.scrollY >= document.documentElement.scrollHeight - BOTTOM_INSET;
}

/** 자리는 옮기지 않고 투명하게만 한다. 재는 위치가 달라지면 화면 끝에서 켜졌다 꺼졌다 한다. */
function createHidingAnimation(element: Element): Animation {
  const animation = element.animate({ opacity: [0, 0] }, { duration: 1, fill: "both" });
  animation.pause();
  return animation;
}

/** 지켜보기를 시작하고, 멈추는 함수를 돌려준다. */
export function startScrollReveal(): () => void {
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return () => undefined;
  }

  const watched = new Set<Element>();
  /** 지금 숨어 있는 요소와 숨기고 있는 애니메이션. 여기 없으면 보이는 요소다. */
  const hidden = new Map<Element, Animation>();

  function hide(element: Element) {
    // 키보드로 다니는 중인 구역은 화면 끝에 걸려도 보인다.
    if (hidden.has(element) || element.contains(document.activeElement)) return;
    hidden.set(element, createHidingAnimation(element));
  }

  function show(element: Element) {
    hidden.get(element)?.cancel();
    hidden.delete(element);
  }

  /** 함께 들어온 형제끼리 차례를 매겨 띄운다. */
  function reveal(elements: Element[]) {
    const steps = new Map<Element | null, number>();
    for (const element of elements) {
      if (!hidden.has(element)) continue;
      const step = steps.get(element.parentElement) ?? 0;
      steps.set(element.parentElement, step + 1);
      show(element);
      element.animate([{ opacity: 0, transform: `translateY(${SHIFT})` }, {}], {
        id: REVEAL_ANIMATION_ID,
        duration: DURATION_MS,
        delay: Math.min(step, LAST_STEP) * STEP_MS,
        easing: EASING,
        fill: "backwards",
      });
    }
  }

  // 켜는 선과 끄는 선을 달리 둔다. 조금이라도 보이는 요소는 끄지 않아 끝에 걸쳐도 깜빡이지 않는다.
  const leaving = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) if (!isIntersecting) hide(target);
    reveal(entries.filter((entry) => entry.isIntersecting && isStuckAtPageEdge(entry.boundingClientRect)).map(({ target }) => target));
  });
  const entering = new IntersectionObserver(
    (entries) => reveal(entries.filter((entry) => entry.isIntersecting).map(({ target }) => target)),
    { rootMargin: `-${TOP_INSET}px 0px -${BOTTOM_INSET}px 0px` }
  );

  function watch(isFirst: boolean) {
    // 화면을 옮기면 앞 화면의 요소가 사라진다. 놓아주지 않으면 쌓인다.
    for (const element of watched) {
      if (element.isConnected) continue;
      watched.delete(element);
      hidden.delete(element);
      leaving.unobserve(element);
      entering.unobserve(element);
    }
    for (const element of document.querySelectorAll(TARGETS)) {
      if (watched.has(element)) continue;
      watched.add(element);
      const { top, bottom } = element.getBoundingClientRect();
      // 처음부터 화면에 보이던 것은 숨기지 않는다. 보이다가 사라졌다 다시 뜨면 깜빡임이다.
      if (!isFirst || bottom <= 0 || top >= window.innerHeight) hide(element);
      leaving.observe(element);
      entering.observe(element);
    }
  }
  watch(true);

  // 늦게 불러와 끼워 넣는 요소도 지켜본다. 한 프레임에 한 번만 훑는다.
  let frame = 0;
  const mutations = new MutationObserver(() => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      watch(false);
    });
  });
  mutations.observe(document.body, { childList: true, subtree: true });

  const showFocused = (event: FocusEvent) => {
    for (const element of hidden.keys()) if (event.target instanceof Node && element.contains(event.target)) show(element);
  };
  const showAll = () => {
    for (const element of [...hidden.keys()]) show(element);
  };
  document.addEventListener("focusin", showFocused);
  window.addEventListener("beforeprint", showAll);

  return () => {
    cancelAnimationFrame(frame);
    mutations.disconnect();
    leaving.disconnect();
    entering.disconnect();
    document.removeEventListener("focusin", showFocused);
    window.removeEventListener("beforeprint", showAll);
    showAll();
  };
}
