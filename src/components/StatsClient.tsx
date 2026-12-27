"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { callApi } from "@/lib/accountClient";
import { readCountSkip, writeCountSkip } from "@/lib/countClient";
import { COUNT_KINDS, SOURCE_LABELS, type CountKind, type CountSummary, type Tally } from "@/lib/counts";

const CARD = "rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 md:p-5";
const NOTE = "text-sm leading-relaxed text-[color:var(--muted)]";
const NUMBER = "py-2.5 text-right tabular-nums";

const KINDS: Record<CountKind, { title: string; unit: string }> = {
  visit: { title: "방문", unit: "번" },
  share: { title: "리스트 공유", unit: "번" },
  open: { title: "받은 링크 열기", unit: "번" },
};
const PERIODS = [
  ["today", "오늘"],
  ["month", "이번 달"],
  ["all", "지금까지"],
] as const;

const number = (value: number) => value.toLocaleString("ko-KR");
const shortDay = (day: string) => day.slice(5).split("-").map(Number).join(".");

function People({ tally }: { tally: Tally }) {
  return (
    <span className="mt-1 block">
      <span className="text-2xl font-black tabular-nums md:text-[28px]">{number(tally.browsers)}</span>
      <span className="text-sm font-bold">명</span>
    </span>
  );
}

/** 운영자가 보는 숫자. 운영자의 카카오 계정으로 로그인했을 때만 서버가 숫자를 준다. */
export default function StatsClient() {
  const [data, setData] = useState<CountSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    callApi<CountSummary>("GET", "/api/stats").then((result) => {
      if (!alive) return;
      if (result.ok) setData(result.data);
      else setError(result.error);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-[28px] font-black tracking-tight md:text-[40px]">고덕링크 숫자</h1>
      {!data && !error && (
        <p role="status" className={NOTE}>
          숫자를 불러오는 중이에요
        </p>
      )}
      {error && <Problem error={error} />}
      {data && <Numbers data={data} />}
    </div>
  );
}

function Problem({ error }: { error: string }) {
  if (error === "signed_out") {
    return (
      <div className={`${CARD} space-y-3`}>
        <p className="font-bold">운영자 계정으로 로그인하면 보여요.</p>
        <Link href="/list" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
          내 리스트에서 로그인하기
        </Link>
      </div>
    );
  }
  return (
    <p role="alert" className={`${CARD} font-bold`}>
      {error === "not_found" ? "이 계정으로는 볼 수 없는 화면이에요." : "지금은 숫자를 못 불러왔어요. 잠시 뒤 새로고침해 주세요."}
    </p>
  );
}

function Numbers({ data }: { data: CountSummary }) {
  return (
    <>
      <div className="space-y-3">
        {COUNT_KINDS.map((kind) => (
          <section key={kind} aria-label={KINDS[kind].title} className={CARD}>
            <h2 className="text-lg font-black">{KINDS[kind].title}</h2>
            <dl className="mt-3 grid grid-cols-3 gap-3">
              {PERIODS.map(([period, label]) => (
                <div key={period}>
                  <dt className="text-[13px] text-[color:var(--muted)]">{label}</dt>
                  <dd>
                    <People tally={data.totals[kind][period]} />
                    <span className="text-[13px] text-[color:var(--muted)]">
                      {number(data.totals[kind][period].count)}
                      {KINDS[kind].unit}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className={NOTE}>
        사람 수는 브라우저로 세요. 한 사람이 폰과 PC로 오거나, 인스타그램 안에서 보고 크롬으로 다시 열면 2명이 돼요. 이름이나
        번호는 저장하지 않아요.
      </p>

      <section aria-label="어디서 왔나" className={CARD}>
        <h2 className="text-lg font-black">이번 달, 어디서 왔나</h2>
        <table className="mt-2 w-full text-[15px]">
          <thead>
            <tr className="text-[13px] text-[color:var(--muted)]">
              <th scope="col" className="py-2 text-left font-medium">온 곳</th>
              <th scope="col" className="py-2 text-right font-medium">사람</th>
              <th scope="col" className="py-2 text-right font-medium">방문</th>
            </tr>
          </thead>
          <tbody>
            {data.sources.map((row) => (
              <tr key={row.source} className="border-t border-[color:var(--ring)]/12">
                <th scope="row" className="py-2.5 text-left font-bold">{SOURCE_LABELS[row.source]}</th>
                <td className={NUMBER}>{number(row.browsers)}</td>
                <td className={NUMBER}>{number(row.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-label="날짜별" className={CARD}>
        <h2 className="text-lg font-black">최근 14일</h2>
        <table className="mt-2 w-full text-[15px]">
          <thead>
            <tr className="text-[13px] text-[color:var(--muted)]">
              <th scope="col" className="py-2 text-left font-medium">날짜</th>
              <th scope="col" className="py-2 text-right font-medium">온 사람</th>
              <th scope="col" className="py-2 text-right font-medium">방문</th>
              <th scope="col" className="py-2 text-right font-medium">공유</th>
              <th scope="col" className="py-2 text-right font-medium">링크 열기</th>
            </tr>
          </thead>
          <tbody>
            {data.days.map((row) => (
              <tr key={row.day} className="border-t border-[color:var(--ring)]/12">
                <th scope="row" className="py-2.5 text-left font-bold">{shortDay(row.day)}</th>
                <td className={NUMBER}>{number(row.visit.browsers)}</td>
                <td className={NUMBER}>{number(row.visit.count)}</td>
                <td className={NUMBER}>{number(row.share.count)}</td>
                <td className={NUMBER}>{number(row.open.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
