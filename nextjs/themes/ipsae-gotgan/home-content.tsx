"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { ReferenceBoardPanel, ReferenceHomeData } from "@/app/reference-home-data";
import { loadReferenceHomeData } from "@/app/reference-home-data";
import { GalleryThumbnail } from "@/app/boards/[bo_table]/GalleryThumbnail";
import { PluginSlot } from "@/components/plugins/PluginSlot";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { ShopProduct } from "@/lib/api";
import { boardListHref, boardPostHref } from "@/lib/board-url";
import { g5ShortHref } from "@/lib/g5-short-url";
import { sanitizeCommerceHtml } from "@/lib/sanitize";
import { formatProductPrice } from "@/lib/shop-product-state";
import type { G5ThemeConfig } from "@/lib/theme-types";
import type { FaqItem, RecentItem, WritePost } from "@/lib/types";
import { getRecentItems } from "@/services/recent";
import { getShopHomeData } from "@/services/shop-home";
import { WindowArt } from "./art";
import { hotPosts, NEW_POST_COUNT, orderPanels, photoPosts, pickGoods, shortDate, type HotPost, type IpsaeHomeData } from "./home-data";
import { LoginCard } from "./login-card";
import { PollBox } from "./poll-box";

type RewriteMode = ReferenceHomeData["rewriteMode"];
const QUESTION_BOARD = "qa";
const NOTICE_BOARD = "notice";

function HeroTitle({ text }: { text: string }) {
  return text.split(" / ").map((line, index) => (
    <Fragment key={line}>
      {index > 0 ? <br /> : null}
      {line.split(" | ").map((part, partIndex) => (
        <Fragment key={part}>{partIndex > 0 ? <> <br className="gt-wide-br" /></> : null}{part}</Fragment>
      ))}
    </Fragment>
  ));
}

function GoLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="gt-go" href={href}>{children}<ChevronRight className="gt-icon" aria-hidden="true" /></Link>;
}

function recentHref(item: RecentItem, rewriteMode: RewriteMode): string {
  if (!item.is_comment || !item.wr_parent) return boardPostHref(item.bo_table, item, rewriteMode);
  const post = { wr_id: item.wr_parent, wr_seo_title: item.wr_seo_title };
  return `${boardPostHref(item.bo_table, post, rewriteMode)}#c_${item.bn_id}`;
}

function Wall({ config, keywords }: { config: G5ThemeConfig; keywords: string[] }) {
  return (
    <section className="gt-wall" aria-labelledby="gt-hero">
      <div className="gt-wrap gt-wall__in">
        <div className="gt-wall__text">
          <h1 id="gt-hero"><HeroTitle text={config.site.homeTitle || config.site.name} /></h1>
          <p>{config.site.homeDescription}</p>
          <form className="gt-ask" method="get" action={g5ShortHref("/search")} role="search">
            <label htmlFor="gt-hero-search" className="gt-sr">모임 글 검색</label>
            <input type="search" id="gt-hero-search" name="q" minLength={2} required placeholder="궁금한 것을 적어 보세요" autoComplete="off" />
            <button type="submit" className="gt-btn gt-btn--cta">글 찾기</button>
          </form>
          {keywords.length > 0 ? (
            <p className="gt-keys">
              {keywords.map((word) => <Link key={word} href={`/search?q=${encodeURIComponent(word)}`}>{word}</Link>)}
            </p>
          ) : null}
        </div>
        <div className="gt-wall__scene"><WindowArt /></div>
        <LoginCard />
      </div>
    </section>
  );
}

function NewPosts({ posts, hasFailed, rewriteMode }: { posts: RecentItem[] | null; hasFailed: boolean; rewriteMode: RewriteMode }) {
  const emptyText = posts ? "아직 올라온 글이 없어요." : hasFailed ? "글을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요." : "글을 불러오고 있어요.";
  return (
    <section aria-labelledby="gt-now-new">
      <header className="gt-head"><h2 id="gt-now-new">새 글</h2><GoLink href="/recent">새 글 모두 보기</GoLink></header>
      {posts && posts.length > 0 ? (
        <ul className="gt-rows">
          {posts.map((post) => (
            <li key={post.bn_id}>
              <Link href={recentHref(post, rewriteMode)}>
                <span className="gt-tag">{post.bo_subject}</span>
                <span className="gt-rows__t">{post.wr_subject}</span>
                <span className="gt-rows__w">{post.wr_name}</span>
                <time dateTime={post.wr_datetime}>{shortDate(post.wr_datetime)}</time>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="gt-empty" role="status">{emptyText}</p>}
    </section>
  );
}

function HotPosts({ posts, rewriteMode }: { posts: HotPost[]; rewriteMode: RewriteMode }) {
  return (
    <section aria-labelledby="gt-now-hot">
      <header className="gt-head"><h2 id="gt-now-hot">인기 글</h2><span className="gt-head__when">최근 글 중 많이 읽은 순</span></header>
      <ol className="gt-hot">
        {posts.map(({ table, post }) => (
          <li key={`${table}-${post.wr_id}`}>
            <Link href={boardPostHref(table, post, rewriteMode)}>
              <strong>{post.wr_subject}</strong>
              <small>{post.mb_nick || post.wr_name}{Number(post.wr_comment) > 0 ? `, 댓글 ${post.wr_comment}` : ""}</small>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Replies({ comments, rewriteMode }: { comments: RecentItem[]; rewriteMode: RewriteMode }) {
  return (
    <section aria-labelledby="gt-now-replies">
      <header className="gt-head"><h2 id="gt-now-replies">최근 댓글</h2></header>
      <ul className="gt-replies">
        {comments.slice(0, 5).map((comment) => (
          <li key={comment.bn_id}>
            <Link href={recentHref(comment, rewriteMode)}>
              <span>{comment.comment_excerpt || comment.wr_subject}</span>
              <small>{comment.wr_name || comment.mb_id}, {comment.bo_subject} <time dateTime={comment.wr_datetime}>{shortDate(comment.wr_datetime)}</time></small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PhotoWall({ name, table, posts, rewriteMode }: { name: string; table: string; posts: WritePost[]; rewriteMode: RewriteMode }) {
  const hasBigPhoto = posts.length > 4;
  return (
    <section className="gt-photos" aria-labelledby="gt-photos">
      <div className="gt-wrap">
        <header className="gt-section__head gt-reveal"><h2 id="gt-photos">{name}</h2><GoLink href={boardListHref(table)}>사진 모두 보기</GoLink></header>
        <ul className="gt-gallery gt-reveal-group">
          {posts.map((post, index) => {
            const isBig = hasBigPhoto && index === 0;
            return (
              <li key={post.wr_id} className={isBig ? "gt-gallery__big" : undefined}>
                <Link href={boardPostHref(table, post, rewriteMode)}>
                  <span className="gt-ph">
                    <GalleryThumbnail src={post.thumbnail || post.images?.[0] || ""} alt="" sizes={isBig ? "(max-width: 767px) 100vw, 640px" : "(max-width: 767px) 50vw, 310px"} />
                  </span>
                  <strong>{post.wr_subject}</strong>
                  <small>{post.mb_nick || post.wr_name}{Number(post.wr_comment) > 0 ? `, 댓글 ${post.wr_comment}` : ""}</small>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function PostTag({ table, post }: { table: string; post: WritePost }) {
  const comments = Number(post.wr_comment) || 0;
  if (table === NOTICE_BOARD && post.is_notice) return <span className="gt-tag gt-tag--clay">꼭 읽기</span>;
  if (table !== QUESTION_BOARD) return null;
  if (post.ca_name?.startsWith("해결")) return <span className="gt-tag gt-tag--done">해결됐어요</span>;
  return comments > 0
    ? <span className="gt-tag">답 {comments}개</span>
    : <span className="gt-tag gt-tag--clay">답 기다려요</span>;
}

function BoardPanel({ board, posts, rewriteMode }: ReferenceBoardPanel & { rewriteMode: RewriteMode }) {
  const table = board.bo_table;
  const name = board.bo_subject || table;
  return (
    <section className="gt-panel" aria-labelledby={`gt-panel-${table}`}>
      <header className="gt-head">
        <h2 id={`gt-panel-${table}`}>{name}</h2>
        <GoLink href={boardListHref(table)}><span className="gt-sr">{name} </span>더 보기</GoLink>
      </header>
      <ul className="gt-rows gt-rows--board">
        {posts.slice(0, 5).map((post) => (
          <li key={post.wr_id}>
            <Link href={boardPostHref(table, post, rewriteMode)}>
              <PostTag table={table} post={post} />
              <span className="gt-rows__t">{post.wr_subject}</span>
              {table !== QUESTION_BOARD && Number(post.wr_comment) > 0
                ? <span className="gt-rows__n"><span className="gt-sr">댓글 </span>{post.wr_comment}</span>
                : null}
              <time dateTime={post.wr_datetime}>{shortDate(post.wr_datetime)}</time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShopBridge({ goods }: { goods: ShopProduct[] }) {
  return (
    <section className="gt-bridge" aria-labelledby="gt-bridge">
      <div className="gt-wrap gt-bridge__in">
        <div className="gt-bridge__text gt-reveal">
          <h2 id="gt-bridge">이야기에 나온 물건은 가게에 있어요</h2>
          <Link className="gt-btn gt-btn--fill" href="/shop">가게 구경하러 가기<ChevronRight className="gt-icon" aria-hidden="true" /></Link>
        </div>
        <ul className="gt-bridge__goods gt-reveal-group">
          {goods.map((product) => (
            <li key={product.it_id}>
              <Link href={g5ShortHref(`/shop/products/${encodeURIComponent(product.it_id)}`)}>
                <span className="gt-ph">{product.image_url ? <GalleryThumbnail src={product.image_url} alt="" sizes="(max-width: 599px) 104px, 240px" /> : null}</span>
                <strong>{product.it_name}</strong>
                <b>{formatProductPrice(product)}</b>
                {product.it_basic ? <small>{product.it_basic}</small> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function plainText(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function Faq({ faqs }: { faqs: FaqItem[] }) {
  return (
    <section className="gt-wrap gt-faq" aria-labelledby="gt-faq">
      <div className="gt-reveal">
        <h2 id="gt-faq">자주 묻는 질문</h2>
        <p>여기에 없는 이야기는 편하게 물어봐 주세요.</p>
        <GoLink href="/mypage/qas">1:1 문의하기</GoLink>
        <GoLink href="/faq">질문 모두 보기</GoLink>
      </div>
      <div className="gt-faq__list gt-reveal">
        {faqs.map((faq, index) => (
          <details key={faq.fa_id} open={index === 0}>
            <summary>{plainText(faq.fa_subject)}</summary>
            <div dangerouslySetInnerHTML={{ __html: sanitizeCommerceHtml(faq.fa_content) }} />
          </details>
        ))}
      </div>
    </section>
  );
}

function useHomeData(initialData: IpsaeHomeData) {
  const [data, setData] = useState(initialData);
  const [isSettled, setIsSettled] = useState(false);
  useEffect(() => {
    let active = true;
    const merge = (part: Partial<IpsaeHomeData>) => {
      if (active) setData((current) => ({ ...current, ...part }));
    };
    void Promise.all([
      loadReferenceHomeData()
        .then((community) => merge({ community }))
        .catch((error: unknown) => console.error("[ipsae-home:community]", error)),
      // 읽지 못해도 던지지 않고 빈 목록과 error 를 준다. 먼저 보이던 글을 그것으로 덮지 않는다.
      getRecentItems({ view: "w", limit: NEW_POST_COUNT })
        .then(({ items, error }) => error ? console.error("[ipsae-home:recent]", error) : merge({ newPosts: items })),
      getShopHomeData()
        .then((shop) => merge({ goods: pickGoods(shop) }))
        .catch((error: unknown) => console.error("[ipsae-home:shop]", error)),
    ]).then(() => {
      if (active) setIsSettled(true);
    });
    return () => { active = false; };
  }, []);
  return { ...data, isSettled };
}

export function HomeContent({ config, initialData }: { config: G5ThemeConfig; initialData: IpsaeHomeData }) {
  const { community, newPosts, goods, isSettled } = useHomeData(initialData);
  const rewriteMode = community?.rewriteMode ?? 0;
  const hot = community ? hotPosts(community) : [];
  const photos = community ? photoPosts(community) : [];
  // 사진 벽을 채울 만큼 사진이 없는 갤러리는 다른 게시판처럼 상자로 낸다.
  const boxed = community?.gallery && photos.length === 0 ? [...community.boardPanels, community.gallery] : community?.boardPanels ?? [];
  const panels = orderPanels(boxed);

  return (
    <div className="gt-main--home" aria-busy={!isSettled && community === null}>
      <Wall config={config} keywords={(community?.popularKeywords ?? []).slice(0, 4).map((keyword) => keyword.pp_word)} />
      <div className="gt-wrap gt-now">
        <NewPosts posts={newPosts} hasFailed={isSettled} rewriteMode={rewriteMode} />
        {hot.length > 0 ? <HotPosts posts={hot} rewriteMode={rewriteMode} /> : null}
        {community && community.comments.length > 0 ? <Replies comments={community.comments} rewriteMode={rewriteMode} /> : null}
      </div>
      {community?.gallery && photos.length > 0 ? (
        <PhotoWall name={community.gallery.board.bo_subject} table={community.gallery.board.bo_table} posts={photos} rewriteMode={rewriteMode} />
      ) : null}
      <div className="gt-wrap gt-panels gt-reveal-group">
        {panels.map((panel) => <BoardPanel key={panel.board.bo_table} {...panel} rewriteMode={rewriteMode} />)}
        <div className="gt-panels__side">
          {community?.poll ? <PollBox initialPoll={community.poll} /> : null}
          <PluginSlot name="home.sidebar" />
        </div>
      </div>
      {goods && goods.length > 0 ? <ShopBridge goods={goods} /> : null}
      {community && community.faqs.length > 0 ? <Faq faqs={community.faqs} /> : null}
    </div>
  );
}
