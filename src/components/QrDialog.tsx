"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { qrSvg } from "@/lib/qr";

interface QrDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** QR에 담을 주소 */
  url: string;
  /** QR 아래 안내 문장 */
  description?: ReactNode;
  /** 안내 아래에 놓을 버튼들 */
  children?: ReactNode;
}

/** PC에서 폰으로 넘길 때 띄우는 QR 창. 바깥을 누르거나 Esc로 닫힌다. */
export default function QrDialog({ open, onClose, title, url, description, children }: QrDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [svg, setSvg] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || !url) return;
    let alive = true;
    qrSvg(url).then((markup) => {
      if (alive) setSvg(markup);
    });
    return () => {
      alive = false;
    };
  }, [open, url]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto w-[min(380px,92vw)] rounded-3xl border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-0 text-[color:var(--ink)] backdrop:bg-black/45"
    >
      <div className="flex flex-col items-center gap-4 p-7 text-center">
        <h2 className="text-xl font-black">{title}</h2>
        <div
          role="img"
          aria-label={`${title} QR 코드`}
          data-qr-url={url}
          className="size-[200px] overflow-hidden rounded-xl bg-white p-1 [&>svg]:size-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {description && (
          <p className="text-sm leading-relaxed text-[color:var(--muted)]">{description}</p>
        )}
        {children}
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-full px-4 text-sm font-bold text-[color:var(--muted)] underline underline-offset-4"
        >
          닫기
        </button>
      </div>
    </dialog>
  );
}
