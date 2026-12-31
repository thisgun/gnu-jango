"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { BbsRewriteMode } from "@/lib/board-url";
import { ShopCard } from "./shop-card";
import type { ShelfTab, ShopShelves } from "./shop-data";

type Products = ShopShelves["products"];

function SectionHead({ id, name, text }: { id: string; name: string; text?: string }) {
  return <header className="gt-section__head gt-reveal"><div><h2 id={id}>{name}</h2>{text ? <p>{text}</p> : null}</div></header>;
}

function Section({ id, name, text, children }: { id: string; name: string; text?: string; children: ReactNode }) {
  return <section className="gt-section" aria-labelledby={id}><SectionHead id={id} name={name} text={text} />{children}</section>;
}

/** 후기가 많은 다섯. 순위를 매길 만큼 후기가 없으면 서버가 관리자의 순서로 넷을 준다. */
export function BestSection({ best, products, rewriteMode }: { best: ShopShelves["best"]; products: Products; rewriteMode?: BbsRewriteMode }) {
  if (best.items.length === 0) return null;
  return (
    <Section
      id="gt-best"
      name={best.is_ranked ? "후기가 많은 베스트" : "인기상품"}
      text={best.is_ranked ? "인기상품을 후기가 많은 순서로 모았어요." : undefined}
    >
      <ul className={`gt-cards gt-reveal-group${best.is_ranked ? " gt-cards--best" : ""}`}>
        {best.items.map(({ it_id, review_count, review_avg }, index) => products[it_id] ? (
          <ShopCard
            key={it_id}
            product={products[it_id]}
            rewriteMode={rewriteMode}
            rank={best.is_ranked ? { place: index + 1, reviewCount: review_count, reviewAverage: review_avg } : undefined}
          />
        ) : null)}
      </ul>
    </Section>
  );
}

export function ShelfSection({ id, name, tabs, products, rewriteMode }: {
  id: string;
  name: string;
  tabs: ShelfTab[];
  products: Products;
  rewriteMode?: BbsRewriteMode;
}) {
  const [selected, setSelected] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const tab = tabs[selected] ?? tabs[0];
  if (!tab) return null;
  const hasTabs = tabs.length > 1;

  const moveByKey = (event: KeyboardEvent) => {
    const targets: Record<string, number> = { ArrowRight: selected + 1, ArrowLeft: selected - 1, Home: 0, End: tabs.length - 1 };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const index = (target + tabs.length) % tabs.length;
    setSelected(index);
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  };

  return (
    <Section id={id} name={name}>
      {hasTabs ? (
        <div ref={listRef} className="gt-tabs" role="tablist" aria-labelledby={id} onKeyDown={moveByKey}>
          {tabs.map((item, index) => (
            <button
              key={item.ca_id}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-controls={`${id}-panel`}
              aria-selected={item === tab}
              tabIndex={item === tab ? 0 : -1}
              onClick={() => setSelected(index)}
            >
              {item.name}
            </button>
          ))}
        </div>
      ) : null}
      <div id={`${id}-panel`} role={hasTabs ? "tabpanel" : undefined} aria-labelledby={hasTabs ? `${id}-tab-${tabs.indexOf(tab)}` : undefined}>
        <ul key={tab.ca_id} className="gt-cards gt-reveal-group">
          {tab.items.map((it_id) => products[it_id] ? <ShopCard key={it_id} product={products[it_id]} rewriteMode={rewriteMode} /> : null)}
        </ul>
      </div>
    </Section>
  );
}
