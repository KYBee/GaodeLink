// 급할 때 쓰는 중국어: 한국어 문장을 누르면 점원이나 기사에게 보여 줄 중국어가 화면 가득 나온다.
// 표현은 여행 회화 자료와 실제 쓰임을 확인해 골랐다(PR 설명에 출처).
// 고수·맵기 표현은 카드뉴스(content/cardnews/coriander.json, spicy.json)와 같은 말을 쓴다.

export interface Phrase {
  /** 주소에 쓰는 이름. /phrases?p={id} 로 바로 열린다. 바꾸면 이미 나간 링크가 깨진다. */
  id: string;
  ko: string;
  zh: string;
  pinyin: string;
  /** 한글로 적은 읽는 법 */
  read: string;
  /** 보여 줄 때 아래에 작게 붙는 설명 */
  note?: string;
}

export interface PhraseGroup {
  id: string;
  label: string;
  /** 보여 주는 화면 맨 위에 붙는 말. 예: "기사님께 보여 주기" */
  showTo: string;
  phrases: Phrase[];
}

export const PHRASE_GROUPS: PhraseGroup[] = [
  {
    id: "basic",
    label: "기본",
    showTo: "상대방에게 보여 주기",
    phrases: [
      { id: "hello", ko: "안녕하세요", zh: "你好", pinyin: "nǐ hǎo", read: "니하오" },
      { id: "thanks", ko: "감사합니다", zh: "谢谢", pinyin: "xièxie", read: "씨에시에" },
      { id: "sorry", ko: "실례합니다", zh: "不好意思", pinyin: "bù hǎo yìsi", read: "뿌 하오 이쓰", note: "가볍게 사과할 때, 길을 비켜 달라거나 사람을 부를 때 써요" },
      { id: "korean", ko: "저는 한국 사람이에요", zh: "我是韩国人", pinyin: "wǒ shì Hánguó rén", read: "워 스 한궈런" },
      { id: "no-chinese", ko: "중국어를 못해요", zh: "我不会说中文", pinyin: "wǒ bú huì shuō Zhōngwén", read: "워 부후이 슈어 중원" },
      { id: "dont-understand", ko: "못 알아들었어요", zh: "我听不懂", pinyin: "wǒ tīng bu dǒng", read: "워 팅 부 동" },
      { id: "slowly", ko: "천천히 말해 주세요", zh: "请说慢一点", pinyin: "qǐng shuō màn yìdiǎn", read: "칭 슈어 만 이디엔" },
      { id: "say-again", ko: "다시 한번 말해 주세요", zh: "请再说一遍", pinyin: "qǐng zài shuō yí biàn", read: "칭 짜이 슈어 이 비엔" },
      { id: "write-down", ko: "여기에 써 주세요", zh: "请写在这里", pinyin: "qǐng xiě zài zhèlǐ", read: "칭 시에 짜이 쩌리" },
      { id: "translate", ko: "번역 앱에 대고 말해 주세요", zh: "请用手机翻译一下", pinyin: "qǐng yòng shǒujī fānyì yíxià", read: "칭 융 서우지 판이 이샤" },
    ],
  },
  {
    id: "taxi",
    label: "택시",
    showTo: "기사님께 보여 주기",
    phrases: [
      { id: "take-me-here", ko: "여기로 가 주세요", zh: "请带我去这里", pinyin: "qǐng dài wǒ qù zhèlǐ", read: "칭 따이 워 취 쩌리", note: "주소나 가게 이름이 나온 화면을 같이 보여 주세요" },
      { id: "airport", ko: "공항으로 가 주세요", zh: "师傅，去机场", pinyin: "shīfu, qù jīchǎng", read: "스푸, 취 지창" },
      { id: "across-street", ko: "길 건너편에 내려 주세요", zh: "请在马路对面停车", pinyin: "qǐng zài mǎlù duìmiàn tíngchē", read: "칭 짜이 마루 뚜이미엔 팅처" },
      { id: "stop-here", ko: "여기서 세워 주세요", zh: "师傅，请在这里停车", pinyin: "shīfu, qǐng zài zhèlǐ tíngchē", read: "스푸, 칭 짜이 쩌리 팅처", note: "师傅(스푸)는 기사님을 부르는 말이에요" },
      { id: "stop-ahead", ko: "조금 앞에서 세워 주세요", zh: "前面停一下", pinyin: "qiánmiàn tíng yíxià", read: "치엔미엔 팅 이샤" },
      { id: "meter", ko: "미터기 켜 주세요", zh: "请打表", pinyin: "qǐng dǎbiǎo", read: "칭 다뱌오" },
      { id: "trunk", ko: "트렁크 열어 주세요", zh: "请把后备箱打开", pinyin: "qǐng bǎ hòubèixiāng dǎkāi", read: "칭 바 허우뻬이샹 다카이" },
      { id: "drive-slowly", ko: "천천히 가 주세요", zh: "请开慢一点", pinyin: "qǐng kāi màn yìdiǎn", read: "칭 카이 만 이디엔" },
      { id: "tell-me-arrive", ko: "도착하면 알려 주세요", zh: "到了请告诉我", pinyin: "dào le qǐng gàosu wǒ", read: "따오러 칭 까오쑤 워" },
    ],
  },
  {
    id: "food",
    label: "식당",
    showTo: "점원에게 보여 주기",
    phrases: [
      { id: "party-size", ko: "두 명이에요", zh: "两位", pinyin: "liǎng wèi", read: "량 웨이", note: "점원이 몇 분이세요(几位?) 하고 물을 때 써요. 세 명이면 三位(싼 웨이)예요" },
      { id: "menu", ko: "메뉴판 주세요", zh: "请给我菜单", pinyin: "qǐng gěi wǒ càidān", read: "칭 게이 워 차이딴" },
      { id: "this-one", ko: "이거 주세요", zh: "我要这个", pinyin: "wǒ yào zhège", read: "워 야오 쩌거", note: "메뉴나 사진을 손가락으로 가리키면서 보여 주세요" },
      { id: "what-is-this", ko: "이거 뭐예요?", zh: "这是什么？", pinyin: "zhè shì shénme?", read: "쩌 스 선머?" },
      { id: "recommend", ko: "추천 메뉴가 뭐예요?", zh: "有什么推荐的？", pinyin: "yǒu shénme tuījiàn de?", read: "여우 선머 투이지엔 더?" },
      { id: "is-spicy", ko: "이거 매워요?", zh: "这个辣吗？", pinyin: "zhège là ma?", read: "쩌거 라 마?" },
      { id: "not-spicy", ko: "안 맵게 해 주세요", zh: "不要辣", pinyin: "bú yào là", read: "부야오 라" },
      { id: "mild-spicy", ko: "조금만 맵게 해 주세요", zh: "微辣", pinyin: "wēi là", read: "웨이라", note: "쓰촨·후난 식당은 조금 맵게(微辣)도 꽤 매워요" },
      { id: "no-coriander", ko: "고수 빼 주세요", zh: "不要香菜", pinyin: "bú yào xiāngcài", read: "부야오 샹차이" },
      { id: "no-coriander-eat", ko: "저 고수 못 먹어요", zh: "我不吃香菜", pinyin: "wǒ bù chī xiāngcài", read: "워 뿌 츠 샹차이" },
      { id: "no-scallion", ko: "파 빼 주세요", zh: "不要葱", pinyin: "bú yào cōng", read: "부야오 총" },
      { id: "peanut-allergy", ko: "땅콩 알레르기가 있어요", zh: "我对花生过敏", pinyin: "wǒ duì huāshēng guòmǐn", read: "워 뚜이 화성 궈민" },
      { id: "water", ko: "물 한 잔 주세요", zh: "请给我一杯水", pinyin: "qǐng gěi wǒ yì bēi shuǐ", read: "칭 게이 워 이 뻬이 수이" },
      { id: "less-ice-sugar", ko: "얼음 빼고 덜 달게 해 주세요", zh: "去冰，少糖", pinyin: "qù bīng, shǎo táng", read: "취 빙, 사오 탕", note: "밀크티나 음료를 시킬 때 써요" },
      { id: "eat-here", ko: "여기서 먹을게요", zh: "在这里吃", pinyin: "zài zhèlǐ chī", read: "짜이 쩌리 츠" },
      { id: "takeaway", ko: "포장해 주세요", zh: "帮我打包一下", pinyin: "bāng wǒ dǎbāo yíxià", read: "빵 워 다빠오 이샤" },
      { id: "bill", ko: "계산할게요", zh: "买单", pinyin: "mǎidān", read: "마이딴" },
    ],
  },
  {
    id: "shopping",
    label: "쇼핑",
    showTo: "점원에게 보여 주기",
    phrases: [
      { id: "how-much", ko: "이거 얼마예요?", zh: "这个多少钱？", pinyin: "zhège duōshao qián?", read: "쩌거 뚜어사오 치엔?" },
      { id: "too-expensive", ko: "너무 비싸요", zh: "太贵了", pinyin: "tài guì le", read: "타이 꾸이 러" },
      { id: "discount", ko: "좀 깎아 주세요", zh: "便宜一点吧", pinyin: "piányi yìdiǎn ba", read: "피엔이 이디엔 바" },
      { id: "just-looking", ko: "그냥 구경할게요", zh: "我先看看", pinyin: "wǒ xiān kànkan", read: "워 시엔 칸칸" },
      { id: "other-color", ko: "다른 색 있어요?", zh: "有别的颜色吗？", pinyin: "yǒu bié de yánsè ma?", read: "여우 비에더 옌써 마?" },
      { id: "other-size", ko: "다른 사이즈 있어요?", zh: "有别的尺码吗？", pinyin: "yǒu bié de chǐmǎ ma?", read: "여우 비에더 츠마 마?" },
      { id: "this-it", ko: "이걸로 할게요", zh: "就要这个", pinyin: "jiù yào zhège", read: "지우 야오 쩌거" },
      { id: "bag", ko: "봉투 하나 주세요", zh: "给我一个袋子", pinyin: "gěi wǒ yí ge dàizi", read: "게이 워 이거 따이쯔", note: "중국에서는 봉투값을 따로 받는 가게가 많아요" },
    ],
  },
  {
    id: "directions",
    label: "길 찾기",
    showTo: "지나가는 사람에게 보여 주기",
    phrases: [
      { id: "how-to-get", ko: "여기 어떻게 가요?", zh: "这里怎么走？", pinyin: "zhèlǐ zěnme zǒu?", read: "쩌리 쩐머 저우?", note: "지도나 주소가 나온 화면을 같이 보여 주세요" },
      { id: "subway", ko: "지하철역이 어디예요?", zh: "地铁站在哪里？", pinyin: "dìtiě zhàn zài nǎlǐ?", read: "띠티에짠 짜이 나리?" },
      { id: "walkable", ko: "걸어서 갈 수 있어요?", zh: "走路能到吗？", pinyin: "zǒulù néng dào ma?", read: "저우루 넝 따오 마?" },
      { id: "lost", ko: "길을 잃었어요", zh: "我迷路了", pinyin: "wǒ mílù le", read: "워 미루 러" },
    ],
  },
  {
    id: "pay",
    label: "결제",
    showTo: "점원에게 보여 주기",
    phrases: [
      { id: "alipay", ko: "알리페이 돼요?", zh: "可以用支付宝吗？", pinyin: "kěyǐ yòng Zhīfùbǎo ma?", read: "커이 융 즈푸바오 마?" },
      { id: "i-scan", ko: "제가 QR 찍을게요", zh: "我扫你", pinyin: "wǒ sǎo nǐ", read: "워 싸오 니", note: "가게 QR 코드를 제 폰으로 찍어서 결제할 때" },
      { id: "you-scan", ko: "제 결제 코드 찍어 주세요", zh: "你扫我", pinyin: "nǐ sǎo wǒ", read: "니 싸오 워", note: "제 알리페이 결제 코드를 점원이 찍게 할 때" },
      { id: "card", ko: "카드 돼요?", zh: "可以刷卡吗？", pinyin: "kěyǐ shuākǎ ma?", read: "커이 슈아카 마?" },
      { id: "cash", ko: "현금 돼요?", zh: "可以付现金吗？", pinyin: "kěyǐ fù xiànjīn ma?", read: "커이 푸 시엔진 마?" },
      { id: "receipt", ko: "영수증 주세요", zh: "请给我小票", pinyin: "qǐng gěi wǒ xiǎopiào", read: "칭 게이 워 샤오퍄오" },
    ],
  },
  {
    id: "hotel",
    label: "숙소",
    showTo: "프런트 직원에게 보여 주기",
    phrases: [
      { id: "check-in", ko: "체크인할게요", zh: "我要办理入住", pinyin: "wǒ yào bànlǐ rùzhù", read: "워 야오 빤리 루주" },
      { id: "have-booking", ko: "예약했어요", zh: "我有预订", pinyin: "wǒ yǒu yùdìng", read: "워 여우 위딩", note: "예약 내역 화면도 같이 보여 주세요" },
      { id: "check-out", ko: "체크아웃할게요", zh: "我要退房", pinyin: "wǒ yào tuìfáng", read: "워 야오 투이팡" },
      { id: "luggage", ko: "짐 좀 맡길 수 있어요?", zh: "可以寄存行李吗？", pinyin: "kěyǐ jìcún xíngli ma?", read: "커이 지춘 싱리 마?" },
      { id: "wifi", ko: "와이파이 비밀번호가 뭐예요?", zh: "WiFi密码是多少？", pinyin: "WiFi mìmǎ shì duōshao?", read: "와이파이 미마 스 뚜어사오?" },
      { id: "no-hot-water", ko: "뜨거운 물이 안 나와요", zh: "没有热水", pinyin: "méiyǒu rèshuǐ", read: "메이여우 러수이" },
      { id: "lost-room-card", ko: "방 카드키를 잃어버렸어요", zh: "我的房卡丢了", pinyin: "wǒ de fángkǎ diū le", read: "워더 팡카 띠우 러" },
    ],
  },
  {
    id: "toilet",
    label: "화장실",
    showTo: "직원에게 보여 주기",
    phrases: [
      { id: "where-toilet", ko: "화장실이 어디예요?", zh: "洗手间在哪里？", pinyin: "xǐshǒujiān zài nǎlǐ?", read: "시서우지엔 짜이 나리?" },
      { id: "use-toilet", ko: "화장실 좀 써도 될까요?", zh: "可以借用一下洗手间吗？", pinyin: "kěyǐ jièyòng yíxià xǐshǒujiān ma?", read: "커이 지에융 이샤 시서우지엔 마?" },
      { id: "tissue", ko: "휴지 있어요?", zh: "有纸巾吗？", pinyin: "yǒu zhǐjīn ma?", read: "여우 즈진 마?", note: "중국 공중화장실은 휴지가 없는 곳이 많아요" },
    ],
  },
  {
    id: "emergency",
    label: "긴급",
    showTo: "주변 사람에게 보여 주기",
    phrases: [
      { id: "help", ko: "도와주세요!", zh: "请帮帮我！", pinyin: "qǐng bāngbang wǒ!", read: "칭 빵빵 워!" },
      { id: "it-hurts", ko: "여기가 아파요", zh: "我这里疼", pinyin: "wǒ zhèlǐ téng", read: "워 쩌리 텅", note: "이 화면을 보여 주면서 아픈 곳을 손으로 가리키세요" },
      { id: "police", ko: "경찰 불러 주세요", zh: "请帮我报警", pinyin: "qǐng bāng wǒ bàojǐng", read: "칭 빵 워 빠오징", note: "경찰 110 · 구급차 120 · 화재 119" },
      { id: "ambulance", ko: "구급차 불러 주세요", zh: "请帮我叫救护车", pinyin: "qǐng bāng wǒ jiào jiùhùchē", read: "칭 빵 워 쟈오 지우후처" },
      { id: "hospital", ko: "병원에 데려가 주세요", zh: "请带我去医院", pinyin: "qǐng dài wǒ qù yīyuàn", read: "칭 따이 워 취 이위엔" },
      { id: "pharmacy", ko: "약국이 어디예요?", zh: "药店在哪里？", pinyin: "yàodiàn zài nǎlǐ?", read: "야오디엔 짜이 나리?" },
      { id: "lost-passport", ko: "여권을 잃어버렸어요", zh: "我的护照丢了", pinyin: "wǒ de hùzhào diū le", read: "워더 후짜오 띠우 러" },
      { id: "lost-phone", ko: "휴대폰을 잃어버렸어요", zh: "我的手机丢了", pinyin: "wǒ de shǒujī diū le", read: "워더 서우지 띠우 러" },
    ],
  },
];

export const ALL_PHRASES: Phrase[] = PHRASE_GROUPS.flatMap((group) => group.phrases);

export function findPhrase(id: string | null | undefined): (Phrase & { showTo: string }) | undefined {
  if (!id) return undefined;
  for (const group of PHRASE_GROUPS) {
    const phrase = group.phrases.find((item) => item.id === id);
    if (phrase) return { ...phrase, showTo: group.showTo };
  }
  return undefined;
}

export function phrasePath(id?: string): string {
  return id ? `/phrases?p=${encodeURIComponent(id)}` : "/phrases";
}

/** 글자 수에 따라 화면을 꽉 채우는 한자 크기. /show 화면과 같이 쓴다. */
export function bigHanziSize(text: string): string {
  const length = [...text].length;
  if (length <= 2) return "text-[42vw] sm:text-[220px]";
  if (length <= 4) return "text-[22vw] sm:text-[160px]";
  if (length <= 7) return "text-[13vw] sm:text-[110px]";
  return "text-[9vw] sm:text-[72px]";
}

/** 문장 화면용: 긴 문장은 두세 줄로 접히더라도 글자를 크게 둔다. */
export function phraseHanziSize(text: string): string {
  const length = [...text].length;
  if (length <= 2) return "text-[40vw] sm:text-[220px]";
  if (length <= 4) return "text-[21vw] sm:text-[160px]";
  if (length <= 6) return "text-[14.5vw] sm:text-[120px]";
  return "text-[14vw] sm:text-[100px]";
}
