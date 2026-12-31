/* 원본 PHP 테마의 inc/art.svg.php, inc/art.window.php 에서 옮긴 장식 그림. 색은 theme.leaf.css 의 --gt-art-* 를 따른다. */

import { Sprout } from "lucide-react";

/** 사진을 올리지 않은 상품의 자리. 빈 상자는 불러오지 못한 것처럼 보인다. */
export function NoPhoto() {
  return <span className="gt-nophoto"><Sprout aria-hidden="true" /></span>;
}

export function LogoMark() {
  return (
    <svg className="gt-mark" viewBox="0 0 28 28" aria-hidden="true">
      <path className="gt-o-a gt-a-leaf" d="M4 13L14 4L24 13V25H4Z" />
      <path className="gt-o-cream" d="M14 24V15M14 17C9 17 8 13 8 11C12 11 14 13 14 17C14 13 16 10 20 10C20 14 18 17 14 17V24Z" />
    </svg>
  );
}

export function WindowArt() {
  return (
    <>
      <svg className="gt-art-defs" width="0" height="0" aria-hidden="true">
        <path id="gt-l-blade" d="M-8 0C-14-44-9-84 0-110C9-84 14-44 8 0Z" />
        <path id="gt-l-mon" d="M0 0C-12 9-36 4-38-17L-15-19L-39-26C-39-33-37-39-33-45L-13-33L-27-52C-22-59-16-65-9-68L-5-47L0-74L5-47L9-68C16-65 22-59 27-52L13-33L33-45C37-39 39-33 39-26L15-19L38-17C36 4 12 9 0 0Z" />
        <path id="gt-l-oval" d="M0 0C-18-12-21-38 0-66C21-38 18-12 0 0Z" />
        <symbol id="gt-s-potlet" viewBox="0 0 200 200">
          <path className="gt-o-a" d="M62 142L70 188Q72 198 100 198T130 188L138 142Z" />
          <path className="gt-o-sh" d="M108 142H138L130 188Q128 197 108 198Z" />
          <path className="gt-o-a" d="M54 130V142Q54 152 100 152T146 142V130Z" />
          <ellipse className="gt-o-a" cx="100" cy="130" rx="46" ry="10" />
          <ellipse className="gt-o-hl" cx="100" cy="130" rx="46" ry="10" />
          <ellipse className="gt-o-soil" cx="100" cy="131" rx="38" ry="7" />
        </symbol>
        <symbol id="gt-p-monstera" viewBox="0 0 200 200">
          <path className="gt-o-stem" d="M100 130C98 100 72 92 60 78M100 130C100 90 98 70 100 58M100 130C104 100 130 92 142 84M100 130C92 112 60 116 46 118M100 130C110 112 138 122 154 120" />
          <use className="gt-o-leaf2" href="#gt-l-mon" transform="translate(48 118) rotate(-78) scale(.62)" />
          <use className="gt-o-leaf2" href="#gt-l-mon" transform="translate(152 120) rotate(78) scale(.62)" />
          <use className="gt-o-leaf" href="#gt-l-mon" transform="translate(62 80) rotate(-42) scale(.86)" />
          <use className="gt-o-leaf3" href="#gt-l-mon" transform="translate(140 86) rotate(44) scale(.82)" />
          <use className="gt-o-leaf" href="#gt-l-mon" transform="translate(100 74) rotate(4) scale(.98)" />
          <path className="gt-o-vein" d="M100 74L104 12M62 80L26 40M140 86L176 48" />
          <use href="#gt-s-potlet" />
        </symbol>
        <symbol id="gt-p-sansevi" viewBox="0 0 200 200">
          <use className="gt-o-leaf2" href="#gt-l-blade" transform="translate(78 132) rotate(-14) scale(1 .86)" />
          <use className="gt-o-leaf2" href="#gt-l-blade" transform="translate(124 132) rotate(15) scale(1 .8)" />
          <use className="gt-o-leaf" href="#gt-l-blade" transform="translate(90 134) rotate(-5) scale(1.05 1.12)" />
          <use className="gt-o-leaf3" href="#gt-l-blade" transform="translate(110 134) rotate(6)" />
          <path className="gt-o-vein" d="M82 112L98 106M80 92L96 86M80 72L94 66M82 52L90 46M104 110L120 104M106 90L122 84M110 70L122 64M114 50L121 46" />
          <use href="#gt-s-potlet" />
        </symbol>
        <symbol id="gt-p-rosette" viewBox="0 0 200 200">
          <use className="gt-o-leaf2" href="#gt-l-oval" transform="translate(100 126) rotate(-82) scale(1.05 .92)" />
          <use className="gt-o-leaf2" href="#gt-l-oval" transform="translate(100 126) rotate(82) scale(1.05 .92)" />
          <use className="gt-o-leaf" href="#gt-l-oval" transform="translate(100 124) rotate(-54) scale(1.1 .98)" />
          <use className="gt-o-leaf" href="#gt-l-oval" transform="translate(100 124) rotate(54) scale(1.1 .98)" />
          <use className="gt-o-leaf2" href="#gt-l-oval" transform="translate(100 122) rotate(-22) scale(1.05)" />
          <use className="gt-o-leaf2" href="#gt-l-oval" transform="translate(100 122) rotate(22) scale(1.05)" />
          <use className="gt-o-leaf3" href="#gt-l-oval" transform="translate(100 124) scale(1.05 .86)" />
          <use className="gt-o-leaf3" href="#gt-l-oval" transform="translate(98 126) rotate(-40) scale(.8 .62)" />
          <use className="gt-o-leaf3" href="#gt-l-oval" transform="translate(102 126) rotate(40) scale(.8 .62)" />
          <use href="#gt-s-potlet" />
        </symbol>
      </svg>
      <svg viewBox="0 0 460 470" preserveAspectRatio="xMidYMax meet" className="gt-art" aria-hidden="true">
        <path className="gt-o-glow gt-lamp-glow" d="M126 48H334L440 470H20Z" />
        <path className="gt-o-frame" d="M60 30H400V350H60Z" />
        <path className="gt-o-sky" d="M74 44H223V188H74ZM237 44H386V188H237ZM74 202H223V336H74ZM237 202H386V336H237Z" />
        <circle className="gt-o-orb" cx="330" cy="98" r="30" />
        <path className="gt-o-hl" d="M74 300Q120 262 170 292T223 280V336H74ZM237 288Q300 250 386 296V336H237Z" />
        <path className="gt-o-coal" d="M150 0H154V26H150ZM306 0H310V26H306Z" />
        <path className="gt-o-coal" d="M116 24H344V40H116Z" />
        <path className="gt-o-sun" d="M126 40H334V48H126Z" />
        <use href="#gt-p-monstera" className="gt-a-cream" x="104" y="196" width="276" height="276" />
        <use href="#gt-p-sansevi" className="gt-a-glaze" x="-8" y="282" width="190" height="190" />
        <use href="#gt-p-rosette" x="318" y="342" width="130" height="130" />
      </svg>
    </>
  );
}

/** 흙 양 재기의 화분. 크기는 부모의 --gt-pot-w, --gt-pot-h 를 따른다. */
export function PotArt() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <g className="gt-pot">
        <path className="gt-o-a" d="M52 66L64 170Q66 184 100 184T136 170L148 66Z" />
        <path className="gt-o-sh" d="M112 70H148L136 170Q134 183 112 184Z" />
        <path className="gt-o-sh" d="M50 70Q56 88 100 88T150 70L149 80Q140 98 100 98T51 80Z" />
        <path className="gt-o-a" d="M38 44V66Q38 84 100 84T162 66V44Z" />
        <ellipse className="gt-o-a" cx="100" cy="44" rx="62" ry="14" />
        <ellipse className="gt-o-hl" cx="100" cy="44" rx="62" ry="14" />
        <ellipse className="gt-o-a" cx="100" cy="46" rx="52" ry="10" />
        <ellipse className="gt-o-sh" cx="100" cy="46" rx="52" ry="10" />
      </g>
    </svg>
  );
}
