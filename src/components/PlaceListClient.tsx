import type { Place } from "@/lib/types";
import PlaceCard from "@/components/PlaceCard";

interface PlaceListClientProps {
  places: Place[];
}

// 장소 카드 목록. 폰 한 줄, PC 세 칸. (검색은 머리말 전체 검색이 맡는다)
export default function PlaceListClient({ places }: PlaceListClientProps) {
  return (
    <div className="grid gap-3.5 md:grid-cols-3 md:gap-4">
      {places.map((place) => (
        <PlaceCard key={place.id} place={place} detailOnly />
      ))}
    </div>
  );
}
