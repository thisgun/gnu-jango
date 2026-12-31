import { ChevronRight } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { G5Link as Link } from "@/components/ui/g5-link";
import { formatNumber } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";

export function LoginCard() {
  const { user, logout } = useAuthStore();
  if (!user) {
    return (
      <section className="gt-login" aria-labelledby="gt-login">
        <h2 id="gt-login">로그인</h2>
        <LoginForm redirectAfterLogin="/" variant="compact" />
      </section>
    );
  }
  return (
    <section className="gt-login gt-login--in" aria-labelledby="gt-login">
      <h2 id="gt-login">{user.mb_nick || user.mb_name || user.mb_id}님, 반가워요</h2>
      <ul>
        <li><Link href="/mypage">마이페이지<ChevronRight className="gt-icon" aria-hidden="true" /></Link></li>
        <li><Link href="/mypage/points">포인트<strong>{formatNumber(Number(user.mb_point) || 0)}</strong></Link></li>
        <li><Link href={`/recent?mb_id=${encodeURIComponent(user.mb_id)}`}>내가 쓴 글<ChevronRight className="gt-icon" aria-hidden="true" /></Link></li>
        {user.is_super_admin ? <li><a href="/admin/">관리자<ChevronRight className="gt-icon" aria-hidden="true" /></a></li> : null}
      </ul>
      <button type="button" className="gt-btn" onClick={() => void logout()}>로그아웃</button>
    </section>
  );
}
