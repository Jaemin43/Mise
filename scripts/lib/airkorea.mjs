// 에어코리아 OpenAPI 공통 헬퍼
// PRD 10번: Encoding키를 그대로 쿼리스트링에 붙여야 함 (encodeURIComponent 재적용 금지)

const MEASURE_BASE = "http://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty";
const STATION_BASE = "http://apis.data.go.kr/B552584/MsrstnInfoInqireSvc/getMsrstnList";

export const SIDO_LIST = [
  "서울", "부산", "대구", "인천", "광주", "대전", "울산",
  "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주", "세종",
];

function requireKey() {
  const key = process.env.AIRKOREA_API_KEY;
  if (!key) throw new Error("AIRKOREA_API_KEY 환경변수가 설정되지 않았습니다.");
  return key;
}

function buildUrl(base, params) {
  const key = requireKey();
  const qs = new URLSearchParams(params).toString();
  // serviceKey(Encoding키)는 이미 인코딩된 값이므로 URLSearchParams를 거치지 않고 직접 붙인다.
  return `${base}?serviceKey=${key}&${qs}`;
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchAirkoreaJsonOnce(url) {
  const res = await fetch(url);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`에어코리아 응답이 JSON이 아닙니다 (status ${res.status}): ${text.slice(0, 300)}`);
  }
  const header = json?.response?.header;
  if (!header || header.resultCode !== "00") {
    throw new Error(`에어코리아 API 오류 (status ${res.status}): ${header?.resultCode} ${header?.resultMsg}`);
  }
  return json.response.body;
}

// 실측 결과 data.go.kr 게이트웨이가 SERVICETIMEOUT_ERROR(504) 등으로 간헐적으로 실패하는 것을 확인해
// 짧은 재시도를 붙여 일시적 오류를 흡수한다 (PRD 8: 크론 잡 안정성).
async function fetchAirkoreaJson(url, retries = 3, backoffMs = 1500) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchAirkoreaJsonOnce(url);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(backoffMs * attempt);
    }
  }
  throw lastErr;
}

export async function fetchSidoMeasurements(sidoName) {
  const url = buildUrl(MEASURE_BASE, {
    returnType: "json",
    numOfRows: "100",
    pageNo: "1",
    sidoName,
    ver: "1.3",
  });
  const body = await fetchAirkoreaJson(url);
  return body.items ?? [];
}

export async function fetchStationListPage(pageNo, numOfRows = 100) {
  const url = buildUrl(STATION_BASE, {
    returnType: "json",
    numOfRows: String(numOfRows),
    pageNo: String(pageNo),
  });
  const body = await fetchAirkoreaJson(url);
  return { items: body.items ?? [], totalCount: body.totalCount ?? 0 };
}

export async function fetchAllStations() {
  const first = await fetchStationListPage(1, 100);
  const all = [...first.items];
  const totalPages = Math.ceil(first.totalCount / 100);
  const failedPages = [];
  for (let page = 2; page <= totalPages; page++) {
    try {
      const { items } = await fetchStationListPage(page, 100);
      all.push(...items);
    } catch (err) {
      failedPages.push(page);
      console.error(`측정소 목록 ${page}페이지 조회 실패: ${err.message}`);
    }
  }
  if (failedPages.length > 0) {
    console.warn(`실패한 페이지: ${failedPages.join(", ")} (재시도 후에도 실패, 다음 실행에서 다시 채워짐)`);
  }
  return all;
}
