# Circuit 테마

상품 탐색과 게시판 커뮤니티를 한 화면에 놓는 Next.js 테마입니다. `gpt-6-p03-shop-8.html`의 세이지·녹색 팔레트와 스토어·커뮤니티 구성에서 출발했으며, 화면 문구와 목록은 사이트 설정 및 Django API 데이터로 채웁니다.

## 화면과 데이터

- 공통 레이아웃: 관리자 메뉴, 게시판·쇼핑·로그인 링크, 테마 전환, 모바일 메뉴, 사이트 설정을 쓰는 바닥글
- 홈: 쇼핑 API의 상품 분류·상품과 게시판 API의 최근 글
- 상품 상세, 장바구니, 게시판 목록·글, 로그인 등 나머지 경로: 앱 화면을 유지하고 Circuit 전용 CSS 토큰으로 맞춤
- 다크 모드: 앱의 `ThemeToggle` 설정과 연동. 모션 감소 설정을 따름

메뉴는 `/api/v1/menus` 런타임 결과를 쓰고, 상품과 게시글은 현재 사이트의 API 응답을 렌더링합니다. 데이터가 없을 때 상품이나 게시글을 예시로 만들지 않고 빈 상태와 실제 목록 링크를 보여 줍니다.

## 적용 및 번들 생성

관리자 › 테마 설정에서 **Circuit (커뮤니티·쇼핑)** 을 선택하면 `cf_theme=circuit`으로 적용됩니다.

```bash
cd nextjs
npm run build:theme:circuit
npm run check:theme-sync:circuit
```

번들은 `gnu_jango/templates/theme/circuit/` 및 `gnu_jango/templates/theme_static/circuit/`에 생성됩니다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `theme.config.ts`, `components.tsx` | 사이트 표시값과 `LayoutShell`, `HomePage` 슬롯 |
| `layout-shell.server.tsx`, `layout-shell.tsx` | 서버 셸과 메뉴·모바일 탐색 |
| `home.tsx`, `home-content.tsx` | 서버 데이터 로드와 반응형 홈 화면 |
| `theme.tokens.css`, `theme.dark.css` | 색상·다크 모드 토큰 |
| `theme.shell.css`, `theme.home.css`, `theme.app.css` | 공통 틀, 홈, 앱 화면 스타일 |

## 디자인 메모

- 팔레트: 세이지 바탕, 짙은 녹색, 따뜻한 황금색 포커스
- 글꼴: 앱의 로컬 Pretendard/system sans-serif 설정을 상속. 외부 글꼴을 불러오지 않음
- 장식: 로컬 SVG와 CSS 도형. 원본 시안의 외부 CDN, 고정 상품 이미지, 예시 상품 문구는 옮기지 않음
- 반응형: 320, 375, 768, 1024, 1440, 1920px 화면 폭을 확인
