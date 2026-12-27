import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { GA_FROM } from "@/lib/ga";
import { formatKoreanDate } from "@/lib/openDate";
import { PRIVACY_OPEN_ITEMS, readPolicyChanges, readPrivacySettings } from "@/lib/privacy";
import { buildPageMetadata } from "@/lib/seo";
import { SHARE_LINKS_FROM } from "@/lib/shareLink";

export const dynamic = "force-static";

const settings = readPrivacySettings(process.env);
const changes = readPolicyChanges(SHARE_LINKS_FROM, GA_FROM);
const startDay = changes.at(-1)?.day ?? "2026-12-23";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "개인정보 처리방침",
    description: "고덕링크가 로그인한 이용자의 어떤 정보를 왜 저장하고 언제 지우는지 적었습니다.",
    path: "/privacy",
  }),
  // 초안이거나 로그인이 꺼져 있는 동안에는 검색에 올리지 않는다.
  ...(settings && PRIVACY_OPEN_ITEMS.length === 0 ? {} : { robots: { index: false, follow: true } }),
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-black tracking-tight">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed md:text-base">{children}</div>
    </section>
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

export default function PrivacyPage() {
  if (!settings) notFound();
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <article className="container max-w-2xl space-y-10 py-8 md:py-12">
        <header className="space-y-3">
          <h1 className="text-[28px] font-black leading-tight tracking-tight md:text-4xl">개인정보 처리방침</h1>
          {PRIVACY_OPEN_ITEMS.length > 0 && (
            <p className="rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 text-sm font-bold leading-relaxed">
              초안입니다. 아직 시행하지 않으며, [ ] 표시는 공개하기 전에 채웁니다.
            </p>
          )}
          {changes.length > 0 && (
            <div className="space-y-2 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 text-sm leading-relaxed">
              <p className="font-bold">바뀌는 내용</p>
              <ul className="list-disc space-y-1 pl-5">
                {changes.map(({ day, text }) => (
                  <li key={day + text}>
                    {formatKoreanDate(day)}부터: {text}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[15px] leading-relaxed md:text-base">
            고덕링크는 리스트를 저장하고 공유하는 데 필요한 정보만 처리합니다. 로그인하지 않으면 담은 리스트는 이용자의 기기에만
            저장됩니다. 공유 링크는 로그인하지 않아도 만들 수 있고, 링크를 가진 사람은 누구나 리스트 이름과 담은 장소를 볼 수
            있습니다. 장소가 주소에 들어 있는 링크를 열면 그 주소가 사이트를 운영하는 서버로 전송됩니다.
          </p>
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
              ...(SHARE_LINKS_FROM
                ? ([["짧은 공유 링크를 만들 때의 리스트 이름과 담은 장소, 마지막으로 연 때", "공유 링크 열기"]] as [string, string][])
                : []),
            ]}
          />
          <p>이름, 이메일, 프로필 사진, 전화번호는 저장하지 않습니다.{SHARE_LINKS_FROM && " 공유 링크를 누가 만들었는지도 저장하지 않습니다."}</p>
          <p>
            이 정보는 이용자가 요청한 리스트 저장 서비스를 제공하는 데 필요해서 처리합니다. 리스트 이름에는 다른 사람의
            이름이나 연락처를 적지 않는 것이 좋습니다.
          </p>
        </Section>

        <Section title="2. 보관 기간">
          <ul className="list-disc space-y-1 pl-5">
            <li>탈퇴하면 바로 지웁니다.</li>
            <li>2년 동안 이용하지 않은 계정은 지웁니다.</li>
            {SHARE_LINKS_FROM && <li>짧은 공유 링크는 1년 넘게 아무도 열지 않으면 지웁니다. 탈퇴해도 이미 만든 공유 링크는 남습니다.</li>}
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
          {SHARE_LINKS_FROM && <p>공유 링크를 지우고 싶으면 그 주소를 아래 연락처로 알려 주시면 지웁니다.</p>}
        </Section>

        <Section title="4. 다른 곳에 주는지">
          <p>이용자의 정보를 팔거나 다른 회사에 제공하지 않습니다. 아래 5번처럼 일을 맡긴 회사가 대신 처리하는 것만 있습니다.</p>
        </Section>

        <Section title="5. 맡긴 일과 국외 이전">
          <Rows
            head={["구분", "내용"]}
            rows={[
              ["맡은 회사", "Cloudflare, Inc. (개인정보 담당 연락처: dpo@cloudflare.com)"],
              ["맡긴 일", "사이트 운영, 데이터베이스 보관"],
              ["옮겨지는 항목", "1번 표의 항목, 접속할 때 생기는 IP 주소와 브라우저 정보"],
              ["옮겨지는 나라", "데이터베이스는 아시아·태평양 지역에 있는 Cloudflare 데이터센터, 접속 처리는 미국 등 Cloudflare가 서버를 운영하는 나라"],
              ["시기와 방법", "사이트를 열거나 로그인하거나 리스트를 저장·공유할 때 암호화된 통신으로 전송"],
              ["보관 기간", "2번과 같음"],
              ["근거", "개인정보 보호법 제28조의8 제1항 제3호(계약 이행에 필요한 처리위탁·보관)"],
              [
                "거부하는 방법",
                "로그인하지 않거나 탈퇴하면 됩니다. 이 경우 리스트는 이용자의 기기에만 저장되고 다른 기기에서는 볼 수 없습니다",
              ],
            ]}
          />
          {GA_FROM && (
            <Rows
              head={["구분", "내용"]}
              rows={[
                ["맡은 회사", "Google LLC (개인정보 담당 연락처: googlekrsupport@google.com)"],
                ["맡긴 일", "방문 통계(구글 애널리틱스)"],
                ["옮겨지는 항목", "통계 쿠키의 무작위 번호, 연 화면의 주소와 시각, 들어온 경로, 브라우저와 기기 종류, 대략의 지역"],
                ["옮겨지는 나라", "미국 등 구글이 서버를 운영하는 나라"],
                ["시기와 방법", `${formatKoreanDate(GA_FROM)}부터 사이트를 열 때 암호화된 통신으로 전송`],
                ["보관 기간", "구글 애널리틱스에 정한 기간(2개월)"],
                ["거부하는 방법", "브라우저에서 쿠키를 막거나 구글이 주는 애널리틱스 차단 부가기능을 씁니다. 막아도 사이트는 그대로 쓸 수 있습니다"],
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
          <p>
            {GA_FROM
              ? `로그인 확인에 필요한 쿠키를 쓰고, ${formatKoreanDate(GA_FROM)}부터 방문 통계를 위한 구글 애널리틱스 쿠키(_ga로 시작, 최대 2년)도 씁니다. `
              : "로그인 확인에 꼭 필요한 쿠키만 씁니다. "}
            광고 쿠키는 쓰지 않습니다. 로그인하지 않으면 로그인 쿠키는 만들지 않습니다. 브라우저 설정에서 쿠키를 막을 수 있고,
            막으면 로그인할 수 없습니다. 담은 장소, 화면 밝기 같은 설정은 이용자의 브라우저에 저장하며 브라우저 설정에서 지울 수
            있습니다.
          </p>
          <p>
            방문, 공유, 공유 링크 열기는 하루 합계와 들어온 곳의 종류(인스타그램, 검색 등)만 셉니다. 누구인지 알 수 있는 값은
            받지도 저장하지도 않습니다. 같은 브라우저를 여러 명으로 세지 않으려고 마지막으로 센 날짜를 이용자의 브라우저에만
            적어 둡니다.
          </p>
          {GA_FROM && (
            <p>구글 애널리틱스에는 리스트 이름, 담은 장소, 검색어를 보내지 않고, 광고에 쓰는 기능은 꺼 둡니다.</p>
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
            <li>개인정보 보호책임자: {settings.operatorName}</li>
            <li>연락처: {settings.contact}</li>
          </ul>
          <p>
            개인정보 침해에 대한 신고나 상담은 개인정보침해 신고센터(국번 없이 118), 개인정보 분쟁조정위원회(1833-6972)에 할
            수 있습니다.
          </p>
        </Section>

        <Section title="11. 바뀔 때">
          <p>내용이 바뀌면 시행 7일 전에 사이트에 알립니다. 이 방침은 {formatKoreanDate(startDay)}부터 적용합니다.</p>
        </Section>
      </article>
    </main>
  );
}
