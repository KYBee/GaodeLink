// 중국 온라인 입국신고서(Arrival Card) 작성 도우미.
// 항공권·숙소 예약 화면에서 읽은 글자(직접 붙여넣거나 브라우저 안 글자 인식 결과)에서
// 입국신고서 칸에 들어갈 값만 골라낸다. 서버로 보내지 않으므로 순수 함수로만 둔다.

export interface ArrivalAirport {
  code: string;
  nameEn: string;
  nameZh: string;
  cityKo: string;
  cityEn: string;
}

export interface ArrivalCardValues {
  entryFlight: string;
  exitFlight: string;
  entryDate: string; // YYYY-MM-DD
  exitDate: string;
  entryAirport: ArrivalAirport | null;
  city: string; // 영어 도시 이름 (입국신고서 목적지 칸은 영어로 고른다)
  hotelName: string;
  address: string;
}

export const EMPTY_VALUES: ArrivalCardValues = {
  entryFlight: "",
  exitFlight: "",
  entryDate: "",
  exitDate: "",
  entryAirport: null,
  city: "",
  hotelName: "",
  address: "",
};

// 한국에서 중국 본토로 가는 노선이 있는 주요 공항.
export const CHINA_AIRPORTS: ArrivalAirport[] = [
  { code: "PVG", nameEn: "Shanghai Pudong International Airport", nameZh: "上海浦东国际机场", cityKo: "상하이", cityEn: "Shanghai" },
  { code: "SHA", nameEn: "Shanghai Hongqiao International Airport", nameZh: "上海虹桥国际机场", cityKo: "상하이", cityEn: "Shanghai" },
  { code: "PEK", nameEn: "Beijing Capital International Airport", nameZh: "北京首都国际机场", cityKo: "베이징", cityEn: "Beijing" },
  { code: "PKX", nameEn: "Beijing Daxing International Airport", nameZh: "北京大兴国际机场", cityKo: "베이징", cityEn: "Beijing" },
  { code: "DLC", nameEn: "Dalian Zhoushuizi International Airport", nameZh: "大连周水子国际机场", cityKo: "다롄", cityEn: "Dalian" },
  { code: "TAO", nameEn: "Qingdao Jiaodong International Airport", nameZh: "青岛胶东国际机场", cityKo: "칭다오", cityEn: "Qingdao" },
  { code: "CAN", nameEn: "Guangzhou Baiyun International Airport", nameZh: "广州白云国际机场", cityKo: "광저우", cityEn: "Guangzhou" },
  { code: "SZX", nameEn: "Shenzhen Bao'an International Airport", nameZh: "深圳宝安国际机场", cityKo: "선전", cityEn: "Shenzhen" },
  { code: "HGH", nameEn: "Hangzhou Xiaoshan International Airport", nameZh: "杭州萧山国际机场", cityKo: "항저우", cityEn: "Hangzhou" },
  { code: "NKG", nameEn: "Nanjing Lukou International Airport", nameZh: "南京禄口国际机场", cityKo: "난징", cityEn: "Nanjing" },
  { code: "TFU", nameEn: "Chengdu Tianfu International Airport", nameZh: "成都天府国际机场", cityKo: "청두", cityEn: "Chengdu" },
  { code: "CTU", nameEn: "Chengdu Shuangliu International Airport", nameZh: "成都双流国际机场", cityKo: "청두", cityEn: "Chengdu" },
  { code: "CKG", nameEn: "Chongqing Jiangbei International Airport", nameZh: "重庆江北国际机场", cityKo: "충칭", cityEn: "Chongqing" },
  { code: "XIY", nameEn: "Xi'an Xianyang International Airport", nameZh: "西安咸阳国际机场", cityKo: "시안", cityEn: "Xi'an" },
  { code: "SHE", nameEn: "Shenyang Taoxian International Airport", nameZh: "沈阳桃仙国际机场", cityKo: "선양", cityEn: "Shenyang" },
  { code: "TSN", nameEn: "Tianjin Binhai International Airport", nameZh: "天津滨海国际机场", cityKo: "톈진", cityEn: "Tianjin" },
  { code: "YNJ", nameEn: "Yanji Chaoyangchuan International Airport", nameZh: "延吉朝阳川国际机场", cityKo: "옌지", cityEn: "Yanji" },
  { code: "CGQ", nameEn: "Changchun Longjia International Airport", nameZh: "长春龙嘉国际机场", cityKo: "창춘", cityEn: "Changchun" },
  { code: "HRB", nameEn: "Harbin Taiping International Airport", nameZh: "哈尔滨太平国际机场", cityKo: "하얼빈", cityEn: "Harbin" },
  { code: "YNT", nameEn: "Yantai Penglai International Airport", nameZh: "烟台蓬莱国际机场", cityKo: "옌타이", cityEn: "Yantai" },
  { code: "WEH", nameEn: "Weihai Dashuibo International Airport", nameZh: "威海大水泊国际机场", cityKo: "웨이하이", cityEn: "Weihai" },
  { code: "TNA", nameEn: "Jinan Yaoqiang International Airport", nameZh: "济南遥墙国际机场", cityKo: "지난", cityEn: "Jinan" },
  { code: "XMN", nameEn: "Xiamen Gaoqi International Airport", nameZh: "厦门高崎国际机场", cityKo: "샤먼", cityEn: "Xiamen" },
  { code: "KMG", nameEn: "Kunming Changshui International Airport", nameZh: "昆明长水国际机场", cityKo: "쿤밍", cityEn: "Kunming" },
  { code: "WUH", nameEn: "Wuhan Tianhe International Airport", nameZh: "武汉天河国际机场", cityKo: "우한", cityEn: "Wuhan" },
  { code: "CSX", nameEn: "Changsha Huanghua International Airport", nameZh: "长沙黄花国际机场", cityKo: "창사", cityEn: "Changsha" },
  { code: "DYG", nameEn: "Zhangjiajie Hehua International Airport", nameZh: "张家界荷花国际机场", cityKo: "장자제", cityEn: "Zhangjiajie" },
  { code: "SYX", nameEn: "Sanya Phoenix International Airport", nameZh: "三亚凤凰国际机场", cityKo: "싼야", cityEn: "Sanya" },
  { code: "HAK", nameEn: "Haikou Meilan International Airport", nameZh: "海口美兰国际机场", cityKo: "하이커우", cityEn: "Haikou" },
  { code: "KWL", nameEn: "Guilin Liangjiang International Airport", nameZh: "桂林两江国际机场", cityKo: "구이린", cityEn: "Guilin" },
];

// 공항 코드 없이 한국어·중국어 이름만 나오는 예약 화면용.
const AIRPORT_ALIASES: Array<[RegExp, string]> = [
  [/푸둥|浦东/, "PVG"],
  [/훙차오|홍차오|虹桥/, "SHA"],
  [/다싱|大兴/, "PKX"],
  [/서우두|首都(国际)?机场/, "PEK"],
  [/저우수이쯔|周水子/, "DLC"],
  [/자오둥|胶东/, "TAO"],
  [/바이윈|白云/, "CAN"],
  [/바오안|宝安/, "SZX"],
  [/샤오산|萧山/, "HGH"],
  [/톈푸|天府/, "TFU"],
  [/솽류|双流/, "CTU"],
  [/셴양|咸阳/, "XIY"],
  [/타오셴|桃仙/, "SHE"],
];

// 한국~중국 노선을 다니는 항공사 코드. 아무 두 글자나 편명으로 잡지 않도록 목록으로 둔다.
const AIRLINES = [
  "KE", "OZ", "7C", "LJ", "TW", "ZE", "BX", "RS", "YP", "RF",
  "MU", "FM", "CA", "ZH", "CZ", "HO", "9C", "SC", "MF", "3U", "HU", "8L", "QW", "NS", "GS", "JD", "G5", "EU", "KN", "DR", "OQ", "PN", "KY", "GJ",
];

const FLIGHT_RE = new RegExp(`(?<![A-Z0-9])(${AIRLINES.join("|")})\\s?-?\\s?(\\d{2,4})(?!\\d)`, "g");

export function extractFlights(text: string): string[] {
  const upper = text.toUpperCase();
  const found: string[] = [];
  for (const match of upper.matchAll(FLIGHT_RE)) {
    const flight = `${match[1]}${match[2]}`;
    if (!found.includes(flight)) found.push(flight);
  }
  return found;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toIso(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

// 연도가 없으면 오늘 이후 가장 가까운 날로 본다.
function withYear(m: number, d: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const thisYear = toIso(year, m, d);
  if (!thisYear) return null;
  return thisYear >= today ? thisYear : toIso(year + 1, m, d);
}

export function extractDates(text: string, today: string): string[] {
  const hits: Array<{ at: number; iso: string }> = [];
  const add = (at: number, iso: string | null) => {
    if (iso) hits.push({ at, iso });
  };
  const taken: Array<[number, number]> = [];
  const free = (start: number, end: number) => taken.every(([s, e]) => end <= s || start >= e);
  const scan = (re: RegExp, toDate: (m: RegExpMatchArray) => string | null) => {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (!free(start, end)) continue;
      taken.push([start, end]);
      add(start, toDate(m));
    }
  };

  scan(/(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?/g, (m) => toIso(+m[1], +m[2], +m[3]));
  scan(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, (m) => withYear(+m[1], +m[2], today));
  scan(/(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?,?\s+(20\d{2})/gi, (m) =>
    toIso(+m[3], MONTHS[m[2].toLowerCase()], +m[1])
  );
  scan(/(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})/gi, (m) =>
    toIso(+m[3], MONTHS[m[1].toLowerCase()], +m[2])
  );
  scan(/(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?!\d)/gi, (m) =>
    withYear(MONTHS[m[1].toLowerCase()], +m[2], today)
  );
  scan(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/g, (m) => withYear(+m[1], +m[2], today));

  const unique: string[] = [];
  for (const { iso } of hits.sort((a, b) => a.at - b.at)) {
    if (!unique.includes(iso)) unique.push(iso);
  }
  return unique;
}

export function findAirport(text: string): ArrivalAirport | null {
  const upper = text.toUpperCase();
  let best: { at: number; airport: ArrivalAirport } | null = null;
  for (const airport of CHINA_AIRPORTS) {
    const at = upper.search(new RegExp(`(?<![A-Z])${airport.code}(?![A-Z])`));
    if (at >= 0 && (!best || at < best.at)) best = { at, airport };
  }
  for (const [re, code] of AIRPORT_ALIASES) {
    const at = text.search(re);
    const airport = CHINA_AIRPORTS.find((a) => a.code === code);
    if (at >= 0 && airport && (!best || at < best.at)) best = { at, airport };
  }
  return best?.airport ?? null;
}

const CITY_NAMES: Array<[RegExp, string]> = CHINA_AIRPORTS.reduce<Array<[RegExp, string]>>((list, a) => {
  if (list.some(([, en]) => en === a.cityEn)) return list;
  const zh = a.nameZh.slice(0, a.cityEn === "Harbin" || a.cityEn === "Zhangjiajie" ? 3 : 2);
  list.push([new RegExp(`${a.cityKo}|${zh}|\\b${a.cityEn.replace("'", "'?")}\\b`, "i"), a.cityEn]);
  return list;
}, []);

export function findCity(text: string): string {
  let best: { at: number; city: string } | null = null;
  for (const [re, city] of CITY_NAMES) {
    const at = text.search(re);
    if (at >= 0 && (!best || at < best.at)) best = { at, city };
  }
  return best?.city ?? "";
}

const HOTEL_RE = /(호텔|모텔|게스트하우스|호스텔|리조트|레지던스|아파트먼트|hotel|hostel|resort|inn\b|suites?\b|residence|apartment|酒店|宾馆|饭店|旅馆|客栈|民宿|公寓)/i;
const LABEL_RE = /^\s*(주소|address|地址|숙소\s*주소|호텔\s*주소)\s*[:：]?\s*/i;
const ZH_ADDRESS_RE = /[一-鿿]{2,}.*(省|市|区|县|路|街|道|号|弄|巷)/;
const EN_ADDRESS_RE = /\b(road|rd|street|st|avenue|ave|lane|district|no\.?\s*\d+|\d+\s*(hao|lu))\b/i;

function cleanLine(line: string): string {
  return line.replace(/\s+/g, " ").replace(/^[\s|>•·\-–:：]+|[\s|•·\-–]+$/g, "").trim();
}

export function findHotelName(lines: string[]): string {
  for (const raw of lines) {
    const line = cleanLine(raw);
    if (!line || LABEL_RE.test(line) || line.length > 80) continue;
    if (/예약|확인|번호|체크|check|booking|confirm/i.test(line)) continue;
    if (HOTEL_RE.test(line)) return line;
  }
  return "";
}

export function findAddress(lines: string[]): string {
  const cleaned = lines.map(cleanLine);
  for (let i = 0; i < cleaned.length; i++) {
    if (!LABEL_RE.test(cleaned[i])) continue;
    const sameLine = cleaned[i].replace(LABEL_RE, "").trim();
    if (sameLine.length >= 6) return sameLine;
    const next = cleaned.slice(i + 1).find((l) => l.length > 0);
    if (next) return next;
  }
  const zh = cleaned.find((l) => ZH_ADDRESS_RE.test(l) && !HOTEL_RE.test(l.replace(/(路|街|号).*/, "")));
  if (zh) return zh;
  const en = cleaned.find((l) => EN_ADDRESS_RE.test(l) && /,/.test(l));
  return en ?? "";
}

export function extractArrivalValues(text: string, today: string): ArrivalCardValues {
  const lines = text.split(/\r?\n/);
  const flights = extractFlights(text);
  const dates = extractDates(text, today);
  const upcoming = dates.filter((d) => d >= today);
  const usable = (upcoming.length > 0 ? upcoming : dates).slice().sort();
  const address = findAddress(lines);
  const airport = findAirport(text);
  return {
    entryFlight: flights[0] ?? "",
    exitFlight: flights.length > 1 ? flights[flights.length - 1] : "",
    entryDate: usable[0] ?? "",
    exitDate: usable.length > 1 ? usable[usable.length - 1] : "",
    entryAirport: airport,
    city: findCity(address) || airport?.cityEn || findCity(text),
    hotelName: findHotelName(lines),
    address,
  };
}

// 무비자 30일은 입국한 날을 1일째로 센다.
export function stayDays(entryDate: string, exitDate: string): number | null {
  if (!entryDate || !exitDate) return null;
  const a = Date.parse(`${entryDate}T00:00:00Z`);
  const b = Date.parse(`${exitDate}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  return Math.round((b - a) / 86_400_000) + 1;
}

export const VISA_FREE_MAX_DAYS = 30;
