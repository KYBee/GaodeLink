"use client";

import { useEffect, useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import ActionButton from "@/components/ActionButton";
import ButtonGroup from "@/components/ButtonGroup";
import {
  buildAmapMobileUrl,
  buildAmapWebUrl,
  isMobileUserAgent,
} from "@/lib/amap";
import { isLikelyChainPlace } from "@/lib/chain";
import type { Place } from "@/lib/types";

export default function RedirectClient({
  place,
}: {
  place: Place;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const isChainPlace = isLikelyChainPlace(place);
  const mapButtonLabel = isChainPlace ? "지점 목록 보기" : "지도 열기";
  const mapPlace = useMemo(
    () => (isChainPlace ? { ...place, amap_search_keyword: place.name_zh } : place),
    [isChainPlace, place]
  );
  const mobileUrl = useMemo(() => buildAmapMobileUrl(mapPlace), [mapPlace]);
  const webUrl = useMemo(() => buildAmapWebUrl(mapPlace), [mapPlace]);

  useEffect(() => {
    const userAgent = navigator.userAgent ?? "";
    const resolvedTarget = isMobileUserAgent(userAgent) ? mobileUrl : webUrl;
    setTarget(resolvedTarget);
    const timer = window.setTimeout(() => {
      window.open(resolvedTarget, "_blank", "noopener,noreferrer");
    }, 700);
    return () => window.clearTimeout(timer);
  }, [mobileUrl, webUrl]);

  const defaultCopyUrl = webUrl;

  return (
    <div className="surface mx-auto flex w-full max-w-xl flex-col gap-5 p-5 sm:p-8 text-left">
      <div className="min-w-0 space-y-2">
        <h1 className="text-lg font-semibold">고덕지도 여는 중...</h1>
        <p className="break-words text-sm text-[color:var(--muted)]">
          자동 이동이 막히면 아래 버튼을 사용하세요.
        </p>
        <p className="text-xs text-[color:var(--muted)]">
          웹은 Amap 웹검색으로, 모바일은 앱 전환 링크로 이동합니다.
        </p>
        {isChainPlace && (
          <p className="text-xs text-[color:var(--muted)]">
            체인 매장은 검색 결과에서 가까운 지점을 선택하세요.
          </p>
        )}
      </div>

      <ButtonGroup>
        {target && (
          <ActionButton as="a" href={target} variant="primary">
            {mapButtonLabel}
          </ActionButton>
        )}
        <CopyButton label="중국어명 복사" value={place.name_zh} />
        <CopyButton label="링크 복사" value={defaultCopyUrl} />
      </ButtonGroup>
    </div>
  );
}
