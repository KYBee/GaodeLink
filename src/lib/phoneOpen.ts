// PC에서 "폰으로 열기" QR 옆에 붙이는 안내 문구.

export const PHONE_OPEN_TITLE = "폰으로 열기";
export const PHONE_OPEN_LEAD = "폰 카메라로 찍으면 고덕지도에서";
export const PC_WEB_BUTTON_LABEL = "이 PC에서 웹으로 열기";
export const PC_WEB_NOTE = "PC 웹은 로그인 창이 뜰 수 있어서 폰을 권해요";

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;

/** 마지막 한글 글자의 받침으로 이/가를 고른다. 한글이 없으면 "이(가)". */
export function withSubjectParticle(word: string): string {
  const text = word.trim();
  for (let i = text.length - 1; i >= 0; i -= 1) {
    const code = text.charCodeAt(i);
    if (code >= HANGUL_START && code <= HANGUL_END) {
      return `${text}${(code - HANGUL_START) % 28 === 0 ? "가" : "이"}`;
    }
  }
  return `${text}이(가)`;
}

/** QR 안내 둘째 줄. 체인점은 지점 목록이 열린다. */
export function phoneOpenTarget(name: string, isChain: boolean): string {
  return isChain
    ? `${name.trim()} 지점 목록이 열려요.`
    : `${withSubjectParticle(name)} 열려요.`;
}

export function phoneOpenCaption(name: string, isChain: boolean): string {
  return `${PHONE_OPEN_LEAD} ${phoneOpenTarget(name, isChain)}`;
}
