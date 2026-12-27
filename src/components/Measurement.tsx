"use client";

import { useEffect } from "react";
import { sourceOf } from "@/lib/counts";
import { track } from "@/lib/measure";

/** 이 화면(탭)에서 이미 방문을 알렸는지. 화면 안 이동과 개발 모드의 두 번 실행에도 한 번만 알린다. */
let visited = false;

/**
 * 탭을 처음 열 때 방문을 한 번 알린다. 화면에는 아무것도 그리지 않는다.
 * 운영자 숫자 화면(/stats)은 세지 않는다. 실패해도 사이트는 그대로다.
 */
export default function Measurement() {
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
  return null;
}
