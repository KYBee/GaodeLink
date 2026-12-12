import Link from "next/link";
import type { CategoryTab } from "@/lib/cityOverview";
import type { CategoryId } from "@/lib/types";

interface CategoryTabsProps {
  region: string;
  /** 장소가 있는 분류만 (categoryTabs()로 만든다) */
  tabs: CategoryTab[];
  active?: CategoryId;
  className?: string;
}

// 분류 알약 탭: "여행지 6". 지금 보는 분류는 진한 알약.
export default function CategoryTabs({ region, tabs, active, className = "" }: CategoryTabsProps) {
  return (
    <nav aria-label="분류" className={`flex flex-wrap gap-2 ${className}`}>
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <Link
            key={tab.id}
            href={`/${region}/${tab.id}`}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-4 text-sm font-bold transition md:px-[18px] ${
              isActive
                ? "border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]!"
                : "border-[color:var(--ring)]/30 hover:border-[color:var(--ring)]/60"
            }`}
          >
            {tab.label} {tab.count}
          </Link>
        );
      })}
    </nav>
  );
}
