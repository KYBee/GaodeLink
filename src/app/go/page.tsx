import type { Metadata } from "next";
import { Suspense } from "react";
import { getLegacyKeyTargets } from "@/lib/data";
import type { Place } from "@/lib/types";
import GoClient from "./go-client";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// 예전에 공유된 /go/{id|slug} 주소는 public/_redirects 가 /go?key={키} 로 보낸다(src/lib/legacyRedirects.ts).
// 이 한 페이지가 키로 장소를 찾아 고덕지도를 연다. 장소마다 페이지를 만들지 않아 파일 수가 늘지 않는다.
function goData(): { places: Place[]; keys: Record<string, number> } {
  const places: Place[] = [];
  const indexById = new Map<string, number>();
  const keys: Record<string, number> = {};
  for (const [key, place] of getLegacyKeyTargets()) {
    let index = indexById.get(place.id);
    if (index === undefined) {
      // 지도 열기에 필요 없는 긴 설명은 빼고 넘겨 페이지를 가볍게 한다.
      const { short_desc: _short, long_desc: _long, source_ids: _sources, ...rest } = place;
      index = places.push(rest) - 1;
      indexById.set(place.id, index);
    }
    keys[key] = index;
  }
  return { places, keys };
}

export default function GoPage() {
  const { places, keys } = goData();
  return (
    <main className="grid-overlay">
      <section className="container flex min-h-screen items-center justify-center py-20">
        <Suspense fallback={null}>
          <GoClient places={places} keys={keys} />
        </Suspense>
      </section>
    </main>
  );
}
