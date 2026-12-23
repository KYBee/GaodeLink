"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { PrivacyLink } from "@/components/LoginSheet";
import Sheet, {
  SHEET_BODY,
  SHEET_NOTE,
  SHEET_OUTLINE,
  SHEET_PRIMARY,
  SHEET_TEXT_BUTTON,
} from "@/components/Sheet";
import type { AccountState } from "@/components/useAccount";
import { ACCOUNT_LOGIN, callApi, PROVIDER_LABELS, type AccountRecord } from "@/lib/accountClient";
import { browserStore, forgetAccount, runSync } from "@/lib/accountSync";
import { takeLoginReturn } from "@/lib/loginReturn";
import { MY_LIST_MAX, writeList, writeListName } from "@/lib/mylist";
import { hasUnsavedChanges, type SyncChoice, type SyncResult } from "@/lib/mylistSync";

const CARD = "max-w-xl rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)]";
const PILL =
  "inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] px-4 text-sm font-bold disabled:opacity-60";
const PRIMARY = `${PILL} border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]`;
const OUTLINE = `${PILL} border-[color:var(--ring)]/30`;
const TEXT_BUTTON = "inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4";
const NOTE = "text-sm leading-relaxed text-[color:var(--muted)]";

const subscribeNothing = () => () => {};

/** 내 리스트 제목 아래의 계정 칸. 로그인 전에도 뒤에도 같은 자리에 한 줄로 있다. */
export default function AccountPanel({ account }: { account: AccountState }) {
  const { record, sync, connecting } = account;
  // 미리 만들어 둔 화면은 로그인했는지 모른다. 로그인한 사람에게 로그인하라는 말이 비치지 않게 자리만 잡아 둔다.
  const ready = useSyncExternalStore(subscribeNothing, () => true, () => false);
  if (sync?.status === "other_account") return <OtherAccountCard />;
  // 다 맞추기 전에는 저장됐다고 말하지 않는다.
  if (connecting) {
    return (
      <section aria-label="계정" className={CARD}>
        <AccountRow title="로그인하는 중이에요" text="담아 둔 리스트를 계정과 맞추고 있어요." />
      </section>
    );
  }
  if (record && sync?.status !== "signed_out") return <SignedIn key={record.owner} record={record} account={account} />;
  if (ACCOUNT_LOGIN.paused) return <p className={`${CARD} p-4 ${NOTE}`}>지금은 로그인을 쉬고 있어요.</p>;
  if (ACCOUNT_LOGIN.providers.length === 0) return null;
  return (
    <section aria-label="계정" className={`${CARD} ${ready ? "" : "invisible"}`}>
      <AccountRow
        title={record ? "로그인이 끝났어요" : "로그인하고 리스트 저장하기"}
        text={record ? "다시 로그인하면 이어서 저장돼요." : "폰을 바꾸거나 PC에서 열어도 그대로 보여요."}
        onClick={() => account.setAsk("save")}
      />
    </section>
  );
}

function AccountRow({ title, text, signedIn, onClick }: { title: string; text: string; signedIn?: boolean; onClick?: () => void }) {
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className="flex w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left">
      <span
        aria-hidden="true"
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
          signedIn ? "bg-[color:var(--ink)] text-[color:var(--card)]" : "bg-[color:var(--tag-bg)]"
        }`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-[color:var(--muted)]">{text}</span>
      </span>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[color:var(--muted)]">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );
}

function SignedIn({ record, account }: { record: AccountRecord; account: AccountState }) {
  const [open, setOpen] = useState(false);
  const { sync } = account;
  const text =
    sync === null || sync.status === "synced"
      ? "계정에 저장돼요. 다른 기기에서도 보여요."
      : sync.status === "later"
        ? "아직 계정과 맞추지 못했어요. 연결되면 다시 맞춰요."
        : "아직 계정에 저장하지 못했어요.";
  return (
    <section aria-label="계정" className={CARD}>
      <AccountRow
        title={`${PROVIDER_LABELS[record.provider]}로 로그인했어요`}
        text={text}
        signedIn
        onClick={() => setOpen(true)}
      />
      {sync?.status === "too_many" && <TooManyNote sync={sync} />}
      {open && <AccountSheet record={record} account={account} onClose={() => setOpen(false)} />}
    </section>
  );
}

type Step = "menu" | "logout" | "logout_unsaved" | "leave";

/** 로그아웃과 탈퇴. 자주 쓰지 않는 일이라 리스트 화면에 늘어놓지 않고 여기에 모은다. */
function AccountSheet({ record, account, onClose }: { record: AccountRecord; account: AccountState; onClose: () => void }) {
  const [step, setStep] = useState<Step>("menu");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const go = (next: Step) => {
    setError("");
    setStep(next);
  };

  const logout = async () => {
    setBusy(true);
    setError("");
    if (step !== "logout_unsaved") {
      await runSync();
      if (hasUnsavedChanges(browserStore)) {
        setBusy(false);
        setStep("logout_unsaved");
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

  const frame = (title: string, children: ReactNode) => (
    <Sheet label="내 계정" title={title} onClose={onClose} closeButton locked={busy}>
      {children}
      {error && (
        <p role="alert" className="text-sm font-bold leading-relaxed">
          {error}
        </p>
      )}
    </Sheet>
  );
  const confirm = (body: string, action: string, onConfirm: () => void) => (
    <>
      <p className={SHEET_BODY}>{body}</p>
      <div className="space-y-2.5">
        <button type="button" disabled={busy} onClick={onConfirm} className={SHEET_PRIMARY}>
          {action}
        </button>
        <button type="button" disabled={busy} onClick={() => go("menu")} className={SHEET_OUTLINE}>
          그만두기
        </button>
      </div>
    </>
  );

  if (step === "logout") {
    return frame(
      "로그아웃할까요?",
      confirm("이 기기에서는 리스트가 비워져요. 계정에 저장돼 있어서 다시 로그인하면 돌아와요.", "로그아웃하기", logout)
    );
  }
  if (step === "logout_unsaved") {
    return frame(
      "저장 안 된 변경이 있어요",
      confirm("지금 로그아웃하면 아직 계정에 저장하지 못한 변경은 사라져요.", "그래도 로그아웃", logout)
    );
  }
  if (step === "leave") {
    return frame(
      "정말 탈퇴할까요?",
      confirm(
        "계정에 저장된 리스트가 지워지고 되돌릴 수 없어요. 이 기기에 있는 리스트는 남아요.",
        "탈퇴하고 지우기",
        leave
      )
    );
  }
  return frame(
    "내 계정",
    <>
      <p className={SHEET_BODY}>{PROVIDER_LABELS[record.provider]}로 로그인했어요. 이름과 이메일은 저장하지 않았어요.</p>
      <button type="button" onClick={() => go("logout")} className={SHEET_OUTLINE}>
        로그아웃
      </button>
      <div className={`flex flex-wrap items-center gap-x-4 border-t border-[color:var(--ring)]/12 pt-3 ${SHEET_NOTE}`}>
        <span className="w-full py-1">문의용 번호: {record.owner.slice(0, 8)}</span>
        <span className="inline-flex min-h-11 items-center">
          <PrivacyLink />
        </span>
        <button type="button" onClick={() => go("leave")} className="inline-flex min-h-11 items-center underline underline-offset-4">
          탈퇴하기
        </button>
      </div>
    </>
  );
}

/** 카카오 로그인을 마친 처음 온 사람에게 만 14세 이상인지만 묻는다. */
export function SignUpSheet({ account }: { account: AccountState }) {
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
    if (result.error === "signup_expired" || result.error === "not_found") {
      account.closeSignUp();
      account.setAsk("expired");
      return;
    }
    setBusy(false);
    setError("지금은 가입이 안 돼요. 잠시 뒤 다시 눌러 주세요.");
  };

  const decline = async () => {
    setBusy(true);
    takeLoginReturn();
    await callApi("POST", "/api/auth/signup/cancel", {});
    account.closeSignUp();
    account.setNotice("가입하지 않았어요. 리스트는 이 기기에 그대로 있어요.");
  };

  return (
    <Sheet title="고덕링크에 처음 오셨네요" onClose={decline} stay locked={busy}>
      <p className={SHEET_BODY}>만 14세 이상인지만 확인하면 바로 시작할 수 있어요.</p>
      <label
        className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-4 text-base font-bold ${
          age14 ? "border-[color:var(--point-strong)]" : "border-[color:var(--ring)]/30"
        }`}
      >
        <input
          type="checkbox"
          checked={age14}
          disabled={busy}
          onChange={(event) => setAge14(event.target.checked)}
          className="size-5 shrink-0 accent-[color:var(--point-strong)]"
        />
        <span>
          만 14세 이상이에요 <span className="font-medium text-[color:var(--muted)]">(필수)</span>
        </span>
      </label>
      <div className="space-y-1.5">
        <button type="button" disabled={!age14 || busy} onClick={join} className={SHEET_PRIMARY}>
          {busy ? "잠시만요" : "시작하기"}
        </button>
        <button type="button" disabled={busy} onClick={decline} className={SHEET_TEXT_BUTTON}>
          다음에 할게요
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-bold">
          {error}
        </p>
      )}
      <p className={SHEET_NOTE}>
        카카오 회원번호와 리스트만 저장해요. 만 14세 미만은 가입할 수 없지만 담기와 지도 열기는 그대로 쓸 수 있어요.{" "}
        <PrivacyLink newTab />
      </p>
    </Sheet>
  );
}

function TooManyNote({ sync }: { sync: Extract<SyncResult, { status: "too_many" }> }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="space-y-2 border-t border-[color:var(--ring)]/12 px-4 pb-4 pt-3">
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
    <section aria-label="계정" className={`${CARD} space-y-3 p-5`}>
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
