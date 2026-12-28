"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import AnalyticsConsent from "@/components/AnalyticsConsent";
import { readConsent, subscribeConsent } from "@/lib/analyticsConsent";
import { sourceOf } from "@/lib/counts";
import { gaPageView } from "@/lib/ga";
import { track } from "@/lib/measure";

/** 이 화면(탭)에서 이미 방문을 알렸는지. 화면 안 이동과 개발 모드의 두 번 실행에도 한 번만 알린다. */
let visited = false;

const readUnknown = () => "unknown" as const;

/**
 * 탭을 처음 열 때 방문을 한 번 알린다. 운영자 숫자 화면(/stats)은 세지 않는다. 실패해도 사이트는 그대로다.
 * 구글 애널리틱스를 허용한 브라우저에는 처음 연 화면과 화면을 옮길 때마다 화면 조회를 보낸다
 * (/stats, 받은 리스트 /list?p= 는 ga.ts 가 보내지 않는다). 아직 고르지 않았으면 동의 안내를 띄운다.
 */
export default function Measurement() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribeConsent, readConsent, readUnknown);

  useEffect(() => {
    if (visited) return;
    visited = true;
    try {
      if (window.location.pathname.replace(/\/+$/, "") === "/stats") return;
      const source = sourceOf({
        url: window.location.href,
        referrer: document.referrer,
        userAgent: navigator.userAgent,
      });
      track("visit", { source });
    } catch {
      // 세지 못해도 화면은 그대로다.
    }
  }, []);

  useEffect(() => {
    if (consent === "granted") gaPageView();
  }, [pathname, consent]);

  return <AnalyticsConsent />;
}
