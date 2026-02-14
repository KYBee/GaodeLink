import type { ReactNode } from "react";

interface ActionButtonProps {
  as?: "a" | "button";
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary";
  children: ReactNode;
  extraClassName?: string;
}

export default function ActionButton({
  as = "button",
  href,
  onClick,
  variant = "secondary",
  children,
  extraClassName = "",
}: ActionButtonProps) {
  const base =
    "w-full sm:w-auto rounded-full px-5 py-3 text-center text-sm font-semibold transition";
  const styles =
    variant === "primary"
      ? "bg-[color:var(--point)] text-white hover:opacity-90"
      : "border border-[color:var(--ring)]/30 bg-transparent text-[color:var(--ink)] hover:border-[color:var(--point)]/40";

  if (as === "a") {
    return (
      <a href={href} className={`${base} ${styles} ${extraClassName}`}>
        {children}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} className={`${base} ${styles} ${extraClassName}`}>
      {children}
    </button>
  );
}
