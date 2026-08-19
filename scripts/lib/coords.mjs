import proj4 from "proj4";

// 에어코리아 측정소 좌표는 문서에 따라 TM(중부원점) 또는 WGS84로 내려온 사례가 모두 보고되어 있어,
// 값의 크기로 좌표계를 판별한 뒤 필요한 경우에만 변환한다.
const TM_KOREA_CENTRAL = "+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m +no_defs";
const WGS84 = "+proj=longlat +datum=WGS84 +no_defs";

// 남한 대략적 위경도 범위 (제주 포함)
const KOREA_BOUNDS = { minLat: 32, maxLat: 39.5, minLng: 124, maxLng: 132 };

function inKoreaBounds(lat, lng) {
  return (
    lat >= KOREA_BOUNDS.minLat && lat <= KOREA_BOUNDS.maxLat &&
    lng >= KOREA_BOUNDS.minLng && lng <= KOREA_BOUNDS.maxLng
  );
}

// 실측 결과, getMsrstnList 응답은 필드명(dmX/dmY)과 실제 위도/경도 축이 뒤바뀌어 내려온다
// (예: dmX="37.51..." 이 위도, dmY="127.04..." 이 경도). 이름을 신뢰하지 않고
// 남한 위도 범위(약 32~39.5)에 드는 쪽을 위도로 판별해 대응한다.
export function resolveLatLng(dmX, dmY) {
  const a = Number(dmX);
  const b = Number(dmY);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  const looksLikeDegrees = Math.abs(a) < 200 && Math.abs(b) < 200;

  if (looksLikeDegrees) {
    const aIsLat = a >= KOREA_BOUNDS.minLat && a <= KOREA_BOUNDS.maxLat;
    const bIsLat = b >= KOREA_BOUNDS.minLat && b <= KOREA_BOUNDS.maxLat;
    const [lat, lng] = bIsLat && !aIsLat ? [b, a] : [a, b];
    return inKoreaBounds(lat, lng) ? { lat, lng } : null;
  }

  const [convLng, convLat] = proj4(TM_KOREA_CENTRAL, WGS84, [a, b]);
  return inKoreaBounds(convLat, convLng) ? { lat: convLat, lng: convLng } : null;
}
