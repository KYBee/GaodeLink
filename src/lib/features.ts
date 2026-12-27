// 기능마다 켜는 날을 한곳에서 읽는다. 값은 한국 날짜(YYYY-MM-DD)이고, 비었거나 잘못되면 꺼져 있다.
// 로그인 스위치(NEXT_PUBLIC_ACCOUNT_PROVIDERS)와는 상관없다.
// 정적 빌드가 값을 코드에 박아 넣도록 process.env.NEXT_PUBLIC_* 를 한 글자도 바꾸지 않고 그대로 적는다.
// (객체에서 이름으로 꺼내면 빌드가 값을 넣지 못한다.) 서버는 같은 이름의 값을 env 에서 다시 확인한다.
import { isOpenFrom, parseOpenDate } from "./openDate";

const GA_ID = /^G-[A-Z0-9]+$/;

export const features = {
  /** 로그인 없는 공유와 PC '폰으로 보내기' */
  shareWithoutLogin: (now: number = Date.now()): boolean =>
    isOpenFrom(process.env.NEXT_PUBLIC_SHARE_NO_LOGIN_FROM, now),

  /** 자체 숫자 세기 */
  counting: (now: number = Date.now()): boolean => isOpenFrom(process.env.NEXT_PUBLIC_COUNT_FROM, now),

  /** 짧은 링크 새로 만들기. 이미 만든 링크는 이 값과 상관없이 늘 열린다. */
  shortLinks: (now: number = Date.now()): boolean => isOpenFrom(process.env.NEXT_PUBLIC_SHORT_LINKS_FROM, now),

  /** 구글 애널리틱스. 측정 ID가 G- 형식이고 켜는 날이 지났을 때만. 불러오는 것은 동의한 브라우저뿐이다. */
  ga: (now: number = Date.now()): { id: string } | null => {
    const id = (process.env.NEXT_PUBLIC_GA_ID ?? "").trim();
    return GA_ID.test(id) && isOpenFrom(process.env.NEXT_PUBLIC_GA_FROM, now) ? { id } : null;
  },

  /** 새 처리방침 시행일. 값이 없거나 날짜가 아니면 null */
  privacyV2From: (): string | null => parseOpenDate(process.env.NEXT_PUBLIC_PRIVACY_V2_FROM),

  /** 새 처리방침이 시행됐는지. 시행일 전이면 화면은 '바뀌는 내용' 예고를 보인다. */
  privacyV2Active: (now: number = Date.now()): boolean =>
    isOpenFrom(process.env.NEXT_PUBLIC_PRIVACY_V2_FROM, now),
};
