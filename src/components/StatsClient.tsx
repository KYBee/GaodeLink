"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import LoginButton from "@/components/LoginButton";
import { ACCOUNT_LOGIN } from "@/lib/accountClient";
import { readCountSkip, writeCountSkip } from "@/lib/countClient";
import { COUNT_KINDS, type CountKind } from "@/lib/counts";
import { koreaDay } from "@/lib/openDate";
import {
  SOURCE_LABELS,
  longDay,
  parseStatsAnswer,
  problemOf,
  shortDay,
  statsStart,
  statsWindows,
  summarizeStats,
  type StatsAnswer,
  type StatsProblem,
  type StatsView,
  type Tally,
} from "@/lib/statsView";

const CARD = "rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 md:p-5";
const NOTE = "text-sm leading-relaxed text-[color:var(--muted)]";
const HEAD = "py-2 text-right font-medium";
const NUMBER = "py-2.5 text-right tabular-nums";

const KIND_TITLES: Record<CountKind, string> = { visit: "방문", share: "공유", open: "받은 링크 열기" };
const SHORT_TITLES: Record<CountKind, string> = { visit: "방문", share: "공유", open: "열기" };
const PERIODS = [
  ["today", "오늘"],
  ["month", "이번 달"],
  ["all", "전체"],
] as const;

const number = (value: number) => value.toLocaleString("ko-KR");

type Load = { state: "loading" } | { state: "problem"; problem: StatsProblem } | { state: "ready"; view: StatsView };

/** 서버에 92일씩 나눠 묻고 합친다. 한 번이라도 못 받으면 그 까닭을 돌려준다. */
async function loadStats(): Promise<Load> {
  const today = koreaDay();
  const start = statsStart(process.env.NEXT_PUBLIC_COUNT_FROM, today);
  const answers: StatsAnswer[] = [];
  for (const { from, to } of statsWindows(start, today)) {
    let response: Response;
    try {
      // 로그인 쿠키를 실어야 서버가 운영자인지 안다.
      response = await fetch(`/api/stats?from=${from}&to=${to}`, { credentials: "same-origin", cache: "no-store" });
    } catch {
      return { state: "problem", problem: "failed" };
    }
    if (!response.ok) return { state: "problem", problem: problemOf(response.status) };
    const answer = parseStatsAnswer(await response.json().catch(() => null));
    if (!answer) return { state: "problem", problem: "failed" };
    answers.push(answer);
  }
  return { state: "ready", view: summarizeStats(answers, today, start) };
}

/** 운영자가 보는 숫자. 운영자의 카카오 계정으로 로그인했을 때만 서버가 숫자를 준다. */
export default function StatsClient() {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let alive = true;
    void loadStats().then((result) => {
      if (alive) setLoad(result);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div data-stats className="space-y-6">
      <h1 className="text-[28px] font-black tracking-tight md:text-[40px]">고덕링크 숫자</h1>
      {load.state === "loading" && (
        <p role="status" className={NOTE}>
          숫자를 불러오는 중이에요
        </p>
      )}
      {load.state === "problem" && <Problem problem={load.problem} />}
      {load.state === "ready" && <Numbers view={load.view} />}
    </div>
  );
}

function Problem({ problem }: { problem: StatsProblem }) {
  if (problem === "signed_out") {
    const providers = ACCOUNT_LOGIN.providers;
    return (
      <div role="alert" className={`${CARD} space-y-3`}>
        <p className="font-bold">운영자 카카오 계정으로 로그인해야 볼 수 있어요</p>
        {providers.length > 0 ? (
          <>
            {providers.map((provider) => (
              <LoginButton key={provider} provider={provider} />
            ))}
            <p className={NOTE}>로그인하면 내 리스트 화면으로 가요. 그다음 이 주소를 다시 열어 주세요.</p>
          </>
        ) : (
          <p className={NOTE}>지금은 사이트의 로그인이 꺼져 있어서 볼 수 없어요.</p>
        )}
      </div>
    );
  }
  return (
    <p role="alert" className={`${CARD} font-bold`}>
      {problem === "not_owner" ? "이 계정은 볼 수 없어요" : "숫자를 불러오지 못했어요"}
    </p>
  );
}

function Cell({ tally }: { tally: Tally }) {
  return (
    <>
      <span className="mt-1 block text-2xl font-black tabular-nums md:text-[28px]">
        {number(tally.count)}
        <span className="text-sm font-bold">회</span>
      </span>
      <span className="block text-[13px] text-[color:var(--muted)] tabular-nums">{number(tally.browsers)} 브라우저</span>
    </>
  );
}

function Numbers({ view }: { view: StatsView }) {
  return (
    <>
      {view.stoppedDays.length > 0 && (
        <p role="note" className={`${CARD} text-[15px] font-bold`}>
          이날은 무료 한도를 지키려고 일부를 세지 않았어요: {view.stoppedDays.map((day) => longDay(day, view.today)).join(", ")}
        </p>
      )}

      <div className="space-y-3">
        {COUNT_KINDS.map((kind) => (
          <section key={kind} aria-label={KIND_TITLES[kind]} className={CARD}>
            <h2 className="text-lg font-black">{KIND_TITLES[kind]}</h2>
            <dl className="mt-3 grid grid-cols-3 gap-3">
              {PERIODS.map(([period, label]) => (
                <div key={period} className="min-w-0">
                  <dt className="text-[13px] text-[color:var(--muted)]">{label}</dt>
                  <dd>
                    <Cell tally={view.totals[kind][period]} />
                  </dd>
                </div>
              ))}
            </dl>
            {kind === "share" && (
              <p className={`${NOTE} mt-3`}>공유창에 넘긴 것과 링크 복사까지 셉니다. 실제로 보냈는지는 알 수 없어요.</p>
            )}
          </section>
        ))}
      </div>
      <p className={NOTE}>
        브라우저 수는 사람 수가 아니라 어림값이에요. 한 사람이 인스타그램 안에서 보고 사파리로 다시 열면 둘로 세고, 저장
        공간을 지우거나 시크릿 창으로 오면 또 새로 세요. 전체는 {longDay(view.start, view.today)}부터 센 숫자예요. 날짜는 한국
        날짜예요.
      </p>

      <section aria-label="이번 달 온 곳" className={CARD}>
        <h2 className="text-lg font-black">이번 달, 어디서 왔나</h2>
        <table className="mt-2 w-full text-[15px]">
          <thead>
            <tr className="text-[13px] text-[color:var(--muted)]">
              <th scope="col" className="py-2 text-left font-medium">
                온 곳
              </th>
              {COUNT_KINDS.map((kind) => (
                <th key={kind} scope="col" className={HEAD}>
                  {SHORT_TITLES[kind]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.sources.map((row) => (
              <tr key={row.source} className="border-t border-[color:var(--ring)]/12">
                <th scope="row" className="py-2.5 text-left font-bold">
                  {SOURCE_LABELS[row.source]}
                </th>
                {COUNT_KINDS.map((kind) => (
                  <td key={kind} className={NUMBER}>
                    {number(row[kind])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className={`${NOTE} mt-2`}>단위는 회예요.</p>
      </section>

      <section aria-label="최근 14일" className={CARD}>
        <h2 className="text-lg font-black">최근 14일</h2>
        <table className="mt-2 w-full text-[15px]">
          <thead>
            <tr className="text-[13px] text-[color:var(--muted)]">
              <th scope="col" className="py-2 text-left font-medium">
                날짜
              </th>
              {COUNT_KINDS.map((kind) => (
                <th key={kind} scope="col" className={HEAD}>
                  {SHORT_TITLES[kind]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.days.map((row) => (
              <tr key={row.day} className="border-t border-[color:var(--ring)]/12">
                <th scope="row" className="py-2.5 text-left font-bold whitespace-nowrap">
                  {shortDay(row.day)}
                </th>
                {COUNT_KINDS.map((kind) => (
                  <td key={kind} className={NUMBER}>
                    {number(row[kind])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className={`${NOTE} mt-2`}>단위는 회예요.</p>
      </section>

      <SkipSwitch />
    </>
  );
}

const subscribeStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

/** 방문이 적을 때는 운영자가 들어와 본 것만으로 숫자가 크게 달라진다. */
function SkipSwitch() {
  const saved = useSyncExternalStore(subscribeStorage, readCountSkip, () => false);
  const [picked, setPicked] = useState<boolean | null>(null);
  return (
    <label className={`${CARD} flex min-h-14 cursor-pointer items-center gap-3 text-[15px] font-bold`}>
      <input
        type="checkbox"
        checked={picked ?? saved}
        onChange={(event) => {
          writeCountSkip(event.target.checked);
          setPicked(event.target.checked);
        }}
        className="size-5 shrink-0 accent-[color:var(--point-strong)]"
      />
      이 브라우저로 들어온 것은 빼고 세기
    </label>
  );
}
