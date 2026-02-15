"use client";

import { useEffect, useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import ActionButton from "@/components/ActionButton";
import ButtonGroup from "@/components/ButtonGroup";
import { buildAmapPoiDetailUrl, buildAmapSearchUrl } from "@/lib/amap";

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
  searchKeyword,
  searchCity,
}: {
  poiid: string;
  nameZh: string;
  searchKeyword?: string;
  searchCity?: string;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const hasPoiid = Boolean(poiid?.trim());
  const hasSearchFallback = Boolean(searchKeyword?.trim());

  const urls = useMemo(() => {
    if (typeof navigator === "undefined") return null;
    if (hasPoiid) {
      return resolveTarget(poiid);
    }
    if (hasSearchFallback) {
      const searchUrl = buildAmapSearchUrl(
        searchKeyword ?? "",
        searchCity ?? "310000"
      );
      return { target: searchUrl, mobileUrl: searchUrl, desktopUrl: searchUrl };
    }
    return null;
  }, [hasPoiid, hasSearchFallback, poiid, searchKeyword, searchCity]);

  useEffect(() => {
    if (!urls) return;
    setTarget(urls.target);
    const timer = window.setTimeout(() => {
      window.open(urls.target, "_blank");
    }, 700);
    return () => window.clearTimeout(timer);
  }, [urls]);

  const defaultCopyUrl = hasPoiid
    ? buildAmapPoiDetailUrl(poiid)
    : buildAmapSearchUrl(searchKeyword ?? "", searchCity ?? "310000");

  return (
    <div className="surface mx-auto flex w-full max-w-xl flex-col gap-5 p-5 sm:p-8 text-left">
      <div className="min-w-0 space-y-2">
        <h1 className="text-lg font-semibold">고덕지도 여는 중...</h1>
        <p className="break-words text-sm text-[color:var(--muted)]">
          자동 이동이 막히면 아래 버튼을 사용하세요.
        </p>
        {!hasPoiid && hasSearchFallback && (
          <p className="text-xs text-[color:var(--muted)]">
            여러 지점이 있어, 전체 지점 목록을 보여드려요.
          </p>
        )}
      </div>

      <ButtonGroup>
        {target && (
          <ActionButton as="a" href={target} variant="primary">
            링크로 열기
          </ActionButton>
        )}
        <CopyButton label="중국어명 복사" value={nameZh} />
        <CopyButton label="링크 복사" value={defaultCopyUrl} />
      </ButtonGroup>
    </div>
  );
}
