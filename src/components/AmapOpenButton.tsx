"use client";

import { useState, type ReactNode } from "react";
import QrDialog from "@/components/QrDialog";
import {
  buildAmapLink,
  buildAmapOpenTarget,
  isMobileUserAgent,
  type AmapSearchPlaceInput,
} from "@/lib/amap";
import { track } from "@/lib/measure";
import {
  PC_WEB_BUTTON_LABEL,
  PC_WEB_NOTE,
  PHONE_OPEN_LEAD,
  PHONE_OPEN_TITLE,
} from "@/lib/phoneOpen";

interface AmapOpenButtonProps {
  place: AmapSearchPlaceInput;
  className: string;
  children: ReactNode;
  /** PC에서 동작: "qr"은 폰으로 넘기는 QR 창을 먼저 띄우고, "direct"는 바로 웹 지도를 연다. */
  desktop?: "qr" | "direct";
}

// 앱이 열리면 이 페이지는 가려진다. 그대로 보이면 앱이 없거나 막힌 것으로 보고 안내로 보낸다.
const APP_OPEN_WAIT_MS = 1800;

const WEB_BUTTON =
  "min-h-[52px] w-full rounded-2xl bg-[color:var(--point-strong)] px-6 text-base font-bold text-white transition hover:opacity-90";

function openWeb(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}

export default function AmapOpenButton({
  place,
  className,
  children,
  desktop = "qr",
}: AmapOpenButtonProps) {
  // PC에서 띄울 웹 지도 주소. 비어 있으면 QR 창이 닫힌 상태다.
  const [webUrl, setWebUrl] = useState("");

  const handleClick = () => {
    const userAgent = navigator.userAgent ?? "";
    const target = buildAmapOpenTarget(place, userAgent, window.location.origin);
    const showQr = target.kind === "web" && desktop === "qr" && !isMobileUserAgent(userAgent);
    track("map_open", { target: target.kind !== "web" ? "app" : showQr ? "qr" : "web" });

    if (target.kind === "web") {
      // PC 웹은 로그인 창이 뜰 수 있어서 폰으로 넘기는 QR을 먼저 보여 준다.
      if (showQr) {
        setWebUrl(target.url);
        return;
      }
      openWeb(target.url);
      return;
    }

    window.location.href = target.url;
    window.setTimeout(() => {
      if (!document.hidden) window.location.href = target.fallbackUrl;
    }, APP_OPEN_WAIT_MS);
  };

  return (
    <>
      <button type="button" onClick={handleClick} className={className}>
        {children}
      </button>
      {desktop === "qr" && (
        <QrDialog
          open={Boolean(webUrl)}
          onClose={() => setWebUrl("")}
          title={PHONE_OPEN_TITLE}
          url={webUrl ? buildAmapLink(place, "mobile") : ""}
          description={`${PHONE_OPEN_LEAD} 열려요. ${PC_WEB_NOTE}.`}
        >
          <button
            type="button"
            className={WEB_BUTTON}
            onClick={() => {
              openWeb(webUrl);
              setWebUrl("");
            }}
          >
            {PC_WEB_BUTTON_LABEL}
          </button>
        </QrDialog>
      )}
    </>
  );
}
