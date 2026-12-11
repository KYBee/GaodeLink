"use client";

import type { ReactNode } from "react";
import { buildAmapOpenTarget, type AmapSearchPlaceInput } from "@/lib/amap";
import { REGIONS } from "@/lib/constants";

interface AmapOpenButtonProps {
  place: AmapSearchPlaceInput;
  className: string;
  children: ReactNode;
}

// 앱이 열리면 이 페이지는 가려진다. 그대로 보이면 앱이 없거나 막힌 것으로 보고 안내로 보낸다.
const APP_OPEN_WAIT_MS = 1800;

export default function AmapOpenButton({
  place,
  className,
  children,
}: AmapOpenButtonProps) {
  const handleClick = () => {
    const cityZh = REGIONS.find((region) => region.id === place.region)?.label_zh;
    const target = buildAmapOpenTarget(
      place,
      navigator.userAgent ?? "",
      window.location.origin,
      cityZh
    );

    if (target.kind === "web") {
      window.open(target.url, "_blank", "noopener,noreferrer");
      return;
    }

    window.location.href = target.url;
    window.setTimeout(() => {
      if (!document.hidden) window.location.href = target.fallbackUrl;
    }, APP_OPEN_WAIT_MS);
  };

  return (
    <button type="button" onClick={handleClick} className={className}>
      {children}
    </button>
  );
}
