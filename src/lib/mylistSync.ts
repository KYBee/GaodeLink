// 기기 리스트를 계정 리스트와 맞추는 순서. docs/11_ACCOUNT_DESIGN.md 6.4~6.6.
// 화면은 늘 기기의 리스트를 읽고 쓰고, 여기서는 뒤에서 맞추기만 한다. 실패하면 기기 리스트를 건드리지 않는다.
import type { AccountRecord, ApiResult, ListContent, Me } from "@/lib/accountClient";
import { MY_LIST_MAX } from "@/lib/mylist";
import { mergeKeys, mergeName } from "@/lib/mylistMerge";

export interface SyncStore {
  readList(): ListContent;
  writeList(list: ListContent): void;
  readRecord(): AccountRecord | null;
  writeRecord(record: AccountRecord): void;
}

export interface SyncApi {
  me(): Promise<ApiResult<Me>>;
  save(list: ListContent & { version: number }): Promise<ApiResult<{ version: number }>>;
}

export type SyncResult =
  /** 맞췄다. added 는 이 기기에서 처음 맞추며 계정에 더한 곳 수 */
  | { status: "synced"; added: number }
  | { status: "signed_out" }
  /** 합치면 100곳이 넘어 멈췄다. 양쪽 다 그대로다. */
  | { status: "too_many"; count: number }
  /** 이 기기에 다른 계정에서 쓰던 리스트가 있어 물어봐야 한다. */
  | { status: "other_account" }
  /** 지금은 못 맞췄다. 다음에 열거나 돌아올 때 다시 한다. */
  | { status: "later" };

/** merge: 물어봤더니 지금 계정에 더하라고 함, replace: 이 기기 리스트를 버리고 계정 것만 쓰라고 함 */
export type SyncChoice = "merge" | "replace";

const MAX_CONFLICTS = 3;
const MAX_ROUNDS = 10;

const sameList = (a: ListContent, b: ListContent) =>
  a.name === b.name && a.keys.length === b.keys.length && a.keys.every((key, i) => key === b.keys[i]);

/** 아직 서버에 올라가지 않은 변경이 있는지 */
export function hasUnsavedChanges(store: SyncStore): boolean {
  const base = store.readRecord()?.base;
  const list = store.readList();
  return base ? !sameList(base, list) : list.keys.length > 0 || list.name !== "";
}

export async function syncList(store: SyncStore, api: SyncApi, choice?: SyncChoice): Promise<SyncResult> {
  const me = await api.me();
  if (!me.ok) return { status: "later" };
  const { user, list } = me.data;
  if (!user || !list) return { status: "signed_out" };

  const known = store.readRecord();
  if (known?.owner !== user.id) {
    const local = store.readList();
    const hasLocal = local.keys.length > 0 || local.name !== "";
    if (known && hasLocal && !choice) return { status: "other_account" };
    // 맞추기 전에 적어 두어야, 중간에 멈춰도 다음에 이어서 한다.
    store.writeRecord({ owner: user.id, provider: user.provider, version: 0, base: null });
  }

  // 기다리는 사이 이 기기에서 로그아웃했거나 다른 계정이 되었으면 아무것도 쓰지 않는다.
  const stillMine = () => store.readRecord()?.owner === user.id;
  const remember = (saved: ListContent, version: number) =>
    store.writeRecord({ owner: user.id, provider: user.provider, version, base: { name: saved.name, keys: saved.keys } });

  if (choice === "replace") {
    store.writeList({ name: list.name, keys: list.keys });
    remember(list, list.version);
    return { status: "synced", added: 0 };
  }

  let remote = list;
  let conflicts = 0;
  let added = 0;
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const base = store.readRecord()?.base ?? null;
    const sent = store.readList();
    const merged = {
      name: mergeName(base ? base.name : null, sent.name, remote.name),
      keys: mergeKeys(base?.keys ?? [], sent.keys, remote.keys),
    };
    if (merged.keys.length > MY_LIST_MAX) return { status: "too_many", count: merged.keys.length };

    let version = remote.version;
    if (!sameList(merged, remote)) {
      const result = await api.save({ ...merged, version });
      if (!stillMine()) return { status: "later" };
      if (!result.ok) {
        if (result.error === "signed_out") return { status: "signed_out" };
        if (result.error !== "conflict" || !result.list || (conflicts += 1) >= MAX_CONFLICTS) return { status: "later" };
        remote = result.list;
        continue;
      }
      version = result.data.version;
    }
    if (!base) added = merged.keys.length - remote.keys.length;

    // 답을 기다리는 사이 이 기기에서 담거나 뺀 것을 살린다.
    const now = store.readList();
    const next = {
      name: mergeName(sent.name, now.name, merged.name),
      keys: mergeKeys(sent.keys, now.keys, merged.keys),
    };
    if (next.keys.length > MY_LIST_MAX) return { status: "too_many", count: next.keys.length };
    if (!sameList(next, now)) store.writeList(next);
    remember(merged, version);
    if (sameList(next, merged)) return { status: "synced", added };
    remote = { ...merged, version };
  }
  return { status: "later" };
}
