"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { AnalyticsSettings } from "@/components/AnalyticsConsent";
import { features } from "@/lib/features";
import { koreanDateText, privacyVersion, type PrivacyVersion } from "@/lib/privacy";

// 지금 방침(v1)이 시작된 날
const V1_FROM = "2026-12-23";
// 시행일 전에 새 방침 전문을 미리 보는 주소. 같은 화면에서 본문만 바꿔 보인다.
const PREVIEW_HASH = "#v2";

// 어느 방침을 보일지는 브라우저가 지금 날짜로 정한다. 정적 빌드라 빌드한 날 고른 값(initial)은 HTML과 첫 그림에만 쓴다.
const subscribeNothing = () => () => {};
const readVersion = (): PrivacyVersion => privacyVersion(features.privacyV2From(), Date.now());
const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readPreview = () => window.location.hash === PREVIEW_HASH;
const readPreviewOnServer = () => false;

const BOX = "rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 text-sm leading-relaxed";
const LINK = "inline-flex min-h-11 items-center font-bold underline underline-offset-4";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-black tracking-tight">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed md:text-base">{children}</div>
    </section>
  );
}

function Part({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-20 space-y-2 pt-2">
      <h3 className="text-base font-black md:text-lg">{title}</h3>
      {children}
    </div>
  );
}

function Rows({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-[color:var(--ring)]/30">
          {head.map((name) => (
            <th key={name} scope="col" className="py-2 pr-4 font-bold">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name} className="border-b border-[color:var(--ring)]/12 align-top">
            <th scope="row" className="w-[42%] break-words py-2 pr-4 font-bold">
              {name}
            </th>
            <td className="break-words py-2">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 시행일 전 맨 위에 보이는 예고 */
function ChangeNotice({ day }: { day: string }) {
  return (
    <section aria-labelledby="privacy-changes" className={`space-y-2 ${BOX}`}>
      <h2 id="privacy-changes" className="text-base font-black">
        바뀌는 내용 ({koreanDateText(day)}부터)
      </h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>로그인하지 않아도 리스트를 공유하는 링크를 만들 수 있습니다.</li>
        <li>
          짧은 공유 링크를 만들면 리스트 이름과 장소 목록을 서버에 저장합니다. 누가 만들었는지는 저장하지 않고, 1년 동안
          아무도 열지 않으면 지웁니다.
        </li>
        <li>방문·공유 숫자를 하루 합계로만 셉니다. 쿠키, IP 주소, 기기 정보, 회원번호는 저장하지 않습니다.</li>
        <li>
          구글 애널리틱스는 분석을 허용한 브라우저에서만 씁니다. 허용하면 분석 쿠키가 생기고 방문 정보가 미국의 Google
          LLC로 옮겨집니다. 허용하지 않아도 모든 기능을 똑같이 쓸 수 있습니다.
        </li>
      </ul>
      <a href={PREVIEW_HASH} className={LINK}>
        바뀐 뒤의 방침 전문 보기
      </a>
    </section>
  );
}

/** 시행일 전에 새 방침을 미리 볼 때 맨 위에 보이는 안내 */
function PreviewNote({ day }: { day: string }) {
  return (
    <div className={`space-y-1 ${BOX}`}>
      <p className="font-bold">{koreanDateText(day)}부터 적용하는 새 방침입니다. 그 전까지는 지금 방침을 따릅니다.</p>
      <a href="#" className={LINK}>
        지금 적용 중인 방침 보기
      </a>
    </div>
  );
}

export default function PrivacyBody({
  operatorName,
  contact,
  draft,
  initial,
}: {
  operatorName: string;
  contact: string;
  draft: boolean;
  /** 빌드한 날 기준으로 고른 방침. 서버 HTML과 첫 그림이 같아야 해서 받는다. */
  initial: PrivacyVersion;
}) {
  const version = useSyncExternalStore(subscribeNothing, readVersion, () => initial);
  const preview = useSyncExternalStore(subscribeHash, readPreview, readPreviewOnServer);
  const v2From = features.privacyV2From();
  // 예고하는 동안의 시행일. 예고가 아니면 null
  const noticeDay = version === "notice" ? v2From : null;
  const v2 = version === "v2" || (noticeDay !== null && preview);
  const startDay = v2 && v2From ? v2From : V1_FROM;

  return (
    <article className="container max-w-2xl space-y-10 py-8 md:py-12">
      <header className="space-y-3">
        <h1 className="text-[28px] font-black leading-tight tracking-tight md:text-4xl">개인정보 처리방침</h1>
        {draft && (
          <p className="rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 text-sm font-bold leading-relaxed">
            초안입니다. 아직 시행하지 않으며, [ ] 표시는 공개하기 전에 채웁니다.
          </p>
        )}
        {noticeDay && !preview && <ChangeNotice day={noticeDay} />}
        {noticeDay && preview && <PreviewNote day={noticeDay} />}
        {v2 ? (
          <p className="text-[15px] leading-relaxed md:text-base">
            고덕링크는 로그인한 이용자의 리스트를 저장하고, 리스트를 공유하는 데 필요한 정보만 처리합니다. 로그인하지 않으면
            리스트는 이용자의 기기에만 저장됩니다. 리스트를 공유하는 링크는 로그인하지 않아도 만들 수 있고, 링크를 가진
            사람은 누구나 리스트 이름과 담은 장소를 볼 수 있습니다.
          </p>
        ) : (
          <p className="text-[15px] leading-relaxed md:text-base">
            고덕링크는 로그인한 이용자의 리스트를 저장하는 데 필요한 정보만 처리합니다. 로그인하지 않으면 리스트는 이용자의
            기기에만 저장됩니다. 리스트를 공유하는 링크를 만들려면 로그인해야 합니다. 공유 링크에는 리스트 이름과 담은
            장소가 주소에 들어 있어서 링크를 가진 사람은 누구나 볼 수 있고, 링크를 열 때 그 주소가 사이트를 운영하는
            서버로 전송됩니다.
          </p>
        )}
      </header>

      <Section title="1. 처리하는 정보와 목적">
        <Rows
          head={["항목", "목적"]}
          rows={[
            ["카카오가 준 회원번호, 로그인 방법", "같은 이용자인지 확인"],
            ["리스트 이름, 담은 장소", "여러 기기에서 같은 리스트 보기"],
            ["가입 시각, 마지막 이용 시각", "계정 관리, 오래 쓰지 않은 계정 삭제"],
            ["로그인 상태를 확인하는 값", "로그인 유지"],
            ["리스트를 저장한 횟수", "지나친 요청 막기"],
            ...(v2
              ? ([
                  [
                    "짧은 공유 링크의 리스트 이름, 장소 목록, 만든 때, 마지막으로 연 때",
                    "링크를 연 사람에게 리스트 보여 주기, 오래 열지 않은 링크 지우기",
                  ],
                ] as [string, string][])
              : []),
          ]}
        />
        <p>이름, 이메일, 프로필 사진, 전화번호는 저장하지 않습니다.</p>
        <p>
          이 정보는 이용자가 요청한 리스트 저장 서비스를 제공하는 데 필요해서 처리합니다. 리스트 이름에는 다른 사람의
          이름이나 연락처를 적지 않는 것이 좋습니다.
        </p>
        {v2 && (
          <>
            <Part title="공유 링크">
              <p>
                로그인하지 않아도 리스트를 공유하는 링크를 만들 수 있습니다. 긴 링크에는 리스트 이름과 담은 장소가 주소에
                그대로 들어 있어서 서버에 따로 저장하지 않습니다. 다만 링크를 열 때 그 주소가 사이트를 운영하는 서버로
                전송됩니다.
              </p>
              <p>
                짧은 링크(/s/로 시작하는 주소)를 만들면 리스트 이름과 장소 목록, 만든 때와 마지막으로 연 때만 서버(Cloudflare
                D1)에 저장합니다. 누가 만들었는지는 저장하지 않습니다. 긴 링크든 짧은 링크든 링크를 아는 사람은 누구나 볼 수
                있습니다.
              </p>
            </Part>
            <Part title="방문·공유 숫자">
              <p>
                몇 번 방문하고 공유했는지 알려고 방문, 공유, 받은 링크 열기를 하루 합계로만 셉니다. 숫자에는 들어온 곳의
                종류(인스타그램, 카카오톡, 검색 등)와 그 브라우저가 그날·그달 처음인지만 담깁니다. 쿠키, IP 주소, 기기 정보,
                회원번호는 저장하지 않습니다.
              </p>
              <p>
                같은 브라우저를 하루에 여러 번 세지 않으려고 이용자의 브라우저 저장 공간에 종류별로 마지막으로 센 날짜만
                적어 둡니다. 요청을 받는 Cloudflare는 통신 과정에서 IP 주소를 다루지만 고덕링크는 이를 저장하지 않습니다.
              </p>
            </Part>
            <Part title="구글 애널리틱스">
              <p>
                구글 애널리틱스는 분석을 허용한 브라우저에서만 씁니다. 허용하면 구글이 분석 쿠키(_ga, 60일)를 만들고, 방문한
                화면, 브라우저·기기 정보, IP 주소로 추정한 대략적 위치를 Google LLC(미국)에 보냅니다. 검색어, 리스트 이름,
                장소 목록은 보내지 않습니다. 구글에 보낸 정보는 2개월 동안 보관합니다. 광고 기능은 쓰지 않습니다.
              </p>
              <p>
                허용하지 않아도 모든 기능을 똑같이 쓸 수 있습니다. 허용 여부는 언제든 이 화면의 &lsquo;분석 설정&rsquo;에서
                바꿀 수 있습니다.
              </p>
            </Part>
            <Part title="분석 설정" id="analytics-settings">
              <AnalyticsSettings />
            </Part>
          </>
        )}
      </Section>

      <Section title="2. 보관 기간">
        <ul className="list-disc space-y-1 pl-5">
          <li>탈퇴하면 바로 지웁니다.</li>
          <li>2년 동안 이용하지 않은 계정은 지웁니다.</li>
          {v2 && <li>짧은 공유 링크는 1년 동안 아무도 열지 않으면 지웁니다.</li>}
          {v2 && <li>구글 애널리틱스에 보낸 정보는 2개월 동안 보관합니다.</li>}
          <li>로그인 상태는 마지막으로 연장된 날부터 90일이 지나면 끝납니다.</li>
          <li>
            지운 정보는 데이터베이스 복구용 기록에 최대 7일 동안 남았다가 사라집니다. 이 기록은 장애 복구에만 씁니다.
          </li>
        </ul>
      </Section>

      <Section title="3. 지우는 방법">
        <p>
          내 리스트 화면의 &ldquo;탈퇴하기&rdquo;를 누르면 계정, 리스트, 로그인 상태가 데이터베이스에서 삭제됩니다.
          카카오와의 연결도 함께 끊습니다. 카카오 계정 화면에서 연결을 끊어도 고덕링크의 정보가 삭제됩니다.
        </p>
        {v2 && (
          <p>
            짧은 공유 링크를 지우고 싶으면 그 링크를 아래 연락처로 알려 주세요. 확인하고 지웁니다. 누가 만들었는지 저장하지
            않아서, 탈퇴해도 이미 만든 짧은 링크는 지워지지 않습니다.
          </p>
        )}
      </Section>

      <Section title="4. 다른 곳에 주는지">
        <p>이용자의 정보를 팔거나 다른 회사에 제공하지 않습니다.</p>
      </Section>

      <Section title="5. 맡긴 일과 국외 이전">
        <Rows
          head={["구분", "내용"]}
          rows={[
            ["맡은 회사", "Cloudflare, Inc. (개인정보 담당 연락처: dpo@cloudflare.com)"],
            ["맡긴 일", "사이트 운영, 데이터베이스 보관"],
            ["옮겨지는 항목", "1번 표의 항목, 접속할 때 생기는 IP 주소와 브라우저 정보"],
            ["옮겨지는 나라", "데이터베이스는 아시아·태평양 지역에 있는 Cloudflare 데이터센터, 접속 처리는 미국 등 Cloudflare가 서버를 운영하는 나라"],
            [
              "시기와 방법",
              v2
                ? "로그인하거나 리스트를 저장할 때, 짧은 공유 링크를 만들거나 열 때 암호화된 통신으로 전송"
                : "로그인하거나 리스트를 저장할 때 암호화된 통신으로 전송",
            ],
            ["보관 기간", "2번과 같음"],
            ["근거", "개인정보 보호법 제28조의8 제1항 제3호(계약 이행에 필요한 처리위탁·보관)"],
            [
              "거부하는 방법",
              "로그인하지 않거나 탈퇴하면 됩니다. 이 경우 리스트는 이용자의 기기에만 저장되고 다른 기기에서는 볼 수 없습니다",
            ],
          ]}
        />
        {v2 && (
          <Rows
            head={["구분", "내용"]}
            rows={[
              ["맡은 회사", "Google LLC (개인정보 문의: policies.google.com/privacy 에 있는 문의 방법)"],
              ["맡긴 일", "방문 통계 분석(구글 애널리틱스)"],
              ["옮겨지는 항목", "분석 쿠키에 든 무작위 번호, 방문한 화면, 브라우저·기기 정보, IP 주소로 추정한 대략적 위치"],
              ["옮겨지는 나라", "미국 등 구글이 서버를 운영하는 나라"],
              ["시기와 방법", "분석을 허용한 브라우저에서 화면을 열 때 암호화된 통신으로 전송"],
              ["보관 기간", "2개월(분석 쿠키는 60일)"],
              ["근거", "이용자의 동의(개인정보 보호법 제28조의8 제1항 제1호)"],
              [
                "거부하는 방법",
                "분석을 허용하지 않거나, 허용한 뒤 이 화면의 '분석 설정'에서 끄면 됩니다. 허용하지 않아도 모든 기능을 똑같이 쓸 수 있습니다",
              ],
            ]}
          />
        )}
      </Section>

      <Section title="6. 만 14세 미만">
        <p>
          만 14세 미만은 가입할 수 없습니다. 가입할 때 만 14세 이상인지 확인하며, 생년월일이나 나이는 묻지도 저장하지도
          않습니다. 만 14세 미만이 가입한 것을 알게 되면 그 계정을 바로 지웁니다. 보호자는 아래 연락처로 삭제를 요청할 수
          있습니다.
        </p>
      </Section>

      <Section title="7. 쿠키와 기기에 저장하는 것">
        {v2 ? (
          <p>
            로그인 확인에 꼭 필요한 쿠키와, 분석을 허용한 경우에만 구글 애널리틱스의 분석 쿠키(_ga로 시작, 60일)를 씁니다.
            광고 쿠키는 쓰지 않습니다. 로그인하지 않고 분석도 허용하지 않으면 쿠키를 만들지 않습니다. 브라우저 설정에서
            쿠키를 막을 수 있고, 막으면 로그인할 수 없습니다. 담은 장소, 화면 밝기 같은 설정과 방문·공유 숫자를 마지막으로
            센 날짜는 이용자의 브라우저에 저장하며 브라우저 설정에서 지울 수 있습니다.
          </p>
        ) : (
          <p>
            로그인 확인에 꼭 필요한 쿠키만 씁니다. 광고 쿠키는 쓰지 않습니다. 로그인하지 않으면 이 쿠키도 만들지 않습니다.
            브라우저 설정에서 쿠키를 막을 수 있고, 막으면 로그인할 수 없습니다. 담은 장소, 화면 밝기 같은 설정은 이용자의
            브라우저에 저장하며 브라우저 설정에서 지울 수 있습니다.
          </p>
        )}
      </Section>

      <Section title="8. 이용자의 권리">
        <p>
          내 정보는 내 리스트 화면에서 보고 고치고 지울 수 있습니다. 열람, 정정, 삭제, 처리 정지는 아래 연락처로도 요청할
          수 있습니다. 이때 내 리스트 화면에 보이는 문의용 번호를 함께 알려 주시면 됩니다. 법정대리인이나 위임받은 사람도
          요청할 수 있습니다.
        </p>
      </Section>

      <Section title="9. 안전하게 지키는 방법">
        <p>
          통신을 암호화하고, 로그인 확인 값은 원래 값을 알 수 없게 바꿔 저장합니다. 카카오의 접속 토큰은 저장하지
          않습니다. 데이터베이스에는 운영자만 접근합니다.
        </p>
      </Section>

      <Section title="10. 책임자와 연락처">
        <ul className="list-disc space-y-1 pl-5">
          <li>개인정보 보호책임자: {operatorName || "[ ]"}</li>
          <li>연락처: {contact || "[ ]"}</li>
        </ul>
        <p>
          개인정보 침해에 대한 신고나 상담은 개인정보침해 신고센터(국번 없이 118), 개인정보 분쟁조정위원회(1833-6972)에 할
          수 있습니다.
        </p>
      </Section>

      <Section title="11. 바뀔 때">
        <p>내용이 바뀌면 시행 7일 전에 사이트에 알립니다. 이 방침은 {koreanDateText(startDay)}부터 적용합니다.</p>
      </Section>
    </article>
  );
}
