// 개인정보 처리방침에서 사람이 정해야 하는 값. 이름과 연락처는 저장소가 공개라 환경 변수로 받는다.
export interface PrivacySettings {
  operatorName: string;
  contact: string;
}

/**
 * 아직 정하지 않은 것. 하나라도 남아 있으면 처리방침에 "초안"이라고 보이고, 실제 사이트에서는 로그인을 켤 수 없다.
 * 정하면 여기서 지우고 src/app/privacy/page.tsx 의 [ ] 자리를 채운다.
 */
export const PRIVACY_OPEN_ITEMS: string[] = [];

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

export interface PolicyChange {
  day: string;
  text: string;
}

/**
 * 날짜를 정해 둔 바뀜. 처리방침 11장이 시행 7일 전에 알린다고 약속해서, 날짜를 넣어 배포하면 먼저 알리고 그날 켜진다.
 * 구글 애널리틱스는 측정 ID까지 있어야 적는다.
 */
export function readPolicyChanges(shareLinksFrom: string | null, gaFrom: string | null): PolicyChange[] {
  const changes: PolicyChange[] = [];
  if (shareLinksFrom) {
    changes.push({
      day: shareLinksFrom,
      text: "로그인하지 않고 만든 공유 링크도 짧은 주소로 저장합니다. 이때 리스트 이름과 담은 장소를 저장합니다.",
    });
  }
  if (gaFrom) {
    changes.push({ day: gaFrom, text: "방문 통계를 보려고 구글 애널리틱스를 쓰고, 이때 구글의 통계 쿠키를 만듭니다." });
  }
  return changes.sort((a, b) => a.day.localeCompare(b.day));
}
