// 최초 1회(및 주기적) 실행: 측정소 목록 + 좌표를 Supabase stations 테이블에 캐싱
// PRD 6/8: 좌표 변환은 비용이 크니 매번 하지 않고 한 번 변환해 DB에 저장해 재사용한다.

import { fetchAllStations } from "./lib/airkorea.mjs";
import { resolveLatLng } from "./lib/coords.mjs";
import { upsert } from "./lib/supabase.mjs";

function mapStation(item) {
  const latLng = resolveLatLng(item.dmX, item.dmY);
  if (!latLng || !item.stationName) return null;
  return {
    station_name: item.stationName,
    sido: (item.addr ?? "").split(" ")[0] || null,
    addr: item.addr ?? null,
    lat: latLng.lat,
    lng: latLng.lng,
  };
}

async function main() {
  const items = await fetchAllStations();
  console.log(`측정소 원본 ${items.length}건 조회`);

  const rows = [];
  const skipped = [];
  for (const item of items) {
    const row = mapStation(item);
    if (row) rows.push(row);
    else skipped.push(item.stationName ?? "(이름없음)");
  }

  console.log(`좌표 변환 성공 ${rows.length}건, 스킵 ${skipped.length}건`);
  if (skipped.length > 0) console.warn("좌표 변환 실패/범위 밖:", skipped.join(", "));

  await upsert("stations", rows, "station_name");
  console.log("Supabase stations 테이블 적재 완료");

  if (rows.length === 0) {
    throw new Error("변환된 측정소가 0건입니다. dmX/dmY 좌표계 판별 로직을 확인하세요.");
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
