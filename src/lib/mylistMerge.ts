// 기기 리스트와 계정 리스트를 합치는 규칙. 표는 docs/11_ACCOUNT_DESIGN.md 6.3.

/** base: 마지막으로 같았던 목록, local: 이 기기, remote: 서버 */
export function mergeKeys(base: string[], local: string[], remote: string[]): string[] {
  const inBase = new Set(base);
  const inLocal = new Set(local);
  const inRemote = new Set(remote);
  const kept = remote.filter((key) => !(inBase.has(key) && !inLocal.has(key)));
  const added = local.filter((key) => !inBase.has(key) && !inRemote.has(key));
  return [...kept, ...added];
}

/** base 가 null 이면 이 기기에서 처음 맞추는 것이다. 계정에 이미 있는 이름을 덮지 않는다. */
export function mergeName(base: string | null, local: string, remote: string): string {
  if (base === null) return remote || local;
  return local !== base ? local : remote;
}
