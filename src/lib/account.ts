// 로그인 설정을 읽는 규칙. 화면과 서버(server/account)가 같은 규칙을 쓰도록 여기 한 곳에 둔다.

/** 지금 코드가 아는 로그인 방법. 구글을 더할 때 여기와 server/account/providers.ts 에 한 줄씩 더한다. */
export const ACCOUNT_PROVIDERS = ["kakao"] as const;
export type AccountProvider = (typeof ACCOUNT_PROVIDERS)[number];

export interface AccountSwitch {
  /** 지금 새로 로그인할 수 있는 방법. 비어 있으면 로그인이 꺼져 있다. */
  providers: AccountProvider[];
  /** 공개한 뒤 잠깐 멈춘 상태. 이미 로그인한 사람의 저장·로그아웃·탈퇴는 그대로 된다. */
  paused: boolean;
}

export function isAccountProvider(value: string): value is AccountProvider {
  return (ACCOUNT_PROVIDERS as readonly string[]).includes(value);
}

/** NEXT_PUBLIC_ACCOUNT_PROVIDERS 값을 읽는다. 모르는 값은 버린다. */
export function parseAccountProviders(value: string | undefined): AccountSwitch {
  const words = (value ?? "").split(",").map((word) => word.trim());
  if (words.includes("paused")) return { providers: [], paused: true };
  return { providers: ACCOUNT_PROVIDERS.filter((name) => words.includes(name)), paused: false };
}

export type GatedAction = "share" | "save";

/**
 * 이 일을 하기 전에 로그인을 받아야 하는지. 공유 링크 만들기는 로그인 없는 공유를 켜기 전까지 받고,
 * 담기는 설정을 켰을 때만 받는다. 로그인할 방법이 없으면(공개 전, 멈춤) 아무것도 막지 않는다.
 */
export function needsLogin(
  action: GatedAction,
  state: { providers: readonly string[]; saveRequiresLogin: boolean; hasAccount: boolean; shareWithoutLogin: boolean }
): boolean {
  if (state.providers.length === 0 || state.hasAccount) return false;
  return action === "share" ? !state.shareWithoutLogin : state.saveRequiresLogin;
}
