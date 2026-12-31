"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { G5Link as Link } from "@/components/ui/g5-link";
import { useCurrentYear } from "@/hooks/useCurrentYear";
import { contentHref } from "@/lib/content-links";
import type { PublicSettings } from "@/lib/schemas";
import type { G5ThemeConfig } from "@/lib/theme-types";
import { noticeBoardHref, SHOP_SUPPORT_LINKS, useNavigationBoards, usePublicSettings } from "./use-site-data";

const COMPANY_FIELDS = [
  ["상호", "cf_company_name"],
  ["대표", "cf_company_owner"],
  ["주소", "cf_company_addr"],
  ["사업자등록번호", "cf_company_biz_no"],
  ["통신판매업신고번호", "cf_company_tongsin_no"],
  ["부가통신사업신고번호", "cf_company_buga_no"],
  ["전화", "cf_company_tel"],
  ["팩스", "cf_company_fax"],
  ["개인정보보호책임자", "cf_company_info_name"],
] as const satisfies readonly (readonly [string, keyof PublicSettings])[];

const SHOW_UP_AFTER_PX = 900;

function scrollToTop() {
  const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: isReduced ? "auto" : "smooth" });
}

function BackToTopButton() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > SHOW_UP_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <button type="button" className="gt-up" hidden={!visible} onClick={scrollToTop}>
      <ArrowUp className="gt-icon" aria-hidden="true" /><span className="gt-sr">맨 위로</span>
    </button>
  );
}

export function SiteFooter({ config, isShop }: { config: G5ThemeConfig; isShop: boolean }) {
  const settings = usePublicSettings();
  const noticeHref = noticeBoardHref(useNavigationBoards());
  const name = config.site.logoText || settings?.cf_title?.trim() || config.site.name;
  const year = useCurrentYear();

  const company = COMPANY_FIELDS
    .map(([label, key]) => ({ label, value: settings?.[key]?.trim() ?? "" }))
    .filter(({ value }) => value !== "");

  return (
    <footer className="gt-footer">
      <div className="gt-footer__in">
        <div>
          <p className="gt-footer__lead">{name}</p>
          <p>{config.site.footerDescription}</p>
          <ul className="gt-footer__homes">
            <li><Link href="/">모임 첫 화면</Link></li>
            <li><Link href="/shop">가게 첫 화면</Link></li>
          </ul>
        </div>
        <nav aria-label="꼬리 메뉴">
          <ul className="gt-footer__links">
            {noticeHref ? <li><Link href={noticeHref}>공지사항</Link></li> : null}
            <li><Link href="/mypage/qas">주문과 배송 문의</Link></li>
            <li><Link href="/faq">자주 묻는 질문</Link></li>
            {isShop ? SHOP_SUPPORT_LINKS.map((link) => <li key={link.href}><Link href={link.href}>{link.name}</Link></li>) : null}
            <li><Link href={contentHref("company")}>회사소개</Link></li>
            <li><Link href={contentHref("provision")}>이용약관</Link></li>
            <li><Link href={contentHref("privacy")}><strong>개인정보처리방침</strong></Link></li>
          </ul>
        </nav>
        <div>
          {company.length > 0 ? (
            <dl className="gt-footer__company">
              {company.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          ) : null}
          <p className="gt-footer__copy">© {year} {name}</p>
        </div>
      </div>
      <BackToTopButton />
    </footer>
  );
}
