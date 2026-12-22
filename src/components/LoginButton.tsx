import type { AccountProvider } from "@/lib/account";
import { loginUrl, PROVIDER_LABELS } from "@/lib/accountClient";

/** 카카오 버튼. 정해진 색과 문구를 쓰고, 화면 밝기에 따라 바꾸지 않는다. */
export default function LoginButton({ provider, onStart }: { provider: AccountProvider; onStart?: () => void }) {
  return (
    // 서버로 넘어가는 주소라 미리 읽어 두는 next/link 를 쓰지 않는다.
    <a
      href={loginUrl(provider)}
      onClick={onStart}
      className="inline-flex min-h-12 w-full max-w-xs items-center justify-center rounded-xl bg-[#FEE500] px-6 text-base font-bold text-black/85"
    >
      {PROVIDER_LABELS[provider]} 로그인
    </a>
  );
}
