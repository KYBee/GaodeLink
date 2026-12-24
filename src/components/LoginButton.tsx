import type { AccountProvider } from "@/lib/account";
import { loginUrl, PROVIDER_LABELS } from "@/lib/accountClient";

/**
 * 제공사가 나눠 주는 공식 버튼 그림. 심볼과 글자의 모양, 색, 비율을 바꾸지 않는다. 화면 밝기에도 맞추지 않는다.
 * 폭은 디자인 가이드대로 좌우 여백만 같은 만큼 늘리거나 줄여 칸에 맞춘다.
 */
const BUTTON_IMAGES: Record<AccountProvider, { src: string; width: number; height: number; frame: string }> = {
  // 카카오디벨로퍼스 > 도구 > 디자인 리소스 다운로드 > 카카오 로그인, 완성형(한국어)
  kakao: { src: "/kakao-login.png", width: 672, height: 92, frame: "bg-[#FEE500]" },
};

export default function LoginButton({ provider, onStart }: { provider: AccountProvider; onStart?: () => void }) {
  const image = BUTTON_IMAGES[provider];
  return (
    // 서버로 넘어가는 주소라 미리 읽어 두는 next/link 를 쓰지 않는다.
    <a
      href={loginUrl(provider)}
      onClick={onStart}
      className={`flex h-12 w-full items-center justify-center overflow-hidden rounded-xl ${image.frame}`}
    >
      {/* 정적 내보내기라 next/image 최적화를 쓰지 않는다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        alt={`${PROVIDER_LABELS[provider]} 로그인`}
        width={image.width}
        height={image.height}
        className="h-12 w-auto max-w-none shrink-0"
      />
    </a>
  );
}
