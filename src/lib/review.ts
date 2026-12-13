// 블로그 미리보기 리뷰 의견. 미리보기 배포(브랜치 주소)에서만 켜지고, 운영 주소에서는 아무것도 하지 않는다.
// 이 파일은 브라우저 화면과 Cloudflare Pages Function(functions/api/review.ts)이 같이 쓴다.

export const REVIEW_KEY_STORAGE = "gaodelink-review-key";

/** 리뷰 키의 SHA-256. 키 자체는 저장소에 두지 않는다. 키를 바꾸려면 이 값만 바꾼다. */
export const REVIEW_KEY_SHA256 = "f357e7dc7b57d4c28c3630cc700f0504f910174d58557fe498843ff8b01a81c2";

export const REVIEW_STATUSES = ["open", "done"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface ReviewComment {
  id: number;
  slug: string;
  anchor: string; // "b12" = 글의 12번째 덩어리, "q5" = 질문 박스 Q5, "post" = 글 전체
  quote: string; // 의견을 단 문단/사진 캡션 앞부분. 글이 바뀌어도 어디였는지 찾을 수 있게 남긴다.
  body: string;
  status: ReviewStatus;
  created_at: string;
}

export interface ReviewInput {
  slug: string;
  anchor: string;
  quote: string;
  body: string;
}

/** 운영 주소(gaodelink.pages.dev, 커스텀 도메인)에서는 꺼지고, 브랜치 미리보기와 로컬에서만 켜진다. */
export function isReviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") return true;
  return host.endsWith(".gaodelink.pages.dev");
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function isReviewKey(key: string | null | undefined): Promise<boolean> {
  if (!key || key.length > 200) return false;
  return (await sha256Hex(key)) === REVIEW_KEY_SHA256;
}

const SLUG_RE = /^[a-z0-9-]{1,100}$/;
const ANCHOR_RE = /^(post|b\d{1,4}|q\d{1,3})$/;

export function parseReviewInput(value: unknown): ReviewInput | string {
  if (!value || typeof value !== "object") return "본문이 비었어요";
  const input = value as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug : "";
  const anchor = typeof input.anchor === "string" ? input.anchor : "";
  const quote = typeof input.quote === "string" ? input.quote.trim().slice(0, 160) : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!SLUG_RE.test(slug)) return "글 주소가 이상해요";
  if (!ANCHOR_RE.test(anchor)) return "의견 위치가 이상해요";
  if (!body) return "의견이 비었어요";
  if (body.length > 4000) return "의견이 너무 길어요 (4000자까지)";
  return { slug, anchor, quote, body };
}

export function isReviewStatus(value: unknown): value is ReviewStatus {
  return typeof value === "string" && (REVIEW_STATUSES as readonly string[]).includes(value);
}

/** 질문 박스(<b>Q5.</b> …)면 "q5", 아니면 null. */
export function questionAnchor(text: string): string | null {
  const match = /^\s*Q(\d{1,3})\./.exec(text);
  return match ? `q${match[1]}` : null;
}
