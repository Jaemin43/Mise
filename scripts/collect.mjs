// 매시 실행: 시도별 실시간 측정정보를 모아 Supabase measurements 테이블에 적재
// PRD 6/8: 317개 측정소를 개별 호출하지 않고 시도별(17회) 벌크 조회로 트래픽을 아낀다.

import { SIDO_LIST, fetchSidoMeasurements } from "./lib/airkorea.mjs";
import { upsert } from "./lib/supabase.mjs";

const CAI_GRADE_LABEL = { "1": "좋음", "2": "보통", "3": "나쁨", "4": "매우나쁨" };

function toNumber(value) {
  if (value === undefined || value === null || value === "-" || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toIsoKst(dataTime) {
  // 에어코리아 dataTime 예: "2026-08-19 15:00" (KST)
  if (!dataTime || typeof dataTime !== "string") return null;
  const iso = `${dataTime.replace(" ", "T")}:00+09:00`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function mapItem(item, sidoName) {
  const measuredAt = toIsoKst(item.dataTime);
  if (!measuredAt || !item.stationName) return null;
  return {
    station_name: item.stationName,
    sido: sidoName,
    measured_at: measuredAt,
    pm10: toNumber(item.pm10Value),
    pm25: toNumber(item.pm25Value),
    o3: toNumber(item.o3Value),
    no2: toNumber(item.no2Value),
    co: toNumber(item.coValue),
    so2: toNumber(item.so2Value),
    cai: toNumber(item.khaiValue),
    cai_grade: CAI_GRADE_LABEL[item.khaiGrade] ?? null,
  };
}

async function main() {
  const rows = [];
  const errors = [];

  for (const sido of SIDO_LIST) {
    try {
      const items = await fetchSidoMeasurements(sido);
      for (const item of items) {
        const row = mapItem(item, sido);
        if (row) rows.push(row);
      }
    } catch (err) {
      errors.push(`${sido}: ${err.message}`);
    }
  }

  console.log(`수집된 측정값: ${rows.length}건 (시도 ${SIDO_LIST.length}개 중 오류 ${errors.length}건)`);
  if (errors.length > 0) console.error(errors.join("\n"));

  await upsert("measurements", rows, "station_name,measured_at");
  console.log("Supabase 적재 완료");

  if (rows.length === 0) {
    throw new Error("수집된 측정값이 0건입니다. 에어코리아 API 키/응답을 확인하세요.");
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
