"use client";

import { useSearchParams } from "next/navigation";
import type { Place } from "@/lib/types";
import RedirectClient from "./redirect-client";

export default function GoClient({
  places,
  keys,
}: {
  places: Place[];
  keys: Record<string, number>;
}) {
  const key = useSearchParams().get("key") ?? "";
  const index = Object.hasOwn(keys, key) ? keys[key] : undefined;
  const place = index === undefined ? undefined : places[index];

  if (!place) {
    return (
      <div className="surface max-w-md space-y-2 p-6 text-center">
        <h1 className="text-lg font-semibold">장소를 찾을 수 없습니다</h1>
        <p className="text-sm text-[color:var(--muted)]">
          잘못된 주소이거나 삭제된 장소입니다.
        </p>
      </div>
    );
  }

  return <RedirectClient place={place} />;
}
