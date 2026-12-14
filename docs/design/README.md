# 고덕링크 디자인 시안 (A안 확정)

- 2026-12-13에 디자인 캔버스에서 내보낸 사본이다. 원본: https://claude.ai/artifact/YcUqsS2HiTdd1QZa1YDFqJ
- KYBee가 **A안(따뜻한 종이) + 야간 모드**를 골랐다. B안은 참고용으로만 남긴다.
- 화면 내용(장소 수, 문구)은 예시다. 실제 데이터와 다를 수 있다.
- 구현 상태는 2026-12-13 기준이고, 코드를 열어 다시 확인하고 쓴다.

## 폴더

- `index.html`: 모든 화면을 한 번에 보는 페이지. 브라우저로 연다.
- `png/`: 화면별 그림.
- `screens/`: 화면별 HTML. 스타일이 전부 인라인이라 크기·색·간격 값을 그대로 읽을 수 있다.
- `img/`: 안내 화면에 쓴 고덕지도 앱 캡처.
- `canvas-layout.json`: 캔버스에서의 배치(제목, 위치). 구현에는 필요 없다.

## 색

| 용도 | 밝은 화면 | 어두운 화면 |
|---|---|---|
| 배경 | `#f7f2ea` | `#17130f` |
| 카드 | `#fffaf3` | `#221c17` |
| 글자 | `#1f1a17` | `#f3ece2` |
| 흐린 글자 | `#6b6158` | `#b3a798` |
| 주 버튼 | `#c2410c` (글자 흰색) | 같음 |
| 강조 글자 | `#9a3412` | 코드의 `--accent-text` 참고 |

코드에서는 `src/app/globals.css`의 CSS 변수로 들어가 있다.

## 글꼴과 모양

- 한글: Noto Sans KR. 한자: Noto Sans SC(`.zh` 클래스).
- 한자 이름을 가장 크게 쓴다. 한글 이름은 그 아래에 작게.
- 누르는 요소는 높이 44px 이상. 주 버튼은 52px 안팎.
- 카드는 둥근 모서리 18~20px, 옅은 테두리.
- 모바일 장소 상세는 주 버튼을 화면 아래에 고정한다.

## 화면 목록

### 모바일 (390×844)

| 화면 | 파일 | 구현 상태 |
|---|---|---|
| 홈 | [`A-Home.html`](screens/A-Home.html) · [그림](png/A-Home.png) | 미구현. 지금 홈은 옛 디자인 |
| 도시 | [`A-City.html`](screens/A-City.html) · [그림](png/A-City.png) | 미구현 |
| 장소 목록 | [`A-List.html`](screens/A-List.html) · [그림](png/A-List.png) | 카드만 반영됨(PlaceCard). 상단 탭 구성은 미반영 |
| 검색 결과 | [`A-Search.html`](screens/A-Search.html) · [그림](png/A-Search.png) | 미구현 |
| 장소 상세 | [`A-Place.html`](screens/A-Place.html) · [그림](png/A-Place.png) | 반영됨(PlaceDetail, 하단 고정 버튼) |
| 내 리스트 | [`A-MyList.html`](screens/A-MyList.html) · [그림](png/A-MyList.png) | 반영됨(/list) |
| 보여주기 | [`A-Show.html`](screens/A-Show.html) · [그림](png/A-Show.png) | 반영됨(/show) |
| 고덕지도 버튼 안내 | [`A-Guide.html`](screens/A-Guide.html) · [그림](png/A-Guide.png) | 반영됨(/guide). 실제 페이지가 시안보다 내용이 많음 |
| 묶음 페이지 | [`A-Bundle.html`](screens/A-Bundle.html) · [그림](png/A-Bundle.png) | 미구현 |
| 블로그 목록 | [`A-BlogList.html`](screens/A-BlogList.html) · [그림](png/A-BlogList.png) | PR #16에서 기본형 구현 |
| 블로그 글 | [`A-Blog.html`](screens/A-Blog.html) · [그림](png/A-Blog.png) | PR #16에서 기본형 구현. 기본 정보 표는 미반영 |
| 야간 목록 | [`A-Dark-List.html`](screens/A-Dark-List.html) · [그림](png/A-Dark-List.png) | 반영됨(야간 모드) |
| 야간 장소 상세 | [`A-Dark-Place.html`](screens/A-Dark-Place.html) · [그림](png/A-Dark-Place.png) | 반영됨(야간 모드) |

### 웹 (1280 폭)

| 화면 | 파일 | 구현 상태 |
|---|---|---|
| 웹 홈 | [`A-Web-Home.html`](screens/A-Web-Home.html) · [그림](png/A-Web-Home.png) | 미구현 |
| 웹 목록 | [`A-Web-List.html`](screens/A-Web-List.html) · [그림](png/A-Web-List.png) | 미구현(카드만 반영) |
| 웹 장소 상세 | [`A-Web-Place.html`](screens/A-Web-Place.html) · [그림](png/A-Web-Place.png) | 일부 반영. PC용 QR은 미구현 |
| 웹 내 리스트 | [`A-Web-MyList.html`](screens/A-Web-MyList.html) · [그림](png/A-Web-MyList.png) | 일부 반영 |
| 웹 묶음 페이지 | [`A-Web-Bundle.html`](screens/A-Web-Bundle.html) · [그림](png/A-Web-Bundle.png) | 미구현 |
| 웹 블로그 목록 | [`A-Web-BlogList.html`](screens/A-Web-BlogList.html) · [그림](png/A-Web-BlogList.png) | PR #16에서 기본형 구현 |
| 웹 블로그 글 | [`A-Web-Blog.html`](screens/A-Web-Blog.html) · [그림](png/A-Web-Blog.png) | PR #16에서 기본형 구현 |

### 카드뉴스 (1080×1350)

| 화면 | 파일 | 구현 상태 |
|---|---|---|
| 카드뉴스 표지 | [`A-Card.html`](screens/A-Card.html) · [그림](png/A-Card.png) | 미제작. 실제 사진으로 시안 만들 차례 |
| 카드뉴스 안쪽 장 | [`A-CardInner.html`](screens/A-CardInner.html) · [그림](png/A-CardInner.png) | 미제작 |

### B안 (선택 안 함, 참고용)

| 화면 | 파일 | 구현 상태 |
|---|---|---|
| B안 목록 | [`B-List.html`](screens/B-List.html) · [그림](png/B-List.png) | 쓰지 않음 |
| B안 카드뉴스 표지 | [`B-Card.html`](screens/B-Card.html) · [그림](png/B-Card.png) | 쓰지 않음 |

## 옮길 때 순서 (제안)

1. 홈, 도시, 검색 결과 (모바일 → 웹)
2. 묶음 페이지 (확인된 장소만 싣는다)
3. 블로그 글의 기본 정보 표
4. 웹 장소 상세의 PC용 QR
5. 카드뉴스 표지와 안쪽 장 (실제 사진 사용)
