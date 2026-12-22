"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { AccountProvider } from "@/lib/account";
import {
  ACCOUNT_ENABLED,
  ACCOUNT_LOGIN,
  callApi,
  loginUrl,
  parseAccountRecord,
  PROVIDER_LABELS,
  readLoginResult,
  readRawAccount,
  subscribeAccount,
  writeAccount,
  type AccountRecord,
  type Me,
} from "@/lib/accountClient";
import { writeList, writeListName } from "@/lib/mylist";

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
  /** 이 기기에 기록은 있지만 로그인이 끝났다. */
  signedOut: boolean;
  signUp: boolean;
  notice: string;
  setNotice(notice: string): void;
  closeSignUp(): void;
  refresh(): Promise<void>;
}

/** 로그인한 적이 없는 사람의 브라우저는 서버를 부르지 않는다. */
export function useAccount(): AccountState {
  const raw = useSyncExternalStore(subscribeAccount, readRawAccount, readRawOnServer);
  const record = useMemo(() => parseAccountRecord(raw), [raw]);
  const [signedOut, setSignedOut] = useState(false);
  const [signUp, setSignUp] = useState(false);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const me = await callApi<Me>("GET", "/api/me");
    if (!me.ok) return;
    setSignedOut(!me.data.user);
    const saved = parseAccountRecord(readRawAccount());
    if (me.data.user && me.data.user.id !== saved?.owner) {
      writeAccount({ owner: me.data.user.id, provider: me.data.user.provider, version: 0, base: null });
    }
  }, []);

  useEffect(() => {
    if (!ACCOUNT_ENABLED) return;
    const result = readLoginResult(window.location.search);
    if (new URLSearchParams(window.location.search).has("login")) {
      window.history.replaceState(null, "", "/list");
    }
    // 주소에서 한 번 읽어 화면에 옮기는 것이라 다시 그려도 된다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotice(result.notice);
    setSignUp(result.signUp);
    if (result.signedIn || readRawAccount()) void refresh();
  }, [refresh]);

  const closeSignUp = useCallback(() => setSignUp(false), []);
  return { record, signedOut, signUp, notice, setNotice, closeSignUp, refresh };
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
      await account.refresh();
      account.closeSignUp();
      account.setNotice("가입했어요.");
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

/** 카카오 버튼. 정해진 색과 문구를 쓰고, 화면 밝기에 따라 바꾸지 않는다. */
export function LoginButton({ provider, onStart }: { provider: AccountProvider; onStart?: () => void }) {
  return (
    // 서버로 넘어가는 주소라 미리 읽어 두는 next/link 를 쓰지 않는다.
    <a
      href={loginUrl(provider)}
      onClick={onStart}
      className="inline-flex min-h-12 w-full max-w-xs items-center justify-center rounded-xl bg-[#FEE500] px-6 text-base font-bold text-black/85"
    >
      {PROVIDER_LABELS[provider]} 로그인
    </a>
  );
}

/** 내 리스트 아래의 계정 칸. */
export default function AccountPanel({ account }: { account: AccountState }) {
  const { record, signedOut, signUp } = account;
  if (signUp) return null;
  if (record && !signedOut) return <SignedInCard key={record.owner} record={record} account={account} />;
  if (ACCOUNT_LOGIN.paused) return <p className={`${CARD} ${NOTE}`}>지금은 로그인을 쉬고 있어요.</p>;
  if (ACCOUNT_LOGIN.providers.length === 0) return null;
  return (
    <section aria-label="계정" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">다른 기기에서도 보기</h2>
      <p className={NOTE}>
        {record
          ? "로그인이 끝났어요. 다시 로그인하면 이어서 저장돼요."
          : "로그인하면 이 리스트가 계정에 저장돼요. 담기와 지도 열기는 로그인 없이도 돼요."}
      </p>
      {ACCOUNT_LOGIN.providers.map((provider) => (
        <LoginButton key={provider} provider={provider} />
      ))}
      <p className={NOTE}>이름과 이메일은 저장하지 않아요.</p>
    </section>
  );
}

function SignedInCard({ record, account }: { record: AccountRecord; account: AccountState }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const logout = async () => {
    setBusy(true);
    setError("");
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
    writeAccount(null);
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
      if (result.ok) writeAccount(null);
      else await account.refresh();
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" disabled={busy} onClick={logout} className={OUTLINE}>
          로그아웃
        </button>
        <span className={NOTE}>이 기기에서는 리스트가 비워져요.</span>
      </div>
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
