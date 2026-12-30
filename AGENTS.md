# 저장소 작업 지침

## 관리자 경로는 Django가 담당한다

- 관리자 화면은 Django Unfold가 `/admin/`에서 제공한다. Next.js에 `/admin` 페이지, route handler, middleware/proxy 분기를 새로 만들거나 예전 Next.js 관리자 SPA 및 `/api/v1/admin/*`를 복구하지 않는다.
- Next server runtime에서 `/admin`과 하위 경로는 `next.config.ts`의 `djangoAdminRedirects()`를 통해 Django의 공개 origin으로 리다이렉트한다. `redirects()` 호출, `allowedDevOrigins`, `trailingSlash: false`, `shortBoardSegment`의 `admin` 제외, `privateNoindexSources`의 `/admin/:path*`를 보존한다.
- 관리자 링크는 `/admin/`, `/admin/auth/user/?q=...`처럼 상대 경로로 유지한다. loopback 주소나 특정 서버의 절대 URL을 링크에 넣지 않는다.
- `src/components/legacy-route-bridge.tsx`, `src/lib/config.ts`, `src/app/robots.ts`의 `admin` 경로 제외를 보존한다.
- `example/urls.py`의 Django 관리자 경로와 `/admin` slash 리다이렉트를 보존한다. `APPEND_SLASH=False`를 유지하고, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, 세션 쿠키 등 관리자 접근 보안 설정을 약화하지 않는다. 관리자 클래스는 Unfold의 `ModelAdmin` 및 `unfold.forms.ActionForm`을 사용한다.

## 공유 로컬 서버와 작업 트리를 보호한다

- 이미 실행 중인 서버와 포트는 사용자의 것으로 취급한다. 확인을 위해 읽기 전용 요청만 보내고, 프로세스를 종료·재시작·교체하거나 사용 중인 포트에 새 서버를 띄우지 않는다.
- 공유 main 작업 트리는 오래됐거나 미커밋 변경이 있을 수 있다. 그 트리에서 Next.js를 실행하지 않는다. `git pull`, `git reset`, `git stash`, `git checkout -- .` 등 작업 트리를 바꾸는 명령도 실행하지 않는다.
- 다른 작업 트리의 `.env.local`, `next.config.ts`, `node_modules`를 수정하거나 공유 main의 `node_modules`를 junction으로 연결하지 않는다.

## Next.js 실행이 필요한 경우

- `origin/main`에서 별도 worktree를 만들고 그 안에서 `npm ci`를 실행한다. 이미 떠 있는 Django 서버의 포트를 확인해 재사용하고, Next.js는 사용 중이 아니며 Windows 예약 범위에도 없는 별도 포트에서 `npm run dev:local -- --django-port <Django 포트> --next-port <새 포트>`로 실행한다.
- 알려진 이 개발 환경에서 `3000`, `8000`, `8081`, `8088`은 먼저 사용 가능하다고 가정하지 않는다. 포트 상태와 `netsh int ipv4 show excludedportrange protocol=tcp` 결과를 확인한다.
- `npm run dev:local -- --smoke-only`는 서버를 시작하지 않는 검증 모드다. 실행 중인 서버에 대한 요청만 수행한다.

## 완료 전 확인

- 로컬 구성이 3000번 Next와 8000번 Django를 사용하는 경우, `curl.exe`로 `http://127.0.0.1:3000/admin`과 `http://127.0.0.1:8000/admin/`을 읽기 전용으로 확인한다. 기대 결과는 각각 Django `/admin/`으로 가는 `307`, 비로그인 시 `/admin/login/?next=/admin/`으로 가는 `302`다. 구성이 다르면 실제 설정을 먼저 확인하고 결과를 보고한다.
- Next worktree에서 `npm run check:server-redirects`와 `npm run dev:local -- --smoke-only`를 실행한다. smoke 확인은 8개 경로(홈, 로그인, 쇼핑몰, 게시판, 상품 상세, 게시판 목록, API 프록시, 관리자 리다이렉트)를 확인한다.
- 하나라도 실패하면 서버를 다시 띄워 실패를 덮지 않는다. 명령과 실패 결과를 보고하고 멈춘다.
- 관리자 경로, 리다이렉트, Django URL 또는 관리자 보안 설정을 수정했다면 별도 브랜치의 PR로 검토받고 `nextjs` 및 `server-smoke` CI를 통과시킨다.

자세한 작업용 체크리스트는 [`docs/handoff/codex-admin-url-guard-prompt.md`](docs/handoff/codex-admin-url-guard-prompt.md)를 따른다.
