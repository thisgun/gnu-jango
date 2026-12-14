# Codex 작업 프롬프트: Django 관리자 URL 보호

이 내용을 관리자 URL과 관련된 작업 지시 맨 앞에 붙여 사용한다. 답변과 진행 메모는 한국어로 작성한다.

---

## 반드시 지킬 구조

- 관리자는 Django Unfold가 `/admin/`에서 제공한다. Next.js에는 관리자 페이지가 없고, 예전 Next.js 관리자 SPA 및 `/api/v1/admin/*`도 없다.
- Next server runtime은 `next.config.ts`의 `djangoAdminRedirects()`를 통해 `/admin` 및 하위 경로를 Django 공개 origin으로 보낸다. Django를 우회하거나 Next가 관리자 요청을 가로채지 않게 한다.
- Django URL 구성에서 `APPEND_SLASH=False`이며 `/admin`에서 `/admin/`으로 가는 리다이렉트와 `admin/` URL을 사용한다.

## 먼저 보호할 것

- 실행 중인 로컬 서버와 포트는 사용자의 것으로 간주한다. 종료, 재시작, 교체하거나 해당 포트에 새 서버를 올리지 않는다. 현재 응답 확인에 필요한 GET 요청만 보낸다.
- 공유 main 작업 트리는 오래된 커밋이거나 미커밋 변경을 포함할 수 있다. 그곳에서 Next를 실행하지 않고 `git pull`, `git reset`, `git stash`, `git checkout -- .`을 실행하지 않는다.
- 다른 worktree의 `.env.local`, `next.config.ts`, `node_modules`를 수정하지 않는다. 관리자 링크를 loopback 등의 절대 주소로 바꾸지 않는다.

## 변경 금지 영역

- Next에 `/admin` 페이지, route handler, middleware/proxy를 만들지 않는다.
- `next.config.ts`에서 `djangoAdminRedirects()`의 `redirects()` 호출, `allowedDevOrigins`, `trailingSlash: false`, `shortBoardSegment`의 `admin` 제외, `privateNoindexSources`의 `/admin/:path*`를 삭제하거나 약화하지 않는다.
- `src/components/legacy-route-bridge.tsx`, `src/lib/config.ts`, `src/app/robots.ts`의 관리자 경로 제외를 제거하지 않는다.
- `example/urls.py`의 Django admin 경로 및 slash 리다이렉트, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, 세션 쿠키 설정을 관리자 접속이 막히는 방향으로 바꾸지 않는다. Unfold 관리자 클래스와 폼을 유지한다.

## Next를 직접 띄워야 할 때

1. 현재 main 트리를 바꾸지 말고 `origin/main`에서 별도 worktree와 작업 브랜치를 만든다.
2. 그 worktree의 `nextjs`에서 `npm ci`를 실행한다. 공유 main의 `node_modules`를 연결하지 않는다.
3. 현재 Django 서버의 포트를 읽기 전용으로 확인하고 재사용한다. Next에는 사용 중이 아니고 Windows 예약 범위에도 없는 포트를 선택한다. 이 개발 환경에서 `3000`, `8000`, `8081`, `8088`은 먼저 비어 있다고 가정하지 않는다. 필요하면 `netsh int ipv4 show excludedportrange protocol=tcp`로 예약 범위를 확인한다.
4. `npm run dev:local -- --django-port <기존 Django 포트> --next-port <새 Next 포트>`를 사용한다. 이미 떠 있는 서버를 자동으로 재시작하거나 교체하지 않는다.

## 끝내기 전에 실행하고 결과를 보고한다

현재 로컬 구성이 Next `3000`, Django `8000`을 사용할 때 다음 두 요청을 읽기 전용으로 확인한다.

```powershell
curl.exe -s -o NUL -w "%{http_code} -> %{redirect_url}\n" http://127.0.0.1:3000/admin
# 기대: 307 -> http://127.0.0.1:8000/admin/
curl.exe -s -o NUL -w "%{http_code} -> %{redirect_url}\n" http://127.0.0.1:8000/admin/
# 비로그인 요청 기대: 302 -> http://127.0.0.1:8000/admin/login/?next=/admin/
```

현재 환경을 확인한 `origin/main` worktree에서 다음도 실행한다. `--smoke-only`는 서버를 시작하지 않는다.

```powershell
npm run check:server-redirects
npm run dev:local -- --smoke-only
```

smoke는 홈, 로그인, 쇼핑몰, 게시판, 상품 상세, 게시판 목록, API 프록시, 관리자 리다이렉트의 8개 항목을 확인한다. 하나라도 실패하면 서버를 다시 띄워 덮지 않는다. 실패한 명령과 출력을 보고하고, 다음 조치가 필요하면 사용자에게 알린다.

`next.config.ts`, Django URL 또는 관리자 보안 설정 변경은 별도 브랜치의 PR로 검토한다. CI의 `nextjs` 및 `server-smoke`가 통과해야 한다.
