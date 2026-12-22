import { describe, expect, it } from "vitest";
import type { AccountRecord, ApiResult, ListContent, Me, RemoteList } from "./accountClient";
import { MY_LIST_MAX } from "./mylist";
import { hasUnsavedChanges, syncList, type SyncApi, type SyncStore } from "./mylistSync";

/** 계정 하나를 여러 기기가 함께 쓰는 작은 서버 */
function createServer(list: Partial<RemoteList> = {}) {
  const server = {
    userId: "user-1" as string | null,
    list: { name: "", keys: [] as string[], version: 0, ...list },
    down: false,
    saves: 0,
    /** 저장 요청이 도착하기 직전에 한 번 끼어든다. */
    beforeSave: null as (() => void) | null,
  };
  const api: SyncApi = {
    me: async (): Promise<ApiResult<Me>> => {
      if (server.down) return { ok: false, error: "offline" };
      if (!server.userId) return { ok: true, data: { user: null } };
      return { ok: true, data: { user: { id: server.userId, provider: "kakao" }, list: { ...server.list } } };
    },
    save: async ({ name, keys, version }) => {
      const before = server.beforeSave;
      server.beforeSave = null;
      before?.();
      if (server.down) return { ok: false, error: "offline" };
      if (!server.userId) return { ok: false, error: "signed_out" };
      if (version !== server.list.version) return { ok: false, error: "conflict", list: { ...server.list } };
      server.saves += 1;
      server.list = { name, keys, version: version + 1 };
      return { ok: true, data: { version: version + 1 } };
    },
  };
  return Object.assign(server, { api });
}

function createDevice(keys: string[] = [], name = "") {
  const device = {
    list: { name, keys } as ListContent,
    record: null as AccountRecord | null,
    store: {} as SyncStore,
  };
  device.store = {
    readList: () => device.list,
    writeList: (list) => {
      device.list = list;
    },
    readRecord: () => device.record,
    writeRecord: (record) => {
      device.record = record;
    },
  };
  return device;
}

const many = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `x/${prefix}-${i}`);

describe("처음 로그인", () => {
  it("이 기기의 것을 계정에 더하고 몇 곳인지 알려 준다", async () => {
    const server = createServer({ name: "대련", keys: ["x/a"], version: 4 });
    const phone = createDevice(["x/b", "x/a"], "폰 이름");
    expect(await syncList(phone.store, server.api)).toEqual({ status: "synced", added: 1 });
    expect(server.list).toEqual({ name: "대련", keys: ["x/a", "x/b"], version: 5 });
    expect(phone.list).toEqual({ name: "대련", keys: ["x/a", "x/b"] });
    expect(phone.record).toEqual({ owner: "user-1", provider: "kakao", version: 5, base: phone.list });
  });

  it("더할 것이 없으면 저장 요청을 보내지 않는다", async () => {
    const server = createServer({ keys: ["x/a"], version: 1 });
    const phone = createDevice();
    expect(await syncList(phone.store, server.api)).toEqual({ status: "synced", added: 0 });
    expect(phone.list.keys).toEqual(["x/a"]);
    expect(server.saves).toBe(0);
  });
});

describe("이어서 맞추기", () => {
  it("다른 기기에서 뺀 것은 여기서도 빠진다", async () => {
    const server = createServer();
    const phone = createDevice(["x/a", "x/b"]);
    const pc = createDevice();
    await syncList(phone.store, server.api);
    await syncList(pc.store, server.api);
    pc.list = { name: "", keys: ["x/b"] };
    await syncList(pc.store, server.api);
    await syncList(phone.store, server.api);
    expect(phone.list.keys).toEqual(["x/b"]);
  });

  it("저장하는 사이 다른 기기가 먼저 저장했으면 합쳐서 다시 보낸다", async () => {
    const server = createServer();
    const phone = createDevice(["x/a"]);
    server.beforeSave = () => {
      server.list = { name: "먼저", keys: ["x/z"], version: 1 };
    };
    expect((await syncList(phone.store, server.api)).status).toBe("synced");
    expect(server.list).toEqual({ name: "먼저", keys: ["x/z", "x/a"], version: 2 });
  });

  it("세 번 부딪히면 다음으로 미루고 아무것도 잃지 않는다", async () => {
    const server = createServer();
    const phone = createDevice(["x/a"]);
    let clashes = 0;
    const clash = () => {
      clashes += 1;
      server.list = { ...server.list, version: server.list.version + 1 };
      server.beforeSave = clash;
    };
    server.beforeSave = clash;
    expect(await syncList(phone.store, server.api)).toEqual({ status: "later" });
    expect(clashes).toBe(3);
    expect(phone.list.keys).toEqual(["x/a"]);
    server.beforeSave = null;
    expect((await syncList(phone.store, server.api)).status).toBe("synced");
    expect(server.list.keys).toEqual(["x/a"]);
  });

  it("답을 기다리는 사이 담고 빼고 이름을 바꾼 것도 남는다", async () => {
    const server = createServer({ keys: ["x/z"], version: 1 });
    const phone = createDevice(["x/a", "x/b"], "처음");
    server.beforeSave = () => {
      phone.list = { name: "나중", keys: ["x/b", "x/c"] };
    };
    expect((await syncList(phone.store, server.api)).status).toBe("synced");
    expect(phone.list).toEqual({ name: "나중", keys: ["x/z", "x/b", "x/c"] });
    expect(server.list).toMatchObject(phone.list);
  });

  it("기다리는 사이 로그아웃했으면 비운 기기에 다시 쓰지 않는다", async () => {
    const server = createServer({ keys: ["x/z"], version: 1 });
    const phone = createDevice(["x/a"]);
    server.beforeSave = () => {
      phone.list = { name: "", keys: [] };
      phone.record = null;
    };
    expect(await syncList(phone.store, server.api)).toEqual({ status: "later" });
    expect(phone.list.keys).toEqual([]);
    expect(phone.record).toBeNull();
  });

  it("끊겼거나 로그인이 끝났으면 기기 리스트를 그대로 둔다", async () => {
    const server = createServer();
    const phone = createDevice(["x/a"]);
    await syncList(phone.store, server.api);
    phone.list = { name: "", keys: ["x/a", "x/b"] };
    const before = phone.record;
    server.down = true;
    expect(await syncList(phone.store, server.api)).toEqual({ status: "later" });
    server.down = false;
    server.userId = null;
    expect(await syncList(phone.store, server.api)).toEqual({ status: "signed_out" });
    expect(phone.list.keys).toEqual(["x/a", "x/b"]);
    expect(phone.record).toBe(before);
    expect(hasUnsavedChanges(phone.store)).toBe(true);

    server.userId = "user-1";
    await syncList(phone.store, server.api);
    expect(server.list.keys).toEqual(["x/a", "x/b"]);
    expect(hasUnsavedChanges(phone.store)).toBe(false);
  });
});

describe("100곳을 넘을 때", () => {
  it("아무것도 버리지 않고 멈췄다가, 줄이면 다시 맞춘다", async () => {
    const server = createServer({ keys: many("server", 60), version: 1 });
    const phone = createDevice(many("phone", 52));
    expect(await syncList(phone.store, server.api)).toEqual({ status: "too_many", count: 112 });
    expect(phone.list.keys).toHaveLength(52);
    expect(server.list.keys).toHaveLength(60);
    phone.list = { name: "", keys: many("phone", 40) };
    expect(await syncList(phone.store, server.api)).toEqual({ status: "synced", added: 40 });
    expect(server.list.keys).toHaveLength(MY_LIST_MAX);
  });

  it("계정 리스트만 쓰기를 고르면 이 기기 것을 버린다", async () => {
    const server = createServer({ name: "계정", keys: many("server", 60), version: 1 });
    const phone = createDevice(many("phone", 52));
    await syncList(phone.store, server.api);
    expect((await syncList(phone.store, server.api, "replace")).status).toBe("synced");
    expect(phone.list).toEqual({ name: "계정", keys: many("server", 60) });
    expect(server.saves).toBe(0);
  });

  it("답을 기다리는 사이 담아서 넘쳐도 잘라 내지 않는다", async () => {
    const server = createServer({ keys: many("server", 60), version: 1 });
    const phone = createDevice(many("phone", 40));
    server.beforeSave = () => {
      phone.list = { name: "", keys: [...many("phone", 40), "x/extra"] };
    };
    expect(await syncList(phone.store, server.api)).toEqual({ status: "too_many", count: 101 });
    expect(phone.list.keys).toContain("x/extra");
    expect(await syncList(phone.store, server.api)).toEqual({ status: "too_many", count: 101 });
  });
});

describe("다른 계정으로 로그인했을 때", () => {
  const setUp = async () => {
    const server = createServer();
    const phone = createDevice(["x/a"]);
    await syncList(phone.store, server.api);
    server.userId = "user-2";
    server.list = { name: "", keys: ["x/z"], version: 7 };
    return { server, phone };
  };

  it("저절로 섞지 않고 물어본다", async () => {
    const { server, phone } = await setUp();
    expect(await syncList(phone.store, server.api)).toEqual({ status: "other_account" });
    expect(phone.list.keys).toEqual(["x/a"]);
    expect(phone.record?.owner).toBe("user-1");
    expect(server.list.keys).toEqual(["x/z"]);
  });

  it("더하기와 계정 것만 보기", async () => {
    const first = await setUp();
    expect(await syncList(first.phone.store, first.server.api, "merge")).toEqual({ status: "synced", added: 1 });
    expect(first.server.list.keys).toEqual(["x/z", "x/a"]);

    const second = await setUp();
    await syncList(second.phone.store, second.server.api, "replace");
    expect(second.phone.list.keys).toEqual(["x/z"]);
    expect(second.phone.record?.owner).toBe("user-2");
    expect(second.server.list.keys).toEqual(["x/z"]);
  });

  it("이 기기 리스트가 비어 있으면 묻지 않는다", async () => {
    const { server, phone } = await setUp();
    phone.list = { name: "", keys: [] };
    expect(await syncList(phone.store, server.api)).toEqual({ status: "synced", added: 0 });
    expect(phone.list.keys).toEqual(["x/z"]);
  });
});

it("두 기기가 멋대로 담고 빼고 끊겨도 끝에는 같아지고, 새로 담은 곳을 잃지 않는다", async () => {
  // 같은 결과가 되풀이되도록 씨앗이 정해진 난수를 쓴다.
  let seed = 20261222;
  const random = (limit: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * limit);
  };
  for (let run = 0; run < 1500; run += 1) {
    const server = createServer({ keys: many("s", random(4)) });
    const devices = [createDevice(many("a", random(3))), createDevice(many("b", random(3)))];
    const added = new Set([...server.list.keys, ...devices.flatMap((device) => device.list.keys)]);
    const removed = new Set<string>();
    const edit = (device: (typeof devices)[number]) => {
      const key = `x/p-${random(8)}`;
      const has = device.list.keys.includes(key);
      (has ? removed : added).add(key);
      const keys = has ? device.list.keys.filter((item) => item !== key) : [...device.list.keys, key];
      device.list = { name: random(4) ? device.list.name : `이름 ${random(3)}`, keys };
    };
    for (let step = 0; step < 12; step += 1) {
      const device = devices[random(2)];
      if (random(2)) edit(device);
      server.down = random(4) === 0;
      if (random(3) === 0) server.beforeSave = () => edit(device);
      if (random(2)) await syncList(device.store, server.api);
    }
    server.down = false;
    server.beforeSave = null;
    for (const device of [...devices, ...devices]) await syncList(device.store, server.api);
    expect(devices[0].list).toEqual(devices[1].list);
    expect(server.list).toMatchObject(devices[0].list);
    for (const key of added) if (!removed.has(key)) expect(server.list.keys).toContain(key);
  }
});
