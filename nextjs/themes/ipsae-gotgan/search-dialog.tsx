import type { MouseEvent, Ref } from "react";
import { Search, X } from "lucide-react";
import { g5ShortHref } from "@/lib/g5-short-url";

/** 대화상자 바깥(어두운 바탕)을 누르면 닫는다. 바탕을 누르면 이벤트의 대상이 dialog 자신이다. */
export function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target === event.currentTarget) event.currentTarget.close();
}

export function SearchDialog({ ref, isShop }: { ref: Ref<HTMLDialogElement>; isShop: boolean }) {
  return (
    <dialog ref={ref} className="gt-search" aria-label="검색" onClick={closeOnBackdrop}>
      <form method="get" action={g5ShortHref(isShop ? "/shop/search" : "/search")} role="search">
        <label htmlFor="gt-search-input" className="gt-sr">검색어</label>
        <input type="search" id="gt-search-input" name="q" minLength={2} required placeholder="두 글자 이상 입력하세요" autoComplete="off" />
        <button type="submit" className="gt-search__submit"><Search className="gt-icon" aria-hidden="true" /><span className="gt-sr">검색하기</span></button>
      </form>
      <button type="button" className="gt-header__btn" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
        <X className="gt-icon" aria-hidden="true" /><span className="gt-sr">검색 닫기</span>
      </button>
    </dialog>
  );
}
