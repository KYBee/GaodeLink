// 개인정보 처리방침에서 사람이 정해야 하는 값. 이름과 연락처는 저장소가 공개라 환경 변수로 받는다.
export interface PrivacySettings {
  operatorName: string;
  contact: string;
}

/**
 * 아직 정하지 않은 것. 하나라도 남아 있으면 처리방침에 "초안"이라고 보이고, 실제 사이트에서는 로그인을 켤 수 없다.
 * 정하면 여기서 지우고 src/app/privacy/page.tsx 의 [ ] 자리를 채운다.
 */
export const PRIVACY_OPEN_ITEMS: string[] = [
  "Cloudflare 연락처",
  "데이터베이스가 있는 나라",
  "시행 날짜",
  "법률 검토",
];

/** 로그인을 켠 채로 빠진 값이 있으면 배포를 멈춘다. 로그인이 꺼져 있으면 null 이고 처리방침 페이지도 없다. */
export function readPrivacySettings(
  env: Record<string, string | undefined>,
  openItems: string[] = PRIVACY_OPEN_ITEMS
): PrivacySettings | null {
  if (!env.NEXT_PUBLIC_ACCOUNT_PROVIDERS) return null;
  const operatorName = env.NEXT_PUBLIC_OPERATOR_NAME?.trim() ?? "";
  const contact = env.NEXT_PUBLIC_PRIVACY_CONTACT?.trim() ?? "";
  if (!operatorName || !contact) {
    throw new Error("로그인을 켜려면 NEXT_PUBLIC_OPERATOR_NAME 과 NEXT_PUBLIC_PRIVACY_CONTACT 를 넣어야 합니다.");
  }
  // 실제 사이트는 release 브랜치에서 배포된다.
  if (env.CF_PAGES_BRANCH === "release" && openItems.length > 0) {
    throw new Error(`처리방침이 아직 초안이라 로그인을 공개할 수 없습니다. 정할 것: ${openItems.join(", ")}`);
  }
  return { operatorName, contact };
}
