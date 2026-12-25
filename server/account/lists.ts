import { normalizeKeys, normalizeListName, parseStoredList } from "../../src/lib/mylist";
import type { Db } from "./db";
import { fail, json } from "./http";
import type { Session } from "./sessions";

export const LIST_BODY_MAX_BYTES = 20 * 1024;
export const WRITES_PER_DAY = 300;
/** 표의 CHECK 와 같은 값 */
const PLACE_KEYS_MAX_LENGTH = 20000;

export interface AccountList {
  name: string;
  keys: string[];
  version: number;
}

export async function readList(db: Db, userId: string): Promise<AccountList | null> {
  const row = await db
    .prepare("SELECT name, place_keys, version FROM lists WHERE user_id = ?")
    .bind(userId)
    .first<{ name: string; place_keys: string; version: number }>();
  return row && { name: row.name, keys: parseStoredList(row.place_keys), version: row.version };
}

export async function saveList(
  db: Db,
  { user, cookies }: Session,
  body: Record<string, unknown>,
  now: number
): Promise<Response> {
  const { name, keys, version } = body;
  if (typeof name !== "string" || !Array.isArray(keys) || !Number.isInteger(version)) return fail("bad_request");
  // 틀린 값을 조용히 버리면 기기와 서버가 어긋나므로, 다듬을 것이 없는 목록만 받는다.
  // 형식은 받은 그대로 본다. 합친 장소의 옛 키는 틀린 값이 아니라서, 받은 뒤 남긴 장소의 키로 바꿔 저장한다.
  if (normalizeKeys(keys, { resolveAliases: false }).length !== keys.length) return fail("bad_request");
  const clean = normalizeKeys(keys);
  const placeKeys = JSON.stringify(clean);
  if (placeKeys.length > PLACE_KEYS_MAX_LENGTH) return fail("too_large");

  const day = new Date(now).toISOString().slice(0, 10);
  const { meta } = await db
    .prepare(
      `UPDATE lists
       SET name = ?, place_keys = ?, version = version + 1, updated_at = ?,
           write_count = CASE WHEN write_day = ? THEN write_count + 1 ELSE 1 END,
           write_day = ?
       WHERE user_id = ? AND version = ? AND NOT (write_day = ? AND write_count >= ?)`
    )
    .bind(normalizeListName(name), placeKeys, now, day, day, user.id, version, day, WRITES_PER_DAY)
    .run();
  if (meta.changes > 0) return json({ version: (version as number) + 1 }, cookies);

  const list = await readList(db, user.id);
  if (!list) return fail("signed_out");
  return list.version === version
    ? fail("too_many_writes", {}, cookies)
    : fail("conflict", { list }, cookies);
}
