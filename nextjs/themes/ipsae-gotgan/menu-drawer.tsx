import type { Ref } from "react";
import { Moon, Search, Sun, X } from "lucide-react";
import { G5Link as Link } from "@/components/ui/g5-link";
import { useAuthStore } from "@/store/auth";
import { NavLink } from "./nav-link";
import { closeOnBackdrop } from "./search-dialog";
import { SHOP_SUPPORT_LINKS, type NavItem } from "./use-site-data";

export function MenuDrawer({ ref, siteName, isShop, items, categories, onSearch, onToggleColorMode }: {
  ref: Ref<HTMLDialogElement>;
  siteName: string;
  isShop: boolean;
  items: NavItem[];
  categories: NavItem[];
  onSearch: () => void;
  onToggleColorMode: () => void;
}) {
  const { user, logout } = useAuthStore();
  return (
    <dialog
      ref={ref}
      className="gt-drawer"
      aria-label="전체 메뉴"
      onClick={(event) => {
        closeOnBackdrop(event);
        // 지금 보는 화면의 링크를 누르면 주소가 그대로라 서랍이 저절로 닫히지 않는다.
        if ((event.target as Element).closest("a")) event.currentTarget.close();
      }}
    >
      <div className="gt-drawer__top">
        <p className="gt-drawer__hello">{user ? `${user.mb_nick || user.mb_name || user.mb_id}님, 반갑습니다` : siteName}</p>
        <button type="button" className="gt-header__btn" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
          <X className="gt-icon" aria-hidden="true" /><span className="gt-sr">메뉴 닫기</span>
        </button>
      </div>
      <button
        type="button"
        className="gt-btn gt-drawer__find"
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.closest("dialog")?.close();
          onSearch();
        }}
      >
        <Search className="gt-icon" aria-hidden="true" />{isShop ? "상품 찾기" : "글 찾기"}
      </button>
      <ul className="gt-drawer__account">
        {user ? (
          <>
            <li><Link href="/mypage">마이페이지</Link></li>
            <li><button type="button" onClick={() => void logout()}>로그아웃</button></li>
            {user.is_super_admin ? <li><a href="/admin/">관리자</a></li> : null}
          </>
        ) : (
          <>
            <li><Link href="/login">로그인</Link></li>
            <li><Link href="/register">회원가입</Link></li>
          </>
        )}
      </ul>
      <nav aria-label="전체 메뉴">
        <ul className="gt-drawer__quick">
          <li className="gt-drawer__cross"><Link href={isShop ? "/" : "/shop"}>{isShop ? "모임으로 넘어가기" : "가게로 넘어가기"}</Link></li>
          {isShop ? items.map((item) => <li key={item.key}><NavLink item={item} className={item.isSale ? "is-sale" : undefined} /></li>) : null}
        </ul>
        <ul className="gt-drawer__list">
          {(isShop ? categories : items).map((item) => (
            <li key={item.key}>
              {item.children.length > 0 ? (
                <details>
                  <summary>{item.name}</summary>
                  <ul>
                    <li><NavLink item={item}>전체 보기</NavLink></li>
                    {item.children.map((child) => <li key={child.key}><NavLink item={child} /></li>)}
                  </ul>
                </details>
              ) : <NavLink item={item} />}
            </li>
          ))}
        </ul>
      </nav>
      <ul className="gt-drawer__support">
        <li><Link href="/faq">자주 묻는 질문</Link></li>
        <li><Link href="/mypage/qas">1:1 문의</Link></li>
        {isShop
          ? SHOP_SUPPORT_LINKS.map((link) => <li key={link.href}><Link href={link.href}>{link.name}</Link></li>)
          : <li><Link href="/recent">새 글</Link></li>}
      </ul>
      <button type="button" className="gt-btn gt-drawer__mode gt-mode" onClick={onToggleColorMode}>
        <Sun className="gt-icon" aria-hidden="true" /><Moon className="gt-icon" aria-hidden="true" />밝은 화면과 어두운 화면 바꾸기
      </button>
    </dialog>
  );
}
