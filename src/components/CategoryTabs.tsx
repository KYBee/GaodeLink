import Link from "next/link";
import { CATEGORIES } from "@/lib/constants";
import type { CategoryId } from "@/lib/types";

interface CategoryTabsProps {
  active?: CategoryId;
  region?: string;
}

export default function CategoryTabs({ active, region = "shanghai" }: CategoryTabsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {CATEGORIES.map((category) => {
        const isActive = active === category.id;
        return (
          <Link
            key={category.id}
            href={`/${region}/${category.id}`}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
              isActive
                ? "border-[color:var(--point)] bg-[color:var(--point)] text-white"
                : "border-[color:var(--ring)]/20 hover:border-[color:var(--ring)]/40"
            }`}
          >
            {category.label_ko}
          </Link>
        );
      })}
    </div>
  );
}
