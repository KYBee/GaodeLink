"use client";

import { useState } from "react";
import QrDialog from "@/components/QrDialog";

interface PhoneQrButtonProps {
  /** QR에 담을 주소. 비우면 지금 보고 있는 페이지 주소를 쓴다. */
  url?: string;
  /** url 대신 열 때마다 주소를 만들 함수 (예: 내 리스트 공유 링크) */
  getUrl?: () => string;
  /** 창을 열기 전에 확인할 것. false 를 돌려주면 열지 않는다. */
  onBeforeOpen?: () => boolean;
  label?: string;
  title?: string;
  description?: string;
  className?: string;
}

const BUTTON =
  "inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--card)] px-5 text-[15px] font-bold transition hover:border-[color:var(--ring)]/60";

/** "폰으로 보내기 (QR)" 버튼. PC에서 보던 화면을 폰 카메라로 옮긴다. */
export default function PhoneQrButton({
  url,
  getUrl,
  onBeforeOpen,
  label = "폰으로 보내기 (QR)",
  title = "폰으로 보내기",
  description = "폰 카메라로 찍으면 이 화면이 폰에서 열려요.",
  className = BUTTON,
}: PhoneQrButtonProps) {
  const [openUrl, setOpenUrl] = useState("");

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          if (onBeforeOpen?.() === false) return;
          setOpenUrl(getUrl?.() ?? url ?? window.location.href);
        }}
      >
        {label}
      </button>
      <QrDialog
        open={Boolean(openUrl)}
        onClose={() => setOpenUrl("")}
        title={title}
        url={openUrl}
        description={description}
      />
    </>
  );
}
