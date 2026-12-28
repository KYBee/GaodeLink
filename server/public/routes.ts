// 공개 API 주소 목록. 새 주소는 여기에 한 줄 더한다. 쿠키를 읽는 처리는 여기에 넣지 않는다.
import type { PublicHandler } from "./http";
import { handleCount } from "./counts";

export const PUBLIC_ROUTES: Record<string, PublicHandler> = {
  "POST /api/public/count": handleCount,
};
