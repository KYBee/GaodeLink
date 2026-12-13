"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  REVIEW_KEY_STORAGE,
  isReviewHost,
  isReviewKey,
  questionAnchor,
  type ReviewComment,
} from "@/lib/review";

// 블로그 미리보기에서만 켜지는 의견 남기기. 운영 주소나 리뷰 키 없이 열면 아무것도 그리지 않는다.
// 글 본문(문단·제목·질문 박스·사진)마다 "의견" 버튼을 붙이고, 의견은 /api/review(Cloudflare D1)에 저장한다.

interface Spot {
  anchor: string;
  quote: string;
  mount: HTMLElement;
}

function readKey(): string | null {
  const fromUrl = new URLSearchParams(window.location.search).get("review");
  if (fromUrl) {
    window.localStorage.setItem(REVIEW_KEY_STORAGE, fromUrl);
    return fromUrl;
  }
  return window.localStorage.getItem(REVIEW_KEY_STORAGE);
}

function collectSpots(article: HTMLElement): Spot[] {
  const targets = Array.from(article.querySelectorAll<HTMLElement>(".blog-prose > *, figure"));
  return targets.map((target, index) => {
    const text = (target.tagName === "FIGURE" ? target.querySelector("figcaption")?.textContent || target.querySelector("img")?.getAttribute("src") : target.textContent) ?? "";
    const quote = text.replace(/\s+/g, " ").trim().slice(0, 120);
    const mount = document.createElement("div");
    mount.dataset.reviewMount = "";
    target.after(mount);
    return { anchor: questionAnchor(quote) ?? `b${index + 1}`, quote, mount };
  });
}

export default function BlogReview({ slug }: { slug: string }) {
  const [key, setKey] = useState<string | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isReviewHost(window.location.hostname)) return;
    const candidate = readKey();
    let cancelled = false;
    void isReviewKey(candidate).then((ok) => {
      if (cancelled || !ok) return;
      const article = document.querySelector<HTMLElement>("article");
      if (!article) return;
      setKey(candidate);
      setSpots(collectSpots(article));
    });
    return () => {
      cancelled = true;
      document.querySelectorAll("[data-review-mount]").forEach((node) => node.remove());
    };
  }, []);

  const call = useCallback(
    async (method: string, query: string, body?: unknown) => {
      const response = await fetch(`/api/review${query}`, {
        method,
        headers: { "content-type": "application/json", "x-review-key": key ?? "" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; comments?: ReviewComment[]; comment?: ReviewComment };
      if (!response.ok) throw new Error(data.error ?? `저장 실패 (${response.status})`);
      return data;
    },
    [key],
  );

  const fetchComments = useCallback(() => call("GET", `?slug=${encodeURIComponent(slug)}`), [call, slug]);
  const show = useCallback((data: { comments?: ReviewComment[] }) => {
    setComments(data.comments ?? []);
    setError("");
  }, []);
  const reload = async () => show(await fetchComments());

  useEffect(() => {
    if (!key) return;
    fetchComments().then(show, (err: Error) => setError(err.message));
  }, [key, fetchComments, show]);

  if (!key) return null;

  const add = async (anchor: string, quote: string, body: string) => {
    await call("POST", "", { slug, anchor, quote, body });
    await reload();
  };
  const remove = async (id: number) => {
    await call("DELETE", `?id=${id}`);
    await reload();
  };
  const toggle = async (comment: ReviewComment) => {
    await call("PATCH", "", { id: comment.id, status: comment.status === "done" ? "open" : "done" });
    await reload();
  };
  const props = { onAdd: add, onRemove: remove, onToggle: toggle };
  const openCount = comments.filter((comment) => comment.status === "open").length;

  return (
    <>
      {spots.map((spot) =>
        createPortal(
          <ReviewSpot {...props} anchor={spot.anchor} quote={spot.quote} comments={comments.filter((c) => c.anchor === spot.anchor)} />,
          spot.mount,
          spot.anchor + spot.quote,
        ),
      )}
      <section className="space-y-3 rounded-2xl border-2 border-dashed border-[#e0b800] bg-[#fff8d6] p-4 text-[#222]">
        <h2 className="text-lg font-black">글 전체 의견</h2>
        <p className="text-[13px] text-[#555]">
          미리보기에서만 보여요. 문단·사진 아래 &quot;의견&quot;을 누르면 그 자리에 남길 수 있어요. 남은 의견 {openCount}개
          {comments.length > openCount && ` · 반영 완료 ${comments.length - openCount}개`}
        </p>
        {error && <p className="text-[13px] font-bold text-[#b91c1c]">{error}</p>}
        <ReviewSpot {...props} anchor="post" quote="" comments={comments.filter((c) => c.anchor === "post")} defaultOpen />
      </section>
    </>
  );
}

function ReviewSpot({
  anchor,
  quote,
  comments,
  defaultOpen = false,
  onAdd,
  onRemove,
  onToggle,
}: {
  anchor: string;
  quote: string;
  comments: ReviewComment[];
  defaultOpen?: boolean;
  onAdd: (anchor: string, quote: string, body: string) => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  onToggle: (comment: ReviewComment) => Promise<void>;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isQuestion = anchor.startsWith("q");

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      await onAdd(anchor, quote, text);
      setText("");
      if (!defaultOpen) setOpen(false);
    });

  return (
    <div className="not-prose my-2 space-y-2 text-[14px] leading-normal text-[#222]">
      {comments.map((comment) => (
        <div
          key={comment.id}
          className={`rounded-xl border px-3 py-2 ${comment.status === "done" ? "border-[#cfd8cf] bg-[#eef3ee] text-[#667] line-through" : "border-[#e0b800] bg-[#fff3b0]"}`}
        >
          <p className="whitespace-pre-wrap">{comment.body}</p>
          <div className="mt-1 flex gap-3 text-[12px] text-[#666] no-underline">
            <span>#{comment.id}</span>
            <button type="button" disabled={busy} onClick={() => run(() => onToggle(comment))} className="underline">
              {comment.status === "done" ? "다시 열기" : "반영 완료"}
            </button>
            <button type="button" disabled={busy} onClick={() => run(() => onRemove(comment.id))} className="underline">
              지우기
            </button>
          </div>
        </div>
      ))}
      {open ? (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
            placeholder={isQuestion ? "답을 적어 줘 (번호만 적어도 돼)" : "여기에 대한 의견"}
            className="w-full rounded-xl border border-[#e0b800] bg-white p-3 text-[16px] text-[#222]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={submit}
              className="rounded-full bg-[#c2410c] px-4 py-2 text-[14px] font-bold text-white disabled:opacity-50"
            >
              {busy ? "저장 중…" : "저장"}
            </button>
            {!defaultOpen && (
              <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 py-2 text-[14px] text-[#666]">
                닫기
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="text-right">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-full border border-[#e0b800] bg-[#fff8d6] px-3 py-1 text-[13px] font-bold text-[#7a5b00]"
          >
            {isQuestion ? "✏️ 답하기" : "💬 의견"}
          </button>
        </div>
      )}
      {error && <p className="text-[13px] font-bold text-[#b91c1c]">{error}</p>}
    </div>
  );
}
