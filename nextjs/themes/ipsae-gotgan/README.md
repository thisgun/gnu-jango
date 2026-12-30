# 잎새곳간(ipsae-gotgan) 테마

모임(게시판)과 가게(쇼핑몰)를 함께 쓰는 사이트의 Next.js 테마입니다. 그누보드5 PHP 테마 `ipsae-gotgan` 의 색, 창가 그림,
첫 화면 구성을 옮겼습니다.

## 화면

- 맨 위 띠: 공지 게시판의 가장 새 글, 로그인과 회원 메뉴
- 머리: 로고 옆의 「모임/가게」 전환, 펼침 메뉴(모임은 관리자 메뉴, 가게는 상품 분류와 유형), 검색, 밝기 전환, 글쓰기 또는 장바구니.
  휴대폰에서는 서랍으로 바뀝니다. 모임 첫 화면에서는 창가 그림 위에 투명하게 얹힙니다
- 모임 첫 화면: 창가와 로그인, 새 글·인기 글·최근 댓글, 사진 벽, 게시판 상자와 설문, 가게로 이어지는 띠, 자주 묻는 질문
- 그 밖의 화면(게시판, 상품, 장바구니, 마이페이지): 앱의 화면을 그대로 쓰고 색과 모서리만 바꿉니다. 가게는 모서리를 거의 세웁니다

「인기 글」은 첫 화면이 읽은 최근 글 가운데 조회수가 많은 순서입니다. 글이나 상품이 없는 구역은 나오지 않습니다.

## 쓰는 법

관리자 › 테마 설정에서 **잎새곳간 (모임·가게)** 을 고릅니다(`cf_theme=ipsae-gotgan`).

```bash
cd nextjs
npm run build:theme:ipsae-gotgan        # templates/theme/, theme_static/ 의 ipsae-gotgan 을 다시 만든다
npm run check:theme-sync:ipsae-gotgan

# 고치면서 보기 (Django 는 8000)
G5_NEXT_RUNTIME=server G5_API_INTERNAL_URL=http://127.0.0.1:8000/api/v1 NEXT_PUBLIC_API_URL= \
NEXT_PUBLIC_G5_URL=http://127.0.0.1:8000 NEXT_PUBLIC_APP_URL=http://127.0.0.1:3301 \
  node scripts/with-theme.mjs ipsae-gotgan -- npx next dev -H 127.0.0.1 -p 3301
IPSAE_BASE_URL=http://127.0.0.1:3301 npx playwright test tests/ipsae-gotgan-theme.spec.ts
```

사이트 이름은 `theme.config.ts` 의 `logoText` 입니다. 비우면 관리자 환경설정의 홈페이지 제목이 나옵니다. 첫 화면의 큰 글과
꼬리의 소개도 같은 파일에서 바꿉니다. 사업자 정보는 관리자 설정에서 읽습니다.

## 앱 CSS 가 바뀌면

앱 화면의 CSS 가운데 일부는 기본 테마에만 걸립니다. `theme.app.generated.css` 는 그 규칙을 이 테마의 이름으로 옮긴 파일입니다.
`src/app/*.css` 를 고친 뒤에는 다시 만듭니다. 만들지 않으면 `build:theme:ipsae-gotgan` 이 실패합니다.

```bash
node scripts/generate-theme-app-css.mjs ipsae-gotgan
```

## 파일

| 파일 | 역할 |
| --- | --- |
| `theme.config.ts` · `components.tsx` | 문구, 슬롯 연결(`LayoutShell`, `HomePage`) |
| `layout-shell.tsx` · `site-header.tsx` · `site-footer.tsx` | 머리와 꼬리 |
| `desktop-nav.tsx` · `menu-drawer.tsx` · `search-dialog.tsx` · `nav-link.tsx` | 펼침 메뉴, 서랍, 검색 창 |
| `use-site-data.ts` | 메뉴, 상품 분류, 공개 설정, 새 공지를 읽는 훅 |
| `home.tsx` · `home-content.tsx` · `home-data.ts` | 첫 화면. 고르고 줄 세우는 규칙은 `home-data.ts` 에 있다 |
| `scroll-reveal.ts` · `theme.motion.css` | 스크롤할 때 구역이 떠오르는 효과. 움직임 줄이기를 켠 사람에게는 나오지 않는다 |
| `login-card.tsx` · `poll-box.tsx` · `art.tsx` | 로그인 카드, 설문, 창가 그림과 로고 |
| `theme.tokens.css` | 색, 간격, 모서리(밝은 화면과 어두운 화면) |
| `theme.app.css` | 앱 화면의 토큰(`--solune-*`, shadcn, daisyUI)을 위의 색에 잇는다 |
| `theme.frame.css` · `theme.home.css` | 머리·꼬리·단추, 첫 화면 |
