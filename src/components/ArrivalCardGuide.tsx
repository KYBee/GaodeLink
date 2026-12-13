"use client";

import { useRef, useState } from "react";
import {
  EMPTY_VALUES,
  VISA_FREE_MAX_DAYS,
  extractArrivalValues,
  stayDays,
  type ArrivalCardValues,
} from "@/lib/arrivalCard";
import { copyToClipboard } from "@/lib/clipboard";

type TextKey = Exclude<keyof ArrivalCardValues, "entryAirport">;

const CARD = "rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] md:rounded-[20px]";
const INPUT =
  "w-full rounded-xl border border-[color:var(--ring)]/20 bg-[color:var(--field)] px-3 py-2.5 text-[15px] text-[color:var(--ink)] outline-none focus:border-[color:var(--point)]";

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function SmallCopy({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyToClipboard(value)) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }
      }}
      className="shrink-0 rounded-full border border-[color:var(--ring)]/25 px-3 py-1 text-xs font-bold"
    >
      {copied ? "복사됨" : "복사"}
    </button>
  );
}

function MyValue({ value }: { value: string }) {
  if (!value) return null;
  return (
    <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-[color:var(--tag-bg)] px-3 py-2" data-testid="my-value">
      <span className="text-xs font-bold text-[color:var(--accent-text)]">내 값</span>
      <span className="min-w-0 flex-1 break-all text-sm font-bold">{value}</span>
      <SmallCopy value={value} />
    </div>
  );
}

interface FieldProps {
  label: string;
  ko: string;
  children: React.ReactNode;
  value?: string;
}

function Field({ label, ko, children, value }: FieldProps) {
  return (
    <li className="border-t border-[color:var(--ring)]/10 py-3 first:border-t-0 first:pt-0">
      <p className="text-[15px] font-black">
        {label} <span className="font-bold text-[color:var(--muted)]">· {ko}</span>
      </p>
      <div className="mt-1 text-[15px] leading-relaxed text-[color:var(--body-text)]">{children}</div>
      {value !== undefined && <MyValue value={value} />}
    </li>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-baseline gap-3 text-xl font-black tracking-tight">
        <span className="text-[color:var(--accent-text)]">{n}</span>
        {title}
      </h2>
      <div className="space-y-3 text-[15px] leading-relaxed md:text-base">{children}</div>
    </section>
  );
}

const B = "font-bold text-[color:var(--ink)]";

const EDITABLE: Array<{ key: TextKey; label: string; placeholder: string; type?: string }> = [
  { key: "entryFlight", label: "가는 편명", placeholder: "KE893" },
  { key: "entryDate", label: "입국일", placeholder: "", type: "date" },
  { key: "exitFlight", label: "오는 편명", placeholder: "KE894" },
  { key: "exitDate", label: "출국일", placeholder: "", type: "date" },
  { key: "city", label: "목적지 도시(영어)", placeholder: "Shanghai" },
  { key: "hotelName", label: "숙소 이름", placeholder: "OO 호텔" },
  { key: "address", label: "숙소 주소", placeholder: "上海市黄浦区… 또는 영문 주소" },
];

export default function ArrivalCardGuide() {
  const [pasted, setPasted] = useState("");
  const [ocrTexts, setOcrTexts] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState<ArrivalCardValues>(EMPTY_VALUES);
  const fileRef = useRef<HTMLInputElement>(null);

  // 붙여 넣은 글이나 읽은 캡처가 바뀌면 다시 뽑는다. 새 값이 없는 칸은 사용자가 고친 값을 그대로 둔다.
  function refill(text: string, ocr: string[]) {
    const all = [text, ...ocr].join("\n");
    if (!all.trim()) return;
    const found = extractArrivalValues(all, todayIso());
    setValues((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(found) as Array<keyof ArrivalCardValues>) {
        const v = found[key];
        if (v) (next as Record<string, unknown>)[key] = v;
      }
      return next;
    });
  }

  async function readImages(files: File[]) {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    setBusy(true);
    setStatus("글자 인식 준비 중… (처음 한 번은 10초쯤 걸려요)");
    try {
      const { createWorker, PSM } = await import("tesseract.js");
      const options = { workerPath: "/ocr/worker.min.js", corePath: "/ocr/core", langPath: "/ocr/lang" };
      // 한글 모델은 한글 옆 영문 편명(KE893)을 자주 잘못 읽어서, 영어만 읽는 판을 한 번 더 돌려 합친다.
      const mixed = await createWorker(["kor", "chi_sim", "eng"], 1, options);
      const latin = await createWorker("eng", 1, options);
      // 띄엄띄엄 적힌 글자 모드(11)가 예약 화면의 편명·공항 코드를 가장 잘 읽었다.
      await latin.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
      const texts: string[] = [];
      for (let i = 0; i < images.length; i++) {
        setStatus(`캡처 ${i + 1}/${images.length}장 읽는 중…`);
        const [a, b] = await Promise.all([mixed.recognize(images[i]), latin.recognize(images[i])]);
        texts.push(`${a.data.text}\n${b.data.text}`);
      }
      await Promise.all([mixed.terminate(), latin.terminate()]);
      const nextOcr = [...ocrTexts, ...texts];
      setOcrTexts(nextOcr);
      refill(pasted, nextOcr);
      setStatus(`캡처 ${images.length}장을 읽었어요. 아래 값이 맞는지 확인하고 틀리면 고쳐 주세요.`);
    } catch {
      setStatus("캡처를 읽지 못했어요. 예약 화면의 글자를 길게 눌러 복사한 뒤 아래 칸에 붙여 넣어 주세요.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function clearAll() {
    setPasted("");
    setOcrTexts([]);
    setValues(EMPTY_VALUES);
    setStatus("");
  }

  const set = (key: TextKey, v: string) => setValues((prev) => ({ ...prev, [key]: v }));
  const days = stayDays(values.entryDate, values.exitDate);
  const airport = values.entryAirport;

  return (
    <>
      <section className={`${CARD} space-y-4 p-4 md:p-6`} aria-labelledby="fill-title">
        <div className="space-y-1.5">
          <h2 id="fill-title" className="text-xl font-black tracking-tight">
            내 예약으로 채워 보기
          </h2>
          <p className="text-[15px] leading-relaxed text-[color:var(--body-text)]">
            항공권과 숙소 예약 화면(트립닷컴, 항공사 앱 등)을 캡처해 올리면 편명, 날짜, 입국 공항, 숙소 주소를
            찾아서 아래 안내의 각 칸 옆에 ‘내 값’으로 넣어 드려요.
          </p>
        </div>

        <div
          className="rounded-xl border border-[color:var(--point)]/40 bg-[color:var(--tag-bg)] px-3.5 py-3 text-sm leading-relaxed"
          data-testid="privacy-note"
        >
          <p className="font-black">🔒 캡처는 서버로 보내지 않아요</p>
          <p className="mt-1 text-[color:var(--body-text)]">
            올린 캡처와 붙여 넣은 글은 이 폰(브라우저) 안에서만 읽고, 편명·날짜·주소를 뽑는 데에만 써요. 어디에도
            저장하지 않고, 페이지를 닫거나 ‘지우기’를 누르면 바로 사라져요. 여권 사진은 올리지 마세요. 여권은
            공식 사이트에서만 올리면 돼요.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="rounded-full bg-[color:var(--point-strong)] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {busy ? "읽는 중…" : "캡처 올리기"}
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="rounded-full border border-[color:var(--ring)]/30 px-5 py-3 text-sm font-bold"
          >
            지우기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            aria-label="예약 캡처 선택"
            onChange={(e) => readImages(Array.from(e.target.files ?? []))}
          />
        </div>
        {status && (
          <p className="text-sm font-bold text-[color:var(--accent-text)]" role="status">
            {status}
          </p>
        )}

        <label className="block space-y-1.5">
          <span className="text-sm font-bold">또는 예약 문자·메일 글을 붙여 넣기 (캡처도 여기 붙여 넣을 수 있어요)</span>
          <textarea
            value={pasted}
            onChange={(e) => {
              setPasted(e.target.value);
              refill(e.target.value, ocrTexts);
            }}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files);
              if (files.some((f) => f.type.startsWith("image/"))) {
                e.preventDefault();
                readImages(files);
              }
            }}
            rows={4}
            placeholder="예: 대한항공 KE893 12월 20일 ICN→PVG …"
            className={INPUT}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          {EDITABLE.map((f) => (
            <label key={f.key} className={`block space-y-1 ${f.key === "address" ? "sm:col-span-2" : ""}`}>
              <span className="text-sm font-bold">{f.label}</span>
              <input
                type={f.type ?? "text"}
                value={values[f.key]}
                placeholder={f.placeholder}
                onChange={(e) => set(f.key, e.target.value)}
                className={INPUT}
              />
            </label>
          ))}
        </div>
        {airport && (
          <p className="text-sm">
            입국 공항: <b>{airport.nameEn}</b> (<span lang="zh-CN" className="zh">{airport.nameZh}</span>)
          </p>
        )}
        {days !== null && (
          <p
            className={`text-sm font-bold ${days > VISA_FREE_MAX_DAYS ? "text-red-600" : "text-[color:var(--accent-text)]"}`}
            data-testid="stay-days"
          >
            {days > VISA_FREE_MAX_DAYS
              ? `체류 ${days}일: 무비자는 최장 ${VISA_FREE_MAX_DAYS}일이라 비자가 필요해요.`
              : `체류 ${days}일: 무비자 ${VISA_FREE_MAX_DAYS}일 안이에요.`}
          </p>
        )}
        {ocrTexts.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer font-bold">캡처에서 읽은 글자 보기</summary>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-[color:var(--tag-bg)] p-3 text-xs">
              {ocrTexts.join("\n----\n")}
            </pre>
          </details>
        )}
      </section>

      <Step n={1} title="공식 입국신고서 열기">
        <p>
          폰 브라우저로{" "}
          <a
            href="https://s.nia.gov.cn/ArrivalCardFillingPhone/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold !underline underline-offset-4"
          >
            중국 국가이민관리국 입국신고서
          </a>{" "}
          를 열어요. ‘NIA 12367’ 앱이나 위챗·알리페이의 ‘移民局12367’ 미니프로그램에서도 똑같이 쓸 수 있어요.
          무료예요. 돈을 받는 사이트는 가짜예요.
        </p>
        <ul className={`${CARD} p-4`}>
          <Field label="Entry Declaration" ko="입국 신고">
            첫 화면에서 이 버튼을 눌러요. 그다음 안내문 아래 <b className={B}>I AGREE</b>를 눌러요.
          </Field>
        </ul>
      </Step>

      <Step n={2} title="여권과 도착 정보">
        <ul className={`${CARD} p-4`}>
          <Field label="Type of travel document" ko="여행 서류 종류">
            <b className={B}>Ordinary Passport</b>(일반 여권)를 골라요.
          </Field>
          <Field label="여권 사진 올리기" ko="Passport photo page">
            여권 사진면을 네 모서리가 다 보이게, 빛 반사 없이 찍어 올려요. 이름·성별·생년월일·여권번호·만료일이
            자동으로 채워지니 여권과 한 글자씩 맞는지 확인해요.
          </Field>
          <Field label="Nationality" ko="국적">
            <b className={B}>Republic of Korea</b>(KOR)
          </Field>
          <Field label="Mode of transport" ko="교통수단">
            비행기로 가면 <b className={B}>Flight</b>
          </Field>
          <Field label="Flight No." ko="가는 편명" value={values.entryFlight}>
            항공권의 가는 편 편명. 띄어쓰기 없이 <b className={B}>KE893</b>처럼 적어요.
          </Field>
          <Field
            label="City / Port of entry"
            ko="입국 도시·공항"
            value={airport ? `${airport.cityEn} · ${airport.nameEn}` : ""}
          >
            편명을 넣으면 보통 자동으로 채워져요. 내리는 공항과 같은지만 확인해요.
          </Field>
        </ul>
      </Step>

      <Step n={3} title="개인 정보와 비자">
        <ul className={`${CARD} p-4`}>
          <Field label="Chinese name" ko="한자 이름">
            안 적어도 돼요.
          </Field>
          <Field label="Country / City of birth" ko="출생 국가·도시">
            <b className={B}>Republic of Korea</b>, 도시는 영어로 (예: Seoul)
          </Field>
          <Field label="Phone" ko="연락처">
            국가번호 <b className={B}>+82</b>를 고르고 010의 맨 앞 0을 빼고 적어요. 예: 10-1234-5678
          </Field>
          <Field label="Email" ko="이메일">
            QR을 메일로도 받을 수 있으니 자주 보는 주소로 적어요.
          </Field>
          <Field label="Do you hold a valid visa?" ko="비자가 있나요?">
            무비자로 가면 <b className={B}>No</b>. 비자를 받았다면 Yes를 고르고 비자 번호를 적어요.
          </Field>
          <Field label="Entry policy" ko="입국 정책">
            No를 고르면 나오는 목록에서 <b className={B}>Visa-free Entry</b>(무비자 입국)를 골라요. 한국 일반 여권은
            관광·비즈니스·친척 방문·교류·경유 목적으로 최장 30일까지 무비자예요.
          </Field>
        </ul>
      </Step>

      <Step n={4} title="여행 정보와 숙소">
        <ul className={`${CARD} p-4`}>
          <Field label="Purpose of entry" ko="입국 목적">
            여행이면 <b className={B}>Sightseeing/Leisure</b>(관광·휴가) 같은 관광 항목을 골라요.
          </Field>
          <Field label="Date of entry" ko="입국일" value={values.entryDate}>
            중국에 내리는 날짜
          </Field>
          <Field label="Destination city" ko="목적지 도시" value={values.city}>
            처음 묵는 도시
          </Field>
          <Field label="Address in China" ko="중국 내 주소" value={values.address}>
            숙소 예약 확인서에 있는 주소를 그대로 붙여 넣어요. 호텔 이름만 적지 말고 거리·번지까지 넣어요.
            {values.hotelName && <span className="mt-1 block text-sm">숙소: {values.hotelName}</span>}
          </Field>
          <Field label="Inviter / Host" ko="초청인">
            자유여행이면 비워 두거나 No. 현지 가이드나 초청한 회사가 있으면 이름과 연락처를 적어요.
          </Field>
          <Field label="Date of departure" ko="출국일" value={values.exitDate}>
            중국을 떠나는 날짜
          </Field>
          <Field label="Mode / Flight No. of departure" ko="출국 교통수단·편명" value={values.exitFlight}>
            <b className={B}>Flight</b>를 고르고 오는 편 편명을 적어요. 출발 공항은 보통 자동으로 채워져요.
          </Field>
        </ul>
      </Step>

      <Step n={5} title="같이 가는 사람 (있을 때만)">
        <p>
          가족·친구 것도 한 번에 쓸 수 있어요(최대 10명). 동반자의 여권 사진을 올리고 출생 국가, 연락처, 관계(
          <b className={B}>Spouse</b> 배우자, <b className={B}>Parents</b> 부모, <b className={B}>Children</b> 자녀
          등)를 적어요. 숙소·일정은 내 것과 같이 들어가요.
        </p>
      </Step>

      <Step n={6} title="서명하고 QR 저장하기">
        <ul className={`${CARD} p-4`}>
          <Field label="Signature" ko="서명">
            동의 칸을 체크하고 화면에 손가락으로 여권 서명과 같게 서명한 뒤 제출해요.
          </Field>
          <Field label="동반자 체크" ko="같이 간 사람이 있을 때">
            제출할 때 동반자를 한 명씩 체크해야 그 사람 QR도 나와요. QR은 한 사람에 하나씩이에요.
          </Field>
          <Field label="QR 저장" ko="입국 심사 때 보여 주기">
            QR 화면을 캡처하거나 PDF·메일로 저장해요. 공항에서 인터넷이 안 될 수 있어요. 입국 심사대에서 여권과
            함께 QR을 보여 주면 돼요.
          </Field>
        </ul>
      </Step>

    </>
  );
}
