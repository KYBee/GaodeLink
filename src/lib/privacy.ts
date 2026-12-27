// 개인정보 처리방침에서 사람이 정해야 하는 값. 이름과 연락처는 저장소가 공개라 환경 변수로 받는다.
import { isOpenFrom, parseOpenDate } from "./openDate";

export interface PrivacySettings {
  operatorName: string;
  contact: string;
  /** 이름·연락처가 비었거나 정할 것이 남았으면 초안. 초안은 검색·사이트맵·첫 화면 링크에서 뺀다. */
  draft: boolean;
}

/**
 * 아직 정하지 않은 것. 하나라도 남아 있으면 처리방침에 "초안"이라고 보이고, 실제 사이트에서는 로그인을 켤 수 없다.
 * 정하면 여기서 지우고 src/components/PrivacyBody.tsx 의 [ ] 자리를 채운다.
 */
export const PRIVACY_OPEN_ITEMS: string[] = [];

/**
 * 처리방침 화면은 로그인 스위치와 상관없이 늘 있다.
 * 로그인을 켜거나 새 방침 시행일(NEXT_PUBLIC_PRIVACY_V2_FROM)을 넣었는데 이름·연락처가 비었으면 배포를 멈춘다.
 * 둘 다 아니면서 값이 비었으면 초안으로 보인다.
 */
export function readPrivacySettings(
  env: Record<string, string | undefined>,
  openItems: string[] = PRIVACY_OPEN_ITEMS
): PrivacySettings {
  const operatorName = env.NEXT_PUBLIC_OPERATOR_NAME?.trim() ?? "";
  const contact = env.NEXT_PUBLIC_PRIVACY_CONTACT?.trim() ?? "";
  const required = Boolean(env.NEXT_PUBLIC_ACCOUNT_PROVIDERS) || parseOpenDate(env.NEXT_PUBLIC_PRIVACY_V2_FROM) !== null;
  if (required && (!operatorName || !contact)) {
    throw new Error(
      "로그인을 켜거나 새 처리방침 시행일을 넣으려면 NEXT_PUBLIC_OPERATOR_NAME 과 NEXT_PUBLIC_PRIVACY_CONTACT 를 넣어야 합니다."
    );
  }
  // 실제 사이트는 release 브랜치에서 배포된다.
  if (required && env.CF_PAGES_BRANCH === "release" && openItems.length > 0) {
    throw new Error(`처리방침이 아직 초안이라 공개할 수 없습니다. 정할 것: ${openItems.join(", ")}`);
  }
  return { operatorName, contact, draft: !operatorName || !contact || openItems.length > 0 };
}

/** v1: 지금 방침만. notice: 지금 방침 + 맨 위 '바뀌는 내용' 예고. v2: 새 방침. */
export type PrivacyVersion = "v1" | "notice" | "v2";

/** 시행일(한국 날짜)이 없으면 v1, 그날 한국 0시 전이면 notice, 그 뒤면 v2 */
export function privacyVersion(v2From: string | null | undefined, now: number): PrivacyVersion {
  const day = parseOpenDate(v2From);
  if (day === null) return "v1";
  return isOpenFrom(day, now) ? "v2" : "notice";
}

/** "2027-01-05" → "2027년 1월 5일" */
export function koreanDateText(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${year}년 ${month}월 ${date}일`;
}
