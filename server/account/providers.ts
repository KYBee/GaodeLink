import type { AccountProvider } from "../../src/lib/account";
import type { AccountConfig, Deps, SecretName } from "./config";
import { unlinkKakao } from "./kakao";

/** 로그인 방법마다 다른 값. 구글은 여기에 한 줄을 더하면 된다. */
export interface Provider {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  issuers: string[];
  clientId: SecretName;
  clientSecret: SecretName;
  /** 다른 계정으로 로그인할 때 붙이는 prompt 값 */
  switchPrompt: string;
  /** 로그인을 시작하기 전에 들어 있어야 하는 값. 탈퇴할 수 없는 회원을 만들지 않는다. */
  required: SecretName[];
  /** 탈퇴할 때 제공사 쪽 연결을 끊는다. 끊었거나 이미 끊겨 있으면 true. */
  unlink(config: AccountConfig, deps: Deps, providerUserId: string): Promise<boolean>;
}

export const PROVIDERS: Record<AccountProvider, Provider> = {
  kakao: {
    authorizeUrl: "https://kauth.kakao.com/oauth/authorize",
    tokenUrl: "https://kauth.kakao.com/oauth/token",
    scope: "openid",
    issuers: ["https://kauth.kakao.com"],
    clientId: "KAKAO_REST_API_KEY",
    clientSecret: "KAKAO_CLIENT_SECRET",
    switchPrompt: "login",
    required: ["KAKAO_REST_API_KEY", "KAKAO_CLIENT_SECRET", "KAKAO_ADMIN_KEY", "KAKAO_APP_ID", "ACCOUNT_SECRET"],
    unlink: unlinkKakao,
  },
};
