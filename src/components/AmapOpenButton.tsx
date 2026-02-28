"use client";

import type { ReactNode } from "react";
import {
  buildAmapMobileUrl,
  buildAmapWebUrl,
  isMobileUserAgent,
  type AmapSearchPlaceInput,
} from "@/lib/amap";

interface AmapOpenButtonProps {
  place: AmapSearchPlaceInput;
  className: string;
  children: ReactNode;
}

export default function AmapOpenButton({
  place,
  className,
  children,
}: AmapOpenButtonProps) {
  const handleClick = () => {
    const userAgent = navigator.userAgent ?? "";
    const targetUrl = isMobileUserAgent(userAgent)
      ? buildAmapMobileUrl(place)
      : buildAmapWebUrl(place);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <button type="button" onClick={handleClick} className={className}>
      {children}
    </button>
  );
}
