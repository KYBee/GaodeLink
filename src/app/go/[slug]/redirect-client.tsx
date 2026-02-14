"use client";

import { useEffect, useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";

function resolveTarget(poiid: string) {
  const safe = encodeURIComponent(poiid.trim());
  const isMobileUA = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isTouch = (navigator.maxTouchPoints ?? 0) > 0;
  const useMobile = isMobileUA || isTouch;
  const mobileUrl = `https://uri.amap.com/poidetail?poiid=${safe}&callnative=1&src=gaodelink`;
  const desktopUrl = `https://ditu.amap.com/place/${safe}`;
  return { target: useMobile ? mobileUrl : desktopUrl, mobileUrl, desktopUrl };
}

export default function RedirectClient({
  poiid,
  nameZh,
}: {
  poiid: string;
  nameZh: string;
}) {
  const [target, setTarget] = useState<string | null>(null);

  const urls = useMemo(() => {
    if (typeof navigator === "undefined") return null;
    return resolveTarget(poiid);
  }, [poiid]);

  useEffect(() => {
    if (!urls) return;
    setTarget(urls.target);
    const timer = window.setTimeout(() => {
      window.open(urls.target, "_blank");
    }, 700);
    return () => window.clearTimeout(timer);
  }, [urls]);

  const mobileCopyUrl = `https://uri.amap.com/poidetail?poiid=${encodeURIComponent(
    poiid.trim()
  )}&callnative=1&src=gaodelink`;

  return (
    <div className="surface mx-auto mt-6 flex max-w-md flex-col gap-3 p-6 text-center">
      <h1 className="text-lg font-semibold">고덕지도 여는 중...</h1>
      <p className="text-sm text-[color:var(--muted)]">
        새 창이 열립니다. 막히면 아래 버튼을 사용하세요.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <CopyButton label="중국어명 복사" value={nameZh} />
        <CopyButton label="고덕링크 복사" value={mobileCopyUrl} />
        {target && (
          <a
            href={target}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-[color:var(--ring)]/20 px-4 py-2 text-sm font-semibold"
          >
            링크로 열기
          </a>
        )}
      </div>
    </div>
  );
}
