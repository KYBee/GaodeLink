"use client";

import { useEffect, useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import ActionButton from "@/components/ActionButton";
import ButtonGroup from "@/components/ButtonGroup";
import { buildAmapPoiDetailUrl, buildAmapSearchUrl } from "@/lib/amap";

export default function RedirectClient({
  poiid,
  amapUri,
  nameZh,
  searchKeyword,
  searchCity,
}: {
  poiid: string;
  amapUri?: string;
  nameZh: string;
  searchKeyword?: string;
  searchCity?: string;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const hasPoiid = Boolean(poiid?.trim());
  const hasAmapUri = Boolean(amapUri?.trim());
  const hasSearchFallback = Boolean(searchKeyword?.trim());

  const urls = useMemo(() => {
    if (hasAmapUri) {
      const uri = amapUri?.trim() ?? "";
      return { target: uri, mobileUrl: uri, desktopUrl: uri };
    }
    if (hasPoiid) {
      const poiUrl = buildAmapPoiDetailUrl(poiid);
      return { target: poiUrl, mobileUrl: poiUrl, desktopUrl: poiUrl };
    }
    if (hasSearchFallback) {
      const searchUrl = buildAmapSearchUrl(
        searchKeyword ?? "",
        searchCity ?? "310000"
      );
      return { target: searchUrl, mobileUrl: searchUrl, desktopUrl: searchUrl };
    }
    return null;
  }, [hasAmapUri, amapUri, hasPoiid, hasSearchFallback, poiid, searchKeyword, searchCity]);

  useEffect(() => {
    if (!urls) return;
    setTarget(urls.target);
    const timer = window.setTimeout(() => {
      window.open(urls.target, "_blank");
    }, 700);
    return () => window.clearTimeout(timer);
  }, [urls]);

  const defaultCopyUrl = hasAmapUri
    ? amapUri?.trim() ?? ""
    : hasPoiid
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
