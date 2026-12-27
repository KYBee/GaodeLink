"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countOncePerTab, isCountable } from "@/lib/countClient";
import { sendPageView } from "@/lib/ga";

/** 방문을 센다. 화면에는 아무것도 그리지 않는다. */
export default function VisitCounter() {
  const pathname = usePathname();
  useEffect(() => {
    countOncePerTab("visit");
    if (isCountable()) sendPageView();
  }, [pathname]);
  return null;
}
