"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { ShopCategory } from "@/lib/api";
import { PotArt } from "./art";
import { POT_SHAPES, POT_SIZES, soilFor } from "./shop-data";

function Choice({ name, isChecked, onChoose, children }: { name: string; isChecked: boolean; onChoose: () => void; children: ReactNode }) {
  return <label><input type="radio" name={name} checked={isChecked} onChange={onChoose} /><span>{children}</span></label>;
}

/** 흙 양 재기. 답은 고를 때마다 다시 셈한다. */
export function SoilCalculator({ category }: { category: ShopCategory | null }) {
  const [size, setSize] = useState<number>(15);
  const [ratio, setRatio] = useState<number>(POT_SHAPES[0].ratio);
  const { amount, tip, potWidth, potHeight } = soilFor(size, ratio);
  return (
    <section className="gt-soil" id="soil" aria-labelledby="gt-soil">
      <div className="gt-wrap gt-soil__in">
        <div className="gt-reveal">
          <h2 id="gt-soil">흙은 얼마나 사야 할까요?</h2>
          <p>화분 윗부분의 지름을 고르면 필요한 흙의 양을 어림해 드려요.</p>
          <fieldset>
            <legend>화분 지름</legend>
            <div className="gt-pick">
              {POT_SIZES.map((value) => (
                <Choice key={value} name="gt-pot-size" isChecked={value === size} onChoose={() => setSize(value)}>{value}cm</Choice>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>화분 모양</legend>
            <div className="gt-pick">
              {POT_SHAPES.map((shape) => (
                <Choice key={shape.name} name="gt-pot-shape" isChecked={shape.ratio === ratio} onChoose={() => setRatio(shape.ratio)}>{shape.name}</Choice>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="gt-soil__answer gt-reveal" style={{ "--gt-pot-w": potWidth, "--gt-pot-h": potHeight } as CSSProperties}>
          <PotArt />
          <p role="status"><span>필요한 흙은 약</span><strong>{amount}</strong><span>{tip}</span></p>
          {category ? <Link className="gt-btn" href={`/shop/list-${encodeURIComponent(category.ca_id)}`}>{category.ca_name} 보러 가기</Link> : null}
        </div>
      </div>
    </section>
  );
}
