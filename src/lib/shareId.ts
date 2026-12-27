// 짧은 공유 주소(/s/…)의 모양. 화면과 서버가 함께 쓴다.
export const SHARE_ID_LENGTH = 10;

export function isShareId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-hjkmnp-tv-z]{10}$/.test(value);
}
