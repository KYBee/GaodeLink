"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import LoginButton from "@/components/LoginButton";
import {
  ACCOUNT_ENABLED,
  ACCOUNT_LOGIN,
  callApi,
  parseAccountRecord,
  PROVIDER_LABELS,
  readLoginResult,
  readRawAccount,
  SAVE_REQUIRES_LOGIN,
  subscribeAccount,
  type AccountRecord,
} from "@/lib/accountClient";
import {
  browserStore,
  forgetAccount,
  readSyncResult,
  readSyncResultOnServer,
  runSync,
  subscribeSync,
} from "@/lib/accountSync";
import { takeLoginReturn, type LoginReturn } from "@/lib/loginReturn";
import { addKeys, MY_LIST_MAX, writeList, writeListName } from "@/lib/mylist";
import { hasUnsavedChanges, type SyncChoice, type SyncResult } from "@/lib/mylistSync";

const CARD = "rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-5";
const PILL =
  "inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] px-4 text-sm font-bold disabled:opacity-60";
const PRIMARY = `${PILL} border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]`;
const OUTLINE = `${PILL} border-[color:var(--ring)]/30`;
const TEXT_BUTTON = "inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4";
const NOTE = "text-sm leading-relaxed text-[color:var(--muted)]";

const readRawOnServer = () => "";

export interface AccountState {
  record: AccountRecord | null;
  /** 마지막으로 맞춘 결과. 아직 맞춰 보지 않았으면 null */
  sync: SyncResult | null;
  /** 이 기기의 리스트가 계정에 저장되고 있다. */
  saving: boolean;
  signUp: boolean;
  notice: string;
  setNotice(notice: string): void;
  closeSignUp(): void;
  /** 방금 로그인했다. 계정과 맞추고 결과를 안내한다. */
  connect(greeting: string): Promise<void>;
  /** 로그인하러 가기 전에 하던 일. 이어서 할 수 있게 화면에 띄운다. */
  pending: LoginReturn | null;
  closePending(): void;
}

/** 로그인한 적이 없는 사람의 브라우저는 서버를 부르지 않는다. */
export function useAccount(): AccountState {
  const raw = useSyncExternalStore(subscribeAccount, readRawAccount, readRawOnServer);
  const record = useMemo(() => parseAccountRecord(raw), [raw]);
  const sync = useSyncExternalStore(subscribeSync, readSyncResult, readSyncResultOnServer);
  const [signUp, setSignUp] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<LoginReturn | null>(null);

  const connect = useCallback(async (greeting: string) => {
    // 맞추기 전에 연결이 끊기면 새로고침으로 이어 갈 수 있게, 끝날 때까지 주소에 남겨 둔다.
    window.history.replaceState(null, "", "/list?login=ok");
    const result = await runSync();
    if (result.status !== "later") window.history.replaceState(null, "", "/list");
    setNotice(connectNotice(greeting, result));
    if (result.status === "signed_out") return;
    // 맞추지 못했어도 하던 일은 이어서 할 수 있다. 공유 주소는 기기에 있는 값으로 만든다.
    const before = takeLoginReturn();
    if (before?.then === "save") {
      const { name, keys } = browserStore.readList();
      browserStore.writeList({ name, keys: addKeys(keys, before.keys) });
    }
    setPending(before);
  }, []);

  useEffect(() => {
    if (!ACCOUNT_ENABLED) return;
    const result = readLoginResult(window.location.search);
    if (result.signedIn) {
      void connect(result.notice);
      return;
    }
    if (new URLSearchParams(window.location.search).has("login")) {
      window.history.replaceState(null, "", "/list");
    }
    if (result.cancelled) takeLoginReturn();
    // 주소에서 한 번 읽어 화면에 옮기는 것이라 다시 그려도 된다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotice(result.notice);
    setSignUp(result.signUp);
  }, [connect]);

  const closeSignUp = useCallback(() => setSignUp(false), []);
  const closePending = useCallback(() => setPending(null), []);
  const saving = Boolean(record) && (sync === null || sync.status === "synced");
  return { record, sync, saving, signUp, notice, setNotice, closeSignUp, connect, pending, closePending };
}

function connectNotice(greeting: string, result: SyncResult): string {
  if (result.status === "synced" && result.added > 0) {
    return `${greeting} 이 기기에 있던 ${result.added}곳을 계정에 더했어요.`;
  }
  if (result.status === "later") {
    return `${greeting} 연결이 불안정해서 리스트는 아직 못 맞췄어요. 새로고침하면 다시 맞춰요.`;
  }
  // 로그인 쿠키가 저장되지 않는 브라우저
  if (result.status === "signed_out") return "로그인이 유지되지 않았어요. 크롬이나 사파리에서 열어 다시 눌러 주세요.";
  return greeting;
}

/** 로그인하고 돌아왔을 때의 안내와 가입 확인. 화면 맨 위에 둔다. */
export function AccountNotice({ account }: { account: AccountState }) {
  if (account.signUp) return <SignUpCard account={account} />;
  if (!account.notice) return null;
  return (
    <p role="status" className={`${CARD} text-[15px] font-bold leading-relaxed`}>
      {account.notice}
    </p>
  );
}

function SignUpCard({ account }: { account: AccountState }) {
  const [age14, setAge14] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const join = async () => {
    setBusy(true);
    setError("");
    const result = await callApi("POST", "/api/auth/signup", { age14 });
    if (result.ok) {
      account.closeSignUp();
      await account.connect("가입했어요.");
      return;
    }
    setBusy(false);
    setError(
      result.error === "signup_expired" || result.error === "not_found"
        ? "확인할 시간이 지났어요. 카카오 로그인을 다시 눌러 주세요."
        : "지금은 가입이 안 돼요. 잠시 뒤 다시 눌러 주세요."
    );
  };

  const decline = async () => {
    setBusy(true);
    takeLoginReturn();
    await callApi("POST", "/api/auth/signup/cancel", {});
    account.closeSignUp();
    account.setNotice("가입하지 않았어요. 리스트는 이 기기에 그대로 있어요.");
  };

  return (
    <section aria-label="가입 확인" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">처음 오셨네요. 리스트를 계정에 저장할까요?</h2>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base font-bold">
        <input
          type="checkbox"
          checked={age14}
          onChange={(event) => setAge14(event.target.checked)}
          className="size-5 accent-[color:var(--point-strong)]"
        />
        만 14세 이상이에요
      </label>
      <p className={NOTE}>만 14세 미만은 가입할 수 없어요. 담기와 지도 열기는 로그인 없이 쓸 수 있어요.</p>
      <p className={NOTE}>
        카카오 회원번호와 리스트만 저장해요. <PrivacyLink />
      </p>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" disabled={!age14 || busy} onClick={join} className={PRIMARY}>
          가입하고 저장하기
        </button>
        <button type="button" disabled={busy} onClick={decline} className={OUTLINE}>
          안 할래요
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-bold">
          {error}
        </p>
      )}
    </section>
  );
}

function PrivacyLink() {
  return (
    <Link href="/privacy" className="font-bold underline underline-offset-4">
      개인정보 처리방침
    </Link>
  );
}

/** 내 리스트 아래의 계정 칸. */
export default function AccountPanel({ account }: { account: AccountState }) {
  const { record, sync, signUp } = account;
  if (signUp) return null;
  if (sync?.status === "other_account") return <OtherAccountCard />;
  if (record && sync?.status !== "signed_out") return <SignedInCard key={record.owner} record={record} account={account} />;
  if (ACCOUNT_LOGIN.paused) return <p className={`${CARD} ${NOTE}`}>지금은 로그인을 쉬고 있어요.</p>;
  if (ACCOUNT_LOGIN.providers.length === 0) return null;
  return (
    <section aria-label="계정" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">다른 기기에서도 보기</h2>
      <p className={NOTE}>
        {record
          ? "로그인이 끝났어요. 다시 로그인하면 이어서 저장돼요."
          : SAVE_REQUIRES_LOGIN
            ? "담아 둔 곳은 그대로 있어요. 로그인하면 계정으로 옮겨져요. 새로 담거나 링크로 공유할 때는 로그인이 필요해요."
            : "로그인하면 이 리스트가 계정에 저장돼요. 담기와 지도 열기는 로그인 없이도 돼요. 링크로 공유할 때는 로그인이 필요해요."}
      </p>
      {ACCOUNT_LOGIN.providers.map((provider) => (
        // 여기서 누르면 하던 일이 없다. 예전에 적어 둔 것이 튀어나오지 않게 지운다.
        <LoginButton key={provider} provider={provider} onStart={takeLoginReturn} />
      ))}
      <p className={NOTE}>
        이름과 이메일은 저장하지 않아요. <PrivacyLink />
      </p>
    </section>
  );
}

function SignedInCard({ record, account }: { record: AccountRecord; account: AccountState }) {
  const [asking, setAsking] = useState(false);
  const [askingLogout, setAskingLogout] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const logout = async (sure: boolean) => {
    setBusy(true);
    setError("");
    if (!sure) {
      await runSync();
      if (hasUnsavedChanges(browserStore)) {
        setBusy(false);
        setAskingLogout(true);
        return;
      }
    }
    const result = await callApi("POST", "/api/auth/logout", {});
    if (!result.ok) {
      setBusy(false);
      setError("지금은 로그아웃하지 못했어요. 연결을 확인하고 다시 눌러 주세요.");
      return;
    }
    // 여럿이 쓰는 컴퓨터에 리스트가 남지 않게 비운다. 다시 로그인하면 돌아온다.
    writeList([]);
    writeListName("");
    account.setNotice("로그아웃했어요.");
    forgetAccount();
  };

  const leave = async () => {
    setBusy(true);
    setError("");
    const result = await callApi("POST", "/api/account/delete", { confirm: "delete" });
    // 다른 기기에서 이미 탈퇴했으면 signed_out 이 온다.
    if (result.ok || result.error === "signed_out") {
      account.setNotice(
        result.ok ? "탈퇴했어요. 이 기기에 있는 리스트는 그대로 남아 있어요." : "로그인이 끝나 있었어요. 탈퇴하려면 다시 로그인해 주세요."
      );
      if (result.ok) forgetAccount();
      else await runSync();
      return;
    }
    setBusy(false);
    setError(
      result.error === "provider_failed"
        ? `${PROVIDER_LABELS[record.provider]}가 답하지 않아 아직 탈퇴되지 않았어요. 잠시 뒤 다시 눌러 주세요.`
        : "지금은 탈퇴하지 못했어요. 연결을 확인하고 다시 눌러 주세요."
    );
  };

  return (
    <section aria-label="계정" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">{PROVIDER_LABELS[record.provider]}로 로그인했어요</h2>
      <SyncNote sync={account.sync} />
      {askingLogout ? (
        <div role="group" aria-label="로그아웃 확인" className="space-y-3">
          <p className="text-[15px] font-bold leading-relaxed">
            아직 저장 안 된 변경이 있어요. 그래도 로그아웃할까요? 이 기기에서는 리스트가 비워져요.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={() => logout(true)} className={PRIMARY}>
              그래도 로그아웃
            </button>
            <button type="button" disabled={busy} onClick={() => setAskingLogout(false)} className={OUTLINE}>
              그만두기
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" disabled={busy} onClick={() => logout(false)} className={OUTLINE}>
            로그아웃
          </button>
          <span className={NOTE}>이 기기에서는 리스트가 비워져요.</span>
        </div>
      )}
      {asking ? (
        <div role="group" aria-label="탈퇴 확인" className="space-y-3 border-t border-[color:var(--ring)]/12 pt-3">
          <p className="text-[15px] font-bold leading-relaxed">
            계정에 저장된 리스트가 지워지고 되돌릴 수 없어요. 이 기기에 있는 리스트는 남아요.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={leave} className={PRIMARY}>
              탈퇴하고 지우기
            </button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className={OUTLINE}>
              그만두기
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => setAsking(true)} className={TEXT_BUTTON}>
          탈퇴하기
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold">
          {error}
        </p>
      )}
      <p className={NOTE}>문의용 번호: {record.owner.slice(0, 8)}</p>
    </section>
  );
}

/** 계정에 저장하지 못하고 있을 때만 보인다. */
function SyncNote({ sync }: { sync: SyncResult | null }) {
  const [asking, setAsking] = useState(false);
  if (sync?.status === "later") {
    return <p className={NOTE}>아직 계정과 맞추지 못했어요. 리스트는 이 기기에 그대로 있고, 연결되면 다시 맞춰요.</p>;
  }
  if (sync?.status !== "too_many") return null;
  return (
    <div className="space-y-2">
      <p role="alert" className="text-[15px] font-bold leading-relaxed">
        합치면 {sync.count}곳이에요. {MY_LIST_MAX}곳까지 저장할 수 있어서 아직 계정에 못 올렸어요. 이 기기에서 몇 곳을 빼면
        다시 맞춰요.
      </p>
      {asking ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="w-full text-sm font-bold">이 기기에만 있던 곳은 사라져요.</span>
          <button type="button" onClick={() => void runSync("replace")} className={PRIMARY}>
            계정 리스트만 쓰기
          </button>
          <button type="button" onClick={() => setAsking(false)} className={OUTLINE}>
            그만두기
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={TEXT_BUTTON}>
          계정 리스트만 쓰기
        </button>
      )}
    </div>
  );
}

/** 이 기기의 리스트가 다른 계정 것일 때. 저절로 섞지 않고 물어본다. */
function OtherAccountCard() {
  const [busy, setBusy] = useState(false);
  const choose = async (choice: SyncChoice) => {
    setBusy(true);
    await runSync(choice);
    setBusy(false);
  };
  return (
    <section aria-label="계정" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">이 기기에 다른 계정에서 쓰던 리스트가 있어요</h2>
      <p className={NOTE}>
        지금 계정에 더할 수도 있고, 지금 계정의 리스트만 볼 수도 있어요. 계정 리스트만 보면 이 기기에 있던 리스트는 사라져요.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" disabled={busy} onClick={() => choose("merge")} className={PRIMARY}>
          지금 계정에 더하기
        </button>
        <button type="button" disabled={busy} onClick={() => choose("replace")} className={OUTLINE}>
          계정 리스트만 보기
        </button>
      </div>
    </section>
  );
}
