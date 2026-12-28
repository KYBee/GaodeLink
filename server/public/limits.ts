// 공개 API가 무료 한도 안에 머물게 하는 값. 이유는 docs/12_SHARE_AND_COUNTS.md 5장.

/** 숫자 보내기 본문. {kind, source, first} 세 값이면 100바이트도 안 된다. */
export const COUNT_BODY_MAX_BYTES = 1024;
/** 한 줄(한국 날짜·종류·온 곳)에 하루 동안 더할 수 있는 만큼. */
export const COUNTS_PER_ROW = 5000;
/** 숫자 쪽 쓰기를 하루(UTC)에 이만큼에서 멈춘다. D1 무료 쓰기 10만 줄 가운데 로그인·저장 몫을 남긴다. */
export const COUNT_WRITES_PER_DAY = 20000;
/** /api/stats 한 번에 볼 수 있는 날 수. */
export const STATS_MAX_DAYS = 92;
