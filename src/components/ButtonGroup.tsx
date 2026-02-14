import type { ReactNode } from "react";

interface ButtonGroupProps {
  children: ReactNode;
}

export default function ButtonGroup({ children }: ButtonGroupProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
      {children}
    </div>
  );
}
