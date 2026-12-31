"use client";

import { ChevronRight } from "lucide-react";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { ShopPolicy } from "@/lib/api";
import { boardListHref, boardPostHref } from "@/lib/board-url";
import { shippingText, type ShopHome } from "./shop-data";
import { useBoardName } from "./use-site-data";

const QUESTION_BOARD = "qa";

function longDate(datetime: string): string {
  return datetime.slice(0, 10).replaceAll("-", ".");
}

/** 가게 소식과 주문 문의. 전화와 배송비는 쇼핑몰 설정을 읽는다. */
export function ShopDesk({ home, policy }: { home: ShopHome; policy: ShopPolicy | null }) {
  const { noticeBoard, noticePosts, settings } = home;
  const phone = String(settings.de_admin_company_tel || settings.cf_company_tel || "").trim();
  const shipping = policy ? shippingText(policy) : "";
  const questionBoardName = useBoardName(QUESTION_BOARD);
  return (
    <div className="gt-wrap gt-desk" id="help">
      {noticeBoard && noticePosts.length > 0 ? (
        <section className="gt-reveal" aria-labelledby="gt-desk-news">
          <header className="gt-head">
            <h2 id="gt-desk-news">가게 소식</h2>
            <Link className="gt-go" href={boardListHref(noticeBoard.bo_table)}>공지 모두 보기<ChevronRight className="gt-icon" aria-hidden="true" /></Link>
          </header>
          <ul className="gt-news">
            {noticePosts.map((post) => (
              <li key={post.wr_id}>
                <Link href={boardPostHref(noticeBoard.bo_table, post, settings.cf_bbs_rewrite)}>
                  <span>{post.wr_subject}</span><time dateTime={post.wr_datetime.slice(0, 10)}>{longDate(post.wr_datetime)}</time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="gt-help gt-reveal" aria-labelledby="gt-desk-help">
        <h2 id="gt-desk-help">주문과 배송 문의</h2>
        {phone ? <p className="gt-help__tel"><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></p> : null}
        <dl>
          {shipping ? <div><dt>배송비</dt><dd>{shipping}</dd></div> : null}
          <div><dt>글로 묻기</dt><dd><Link href="/mypage/qas">1:1 문의 남기기</Link></dd></div>
          {questionBoardName ? (
            <div><dt>키우다 막힐 때</dt><dd><Link href={boardListHref(QUESTION_BOARD)}>모임의 {questionBoardName}에 물어보기</Link></dd></div>
          ) : null}
        </dl>
      </section>
    </div>
  );
}
