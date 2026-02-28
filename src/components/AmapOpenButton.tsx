"use client";

import type { ReactNode } from "react";
import {
  buildAmapLink,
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
    const device = isMobileUserAgent(userAgent) ? "mobile" : "web";
    const targetUrl = buildAmapLink(place, device);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <button type="button" onClick={handleClick} className={className}>
      {children}
    </button>
  );
}
