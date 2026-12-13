"use client";

import { useEffect, useSyncExternalStore } from "react";
import { phraseHanziSize, findPhrase, phrasePath, type Phrase, type PhraseGroup } from "@/lib/phrases";

// 연 문장은 주소(?p=)에 둔다. 카드뉴스 링크로 바로 열 수 있고, 폰의 뒤로 가기로 닫힌다.
const CHANGE_EVENT = "phrasechange";
const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
};
const readOpenId = () => new URLSearchParams(window.location.search).get("p");
const readOpenIdOnServer = () => null;

function openPhrase(id: string) {
  window.history.pushState({ phrase: id }, "", phrasePath(id));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function closePhrase() {
  // 이 화면에서 눌러 연 것이면 뒤로 가기로 닫고, 링크로 바로 들어왔으면 목록 주소로 바꾼다.
  if (window.history.state?.phrase) {
    window.history.back();
    return;
  }
  window.history.replaceState(null, "", phrasePath());
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function speak(phrase: Phrase) {
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(phrase.zh);
  utterance.lang = "zh-CN";
  utterance.rate = 0.85;
  const voice = synth.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("zh-cn"));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

// 남에게 내미는 화면이라 /show 화면처럼 야간 모드와 상관없이 흰 바탕에 검은 글자로 둔다.
function PhraseScreen({ phrase }: { phrase: Phrase & { showTo: string } }) {
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePhrase();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={phrase.ko}
      data-testid="phrase-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto px-5 pb-8 pt-4"
      style={{ background: "#ffffff", color: "#000000" }}
    >
      <div className="flex items-center justify-between gap-3">
        {canSpeak ? (
          <button
            type="button"
            onClick={() => speak(phrase)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-black px-4 text-[15px] font-bold"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9v6h4l5 4V5L8 9H4z" />
              <path d="M16.5 8.5a5 5 0 0 1 0 7" />
            </svg>
            중국어로 듣기
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          aria-label="닫기"
          onClick={closePhrase}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-black"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <p data-testid="phrase-show-to" className="rounded-full bg-black px-4 py-1.5 text-[15px] font-bold text-white">
          {phrase.showTo}
        </p>
        <p lang="zh-CN" data-testid="phrase-zh" className={`zh break-all font-black leading-[1.08] ${phraseHanziSize(phrase.zh)}`}>
          {phrase.zh}
        </p>
        <p data-testid="phrase-ko" className="text-[26px] font-black leading-snug sm:text-[32px]">
          {phrase.ko}
        </p>
        <div className="space-y-0.5 text-base text-neutral-600 sm:text-lg">
          <p lang="zh-Latn-pinyin">{phrase.pinyin}</p>
          <p>발음: {phrase.read}</p>
        </div>
      </div>

      <div className="text-center">
        {phrase.note && <p className="text-[15px] text-neutral-700">{phrase.note}</p>}
      </div>
    </div>
  );
}

export default function PhraseBoard({ groups }: { groups: PhraseGroup[] }) {
  const openId = useSyncExternalStore(subscribe, readOpenId, readOpenIdOnServer);
  const open = findPhrase(openId);

  return (
    <>
      <nav aria-label="상황 고르기" className="-mx-1 flex flex-wrap gap-2">
        {groups.map((group) => (
          <a
            key={group.id}
            href={`#${group.id}`}
            className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--ring)]/15 bg-[color:var(--card)] px-4 text-[15px] font-bold transition hover:border-[color:var(--ring)]/40"
          >
            {group.label}
          </a>
        ))}
      </nav>

      {groups.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-4 space-y-3">
          <h2 id={`${group.id}-title`} className="text-xl font-black tracking-tight">
            {group.label}
          </h2>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {group.phrases.map((phrase) => (
              <li key={phrase.id}>
                <button
                  type="button"
                  onClick={() => openPhrase(phrase.id)}
                  className="flex min-h-16 w-full flex-col items-start gap-0.5 rounded-2xl border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4 py-3 text-left transition hover:border-[color:var(--ring)]/40"
                >
                  <span className="text-[17px] font-bold leading-snug">{phrase.ko}</span>
                  <span lang="zh-CN" className="zh text-[15px] text-[color:var(--muted)]">
                    {phrase.zh}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {open && <PhraseScreen key={open.id} phrase={open} />}
    </>
  );
}
