"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import AccountPanel, { SignUpSheet } from "@/components/AccountPanel";
import AmapOpenButton from "@/components/AmapOpenButton";
import CarryToBrowser from "@/components/CarryToBrowser";
import LoginSheet from "@/components/LoginSheet";
import { ChainNote, MapButtonLabel } from "@/components/MapButtonLabel";
import PhoneQrButton from "@/components/PhoneQrButton";
import SaveButton, { BookmarkIcon } from "@/components/SaveButton";
import { AfterLoginSheet, CopyByHand, shareList, shareUrlOf } from "@/components/ShareList";
import Toast from "@/components/Toast";
import { useAccount } from "@/components/useAccount";
import { useMyList } from "@/components/useMyList";
import { ACCOUNT_ENABLED, isInAppBrowser, mustLogIn } from "@/lib/accountClient";
import { carrySaveMessage, listOpenKind } from "@/lib/carry";
import { CATEGORY_LABELS } from "@/lib/constants";
import { getMapTarget, type MapTargetPlace } from "@/lib/mapTarget";
import { track } from "@/lib/measure";
import {
  MY_LIST_NAME_MAX,
  SHARE_NAME_PARAM,
  SHARE_PARAM,
  decodeShare,
  normalizeListName,
  readListName,
  subscribeMyList,
  writeListName,
  type AddManyResult,
} from "@/lib/mylist";
import type { CategoryId } from "@/lib/types";

export interface MyListPlace extends MapTargetPlace {
  key: string;
  slug: string;
  category: CategoryId;
}

interface RegionLabel {
  id: string;
  label_ko: string;
  label_zh: string;
}

const MAP_BUTTON =
  "min-h-12 shrink-0 whitespace-nowrap rounded-[14px] bg-[color:var(--point-strong)] px-5 text-[15px] font-bold text-white transition hover:opacity-90";
const OUTLINE_PILL =
  "min-h-12 rounded-full border-[1.5px] px-5 text-[15px] font-bold";
const BIG_BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center rounded-[14px] bg-[color:var(--ink)] px-6 text-[15px] font-bold text-[color:var(--card)] md:w-auto";

const readNameOnServer = () => "";

/** 공유받은 리스트에서 이미 내 리스트에 있는 장소. 여기서 눌러 빼지 않도록 표시만 한다. */
function SavedMark({ iconOnly = false }: { iconOnly?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-[color:var(--ink)] bg-[color:var(--ink)] font-bold text-[color:var(--card)] ${
        iconOnly ? "size-11 rounded-xl" : "min-h-12 px-4 text-[15px]"
      }`}
    >
      <BookmarkIcon filled size={iconOnly ? 20 : 18} />
      {iconOnly ? <span className="sr-only">내 리스트에 있음</span> : "담김"}
    </span>
  );
}

interface MyListProps {
  places: MyListPlace[];
  regions: RegionLabel[];
}

/** 주소의 ?p=… 를 라우터에서 읽는다. 머리말 ‘내 리스트’로 /list 에 다시 오면 공유 화면에서 내 리스트로 바뀐다. */
const subscribeNothing = () => () => {};

function MyListWithSearch(props: MyListProps) {
  const params = useSearchParams();
  // 첫 화면은 미리 만든 HTML(주소 없음)과 똑같이 그리고, 그다음에 주소를 읽는다.
  // 바로 읽으면 공유받은 리스트 제목이 HTML과 달라 React가 화면을 버리고 다시 그린다(오류 #418).
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  return <MyListView {...props} search={hydrated ? params.toString() : ""} ready={hydrated} />;
}

/** 미리 만든 HTML에는 주소의 ?p=… 가 없으니, 그동안은 내 리스트(빈 주소)로 그린다. */
export default function MyListClient(props: MyListProps) {
  return (
    <Suspense fallback={<MyListView {...props} search="" ready={false} />}>
      <MyListWithSearch {...props} />
    </Suspense>
  );
}

function MyListView({ places, regions, search, ready }: MyListProps & { search: string; ready: boolean }) {
  const { keys, toggle, addMany } = useMyList();
  const account = useAccount();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [carrySaved, setCarrySaved] = useState<AddManyResult | null>(null);

  // 입력 중에는 친 그대로 보여 주고(띄어쓰기, 한글 조합), 저장과 공유에는 다듬은 이름을 쓴다.
  const savedName = useSyncExternalStore(subscribeMyList, readListName, readNameOnServer);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const listName = nameDraft === null ? savedName : normalizeListName(nameDraft);

  // 공유 링크(/list?p=...)로 들어오면 받은 목록을 먼저 보여 준다.
  const sharedKeys = useMemo(
    () => (dismissed ? [] : decodeShare(new URLSearchParams(search).get(SHARE_PARAM))),
    [dismissed, search]
  );
  const sharedName = useMemo(
    () => normalizeListName(new URLSearchParams(search).get(SHARE_NAME_PARAM)),
    [search]
  );

  const byKey = useMemo(() => new Map(places.map((place) => [place.key, place])), [places]);
  const isShared = sharedKeys.length > 0;
  // 다른 브라우저에서 옮겨 온 리스트(…&carry=1). 받은 공유가 아니라 내 리스트를 이 브라우저에 저장하는 화면이다.
  const isCarry = isShared && listOpenKind(search) === "carry";
  const shownKeys = isShared ? sharedKeys : keys;
  const shown = shownKeys
    .map((key) => byKey.get(key))
    .filter((place): place is MyListPlace => Boolean(place));
  const groups = regions
    .map((region) => ({
      region,
      items: shown.filter((place) => place.region === region.id),
    }))
    .filter((group) => group.items.length > 0);
  const notSavedYet = shown.filter((place) => !keys.includes(place.key));

  // 받은 리스트를 열어 장소가 보이면 한 번 알린다(같은 탭, 같은 리스트는 한 번). 옮겨 온 리스트는 받은 링크가 아니다.
  const openedShared = ready && isShared && listOpenKind(search) === "shared" && shown.length > 0;
  const openedOnce = openedShared ? `${sharedKeys.join(",")}\n${sharedName}` : "";
  const openedPlaces = shown.length;
  useEffect(() => {
    if (openedOnce) track("open_shared", { places: openedPlaces }, { once: openedOnce });
  }, [openedOnce, openedPlaces]);

  const regionLabel = (id: string) => regions.find((region) => region.id === id)?.label_ko ?? id;
  const current = { name: listName, keys: shown.map((place) => place.key) };
  const shareUrl = () => shareUrlOf(current);
  /** 링크도 QR도 같은 주소를 담고 있어서 똑같이 로그인을 받는다. 로그인 없는 공유를 켜면 둘 다 받지 않는다. */
  const askLoginFirst = () => {
    const ask = mustLogIn("share");
    if (ask) account.setAsk("share");
    return ask;
  };

  const handleShare = async () => {
    if (askLoginFirst()) return;
    const result = await shareList(current);
    // 공유창을 닫은 것은 공유도 실패도 아니다. 아무것도 바꾸지 않는다.
    if (result === "cancelled") return;
    setCopyFailed(result === "failed");
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const showMyList = () => {
    window.history.replaceState(null, "", "/list");
    setDismissed(true);
  };

  /** 옮겨 온 곳을 이 브라우저에 더한다. 있던 곳은 지우지 않고, 이름은 이 브라우저에 이름이 없을 때만 가져온다. */
  const handleCarrySave = () => {
    const result = addMany(shown.map((place) => place.key));
    if (!result) return; // 로그인 안내로 넘어갔다.
    if (!result.failed && !savedName && sharedName) writeListName(sharedName);
    setCarrySaved(result);
  };

  const handleSaveAll = () => {
    // 비어 있던 리스트에 통째로 담을 때만 받은 이름도 가져온다 (PC에서 폰으로 옮길 때).
    if (keys.length === 0 && !savedName && sharedName && !mustLogIn("save")) writeListName(sharedName);
    const result = addMany(shown.map((place) => place.key));
    if (result && !result.failed && result.added > 0) track("shared_list_save", { places: result.added });
  };

  // 미리 만든 HTML에는 이 기기의 리스트도, 주소의 공유 목록도 없다. 그동안 '0곳·아직 담은 장소가 없어요'를 보이면
  // 친구가 보낸 링크가 빈 줄 알고 닫을 수 있어서, 화면을 그릴 때까지는 불러오는 중이라고만 적는다.
  if (!ready) {
    return (
      <div className="space-y-6">
        <h1 className="text-[28px] font-black tracking-tight md:text-[40px]">내 리스트</h1>
        <p role="status" className="rounded-[20px] border border-dashed border-[color:var(--ring)]/30 p-8 text-center text-sm text-[color:var(--muted)]">
          리스트를 불러오는 중이에요
        </p>
      </div>
    );
  }
  const missingCount = isShared ? sharedKeys.length - shown.length : 0;
  // 로그인한 사람에게는 어디에 저장되는지 알리는 칸이라 위에 둔다. 로그인 전이면 이름·공유·장소가 먼저 보이게 아래로 내린다.
  const accountOnTop = Boolean(account.record) || account.connecting;
  // 인스타그램·카카오톡 안의 화면이면 옮기기를 위에 크게, 아니면 아래에 작게 둔다.
  const inApp = isInAppBrowser(navigator.userAgent);
  const carryList = isShared ? { name: sharedName, keys: current.keys } : current;
  const canCarry = shown.length > 0 && !isCarry;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isCarry ? (
          <div className="min-w-0">
            <p className="text-sm font-bold text-[color:var(--accent-text)]">다른 브라우저에서 가져온 리스트</p>
            <h1 className="break-words text-[28px] font-black tracking-tight md:text-[40px]">가져온 {shown.length}곳</h1>
            {sharedName && <p className="mt-1 break-words text-[15px] font-bold text-[color:var(--muted)]">{sharedName}</p>}
          </div>
        ) : (
          <div className="min-w-0">
            {isShared && sharedName && (
              <p className="text-sm font-bold text-[color:var(--accent-text)]">공유받은 리스트</p>
            )}
            <h1 className="break-words text-[28px] font-black tracking-tight md:text-[40px]">
              {isShared ? sharedName || "공유받은 리스트" : "내 리스트"}{" "}
              <span className="text-base text-[color:var(--muted)] md:text-xl">{shown.length}곳</span>
            </h1>
          </div>
        )}
        {shown.length > 0 &&
          !isCarry &&
          (isShared ? (
            <button
              type="button"
              disabled={notSavedYet.length === 0}
              onClick={handleSaveAll}
              className="min-h-11 rounded-full border-[1.5px] border-[color:var(--ink)] bg-[color:var(--ink)] px-4 text-sm font-bold text-[color:var(--card)] disabled:opacity-60"
            >
              {notSavedYet.length === 0 ? "모두 담았어요" : "내 리스트에 모두 담기"}
            </button>
          ) : (
            <div className="flex gap-2.5">
              {/* PC에서 담은 목록을 폰으로 옮긴다. */}
              <PhoneQrButton
                getUrl={shareUrl}
                onBeforeOpen={() => !askLoginFirst()}
                description="폰 카메라로 찍으면 이 리스트가 폰에서 열려요. 폰에서 ‘내 리스트에 모두 담기’를 누르세요."
                className={`hidden items-center border-[color:var(--ring)]/30 bg-transparent md:inline-flex ${OUTLINE_PILL}`}
              />
              <button
                type="button"
                onClick={handleShare}
                className="min-h-11 rounded-full border-[1.5px] border-[color:var(--ink)] bg-[color:var(--ink)] px-4 text-sm font-bold text-[color:var(--card)] md:min-h-12 md:px-5 md:text-[15px]"
              >
                {copied ? "링크 복사됨" : "링크로 공유"}
              </button>
            </div>
          ))}
      </div>

      {inApp && canCarry && <CarryToBrowser list={carryList} variant="card" received={isShared} />}

      {isCarry && shown.length > 0 && (
        <div className="space-y-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 md:max-w-xl">
          {carrySaved ? (
            <p role="status" className="text-[15px] font-bold leading-relaxed">
              {carrySaveMessage(carrySaved)}
            </p>
          ) : (
            <p className="text-[15px] leading-relaxed text-[color:var(--muted)]">
              아직 이 브라우저에는 저장되지 않았어요. 저장해도 원래 있던 곳은 그대로 남아요.
            </p>
          )}
          {carrySaved && !carrySaved.failed ? (
            <button type="button" onClick={showMyList} className={BIG_BUTTON}>
              내 리스트 보기
            </button>
          ) : (
            <button type="button" onClick={handleCarrySave} className={BIG_BUTTON}>
              이 브라우저에 저장하기
            </button>
          )}
        </div>
      )}

      {ACCOUNT_ENABLED && !isShared && (
        <>
          {accountOnTop && <AccountPanel account={account} />}
          {account.signUp && <SignUpSheet account={account} />}
          {account.ask && <LoginSheet ask={account.ask} list={current} onClose={() => account.setAsk(null)} />}
          {account.pending && (
            <AfterLoginSheet
              greeting={account.notice}
              pending={account.pending}
              current={current}
              onClose={account.closePending}
            />
          )}
          {/* 이어서 할 일이 있으면 인사말은 그 창 안에 나온다. */}
          <Toast text={account.pending ? "" : account.notice} onDone={account.clearNotice} />
        </>
      )}

      {!isShared && shown.length > 0 && (
        <div className="space-y-3">
          <label className="flex max-w-md flex-col gap-1.5 text-sm font-bold">
            리스트 이름
            <input
              type="text"
              value={nameDraft ?? savedName}
              maxLength={MY_LIST_NAME_MAX}
              placeholder="예: 대련 3박 4일"
              autoComplete="off"
              enterKeyHint="done"
              onChange={(event) => {
                setNameDraft(event.target.value);
                writeListName(event.target.value);
              }}
              onBlur={() => setNameDraft(null)}
              className="min-h-11 w-full rounded-xl border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--field)] px-3.5 text-base font-medium outline-none placeholder:text-[color:var(--muted)] focus:border-[color:var(--point-strong)]"
            />
          </label>
          {copyFailed && <CopyByHand url={shareUrl()} />}
        </div>
      )}

      {/* 보낸 장소 중 일부만 찾았을 때. 합친 장소의 옛 이름은 이미 남긴 장소로 바뀌어서 빠진 것으로 세지 않는다. */}
      {isShared && shown.length > 0 && missingCount > 0 && (
        <p role="status" className="rounded-2xl bg-[color:var(--tag-bg)] px-4 py-3 text-sm leading-relaxed">
          보낸 리스트의 {missingCount}곳은 찾지 못했어요. 장소가 바뀌었거나 링크가 잘렸을 수 있어요.
        </p>
      )}

      {shown.length === 0 && (
        <div className="rounded-[20px] border border-dashed border-[color:var(--ring)]/30 p-8 text-center">
          {isShared ? (
            <>
              <p className="text-base font-bold">이 링크의 장소를 찾지 못했어요</p>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                링크가 잘렸거나 장소가 바뀌었을 수 있어요. 보낸 사람에게 링크를 다시 받아 주세요.
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-bold">아직 담은 장소가 없어요</p>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                장소 카드의 ‘담기’를 누르면 여기에 모여요.
              </p>
            </>
          )}
          <Link
            href="/#regions"
            className="mt-4 inline-flex min-h-11 items-center rounded-full border-[1.5px] border-[color:var(--ring)]/30 px-4 text-sm font-bold"
          >
            도시 고르러 가기
          </Link>
        </div>
      )}

      {/* PC: 도시 구분 없이 담은 순서대로 카드 3줄 */}
      {shown.length > 0 && (
        <ul className="hidden gap-4 md:grid md:grid-cols-2 lg:grid-cols-3">
          {shown.map((place) => {
            const target = getMapTarget(place);
            return (
              <li
                key={place.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-5 py-[18px]"
              >
                <div className="flex min-w-0 flex-[1_1_12rem] flex-col gap-0.5">
                  <span className="text-xs font-bold text-[color:var(--accent-text)]">
                    {regionLabel(place.region)} · {CATEGORY_LABELS[place.category]}
                  </span>
                  <Link href={`/${place.region}/place/${place.slug}`} className="flex min-w-0 flex-col gap-0.5">
                    <span lang="zh-CN" className="zh break-words text-[30px] font-black leading-[1.2]">
                      {place.name_zh}
                    </span>
                    <span className="break-words text-base font-bold">{place.name_ko}</span>
                    <ChainNote target={target} />
                  </Link>
                </div>
                <div className="flex shrink-0 gap-2">
                  <AmapOpenButton place={target.place} className={MAP_BUTTON}>
                    <MapButtonLabel target={target} />
                  </AmapOpenButton>
                  {isShared ? (
                    keys.includes(place.key) ? (
                      <SavedMark />
                    ) : (
                      <SaveButton placeKey={place.key} placeName={place.name_ko} />
                    )
                  ) : (
                    <button
                      type="button"
                      aria-label={`${place.name_ko} 내 리스트에서 빼기`}
                      onClick={() => toggle(place.key)}
                      className="min-h-12 rounded-[14px] border-[1.5px] border-[color:var(--ring)]/30 px-3.5 text-sm font-bold"
                    >
                      빼기
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {groups.map(({ region, items }) => (
        <section
          key={region.id}
          aria-label={region.label_ko}
          className="rounded-[20px] md:hidden border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4 pb-1 pt-4"
        >
          <div className="flex items-baseline gap-2 pb-2">
            <h2 className="text-lg font-black">{region.label_ko}</h2>
            <span lang="zh-CN" className="zh text-base font-bold text-[color:var(--muted)]">
              {region.label_zh}
            </span>
            <span className="text-[13px] text-[color:var(--muted)]">{items.length}곳</span>
          </div>
          <ul>
            {items.map((place) => {
              const target = getMapTarget(place);
              return (
                <li
                  key={place.key}
                  className="flex items-center gap-2 border-t border-[color:var(--ring)]/12 py-2.5"
                >
                  <Link
                    href={`/${place.region}/place/${place.slug}`}
                    className="flex min-w-0 flex-1 flex-col"
                  >
                    <span lang="zh-CN" className="zh break-words text-2xl font-black leading-tight">
                      {place.name_zh}
                    </span>
                    <span className="break-words text-[15px] font-bold">{place.name_ko}</span>
                    <ChainNote target={target} />
                  </Link>
                  <AmapOpenButton
                    place={target.place}
                    className="min-h-11 shrink-0 rounded-xl bg-[color:var(--point-strong)] px-4 text-[15px] font-bold text-white"
                  >
                    <MapButtonLabel target={target} />
                  </AmapOpenButton>
                  {isShared &&
                    (keys.includes(place.key) ? (
                      <SavedMark iconOnly />
                    ) : (
                      <SaveButton
                        placeKey={place.key}
                        placeName={place.name_ko}
                        iconOnly
                        className="size-11 min-h-11 shrink-0 rounded-xl"
                      />
                    ))}
                  {!isShared && (
                    <button
                      type="button"
                      aria-label={`${place.name_ko} 내 리스트에서 빼기`}
                      onClick={() => toggle(place.key)}
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[color:var(--ring)]/30"
                    >
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {isShared ? (
        <div className="flex flex-wrap items-center gap-x-6">
          <button
            type="button"
            onClick={showMyList}
            className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
          >
            내 리스트 보기
          </button>
          {!inApp && canCarry && <CarryToBrowser list={carryList} variant="link" />}
        </div>
      ) : (
        <>
          {shown.length > 0 &&
            // 로그인했으면 어디에 저장되는지 위의 계정 칸이 알려 준다.
            // 인스타·카톡 안의 화면과 사파리·크롬은 저장 공간이 달라서 '기기'가 아니라 '브라우저'라고 적는다.
            !(ACCOUNT_ENABLED && account.record) && (
              <>
                <p className="text-[13px] leading-relaxed text-[color:var(--muted)] md:hidden">
                  이 브라우저에만 저장돼요. 다른 기기나 일행에게는 ‘링크로 공유’로 보내세요.
                </p>
                <p className="hidden text-sm leading-relaxed text-[color:var(--muted)] md:block">
                  이 브라우저에만 저장돼요. 여행 중에는 &quot;폰으로 보내기&quot;로 폰에 옮겨 두세요.
                </p>
              </>
            )}
          {!inApp && canCarry && <CarryToBrowser list={carryList} variant="link" />}
          {ACCOUNT_ENABLED && !accountOnTop && <AccountPanel account={account} />}
        </>
      )}
    </div>
  );
}
