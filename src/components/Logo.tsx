import type { ImgHTMLAttributes } from "react";

type LogoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">;

export default function Logo(props: LogoProps) {
  return (
    <img
      src="/gaodelink.png"
      alt="고덕링크 로고"
      width={512}
      height={512}
      decoding="async"
      {...props}
    />
  );
}
