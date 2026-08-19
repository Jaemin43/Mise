-- PRD 6/8/11: 측정소 정보(좌표 캐시) + 시간별 실측 이력 저장용 스키마
-- Supabase SQL Editor에서 한 번 실행하면 됩니다.

create table if not exists stations (
  station_name text primary key,
  sido text not null,
  addr text,
  lat double precision not null,
  lng double precision not null,
  updated_at timestamptz not null default now()
);

create table if not exists measurements (
  id bigint generated always as identity primary key,
  station_name text not null,
  sido text,
  measured_at timestamptz not null,
  pm10 numeric,
  pm25 numeric,
  o3 numeric,
  no2 numeric,
  co numeric,
  so2 numeric,
  cai integer,
  cai_grade text,
  created_at timestamptz not null default now(),
  unique (station_name, measured_at)
);

create index if not exists measurements_station_time_idx
  on measurements (station_name, measured_at desc);

create index if not exists measurements_measured_at_idx
  on measurements (measured_at desc);

-- 24시간 지난 이력은 유지하되, 조회 성능을 위해 최신 값만 빠르게 가져오는 뷰
create or replace view latest_measurements as
select distinct on (station_name) *
from measurements
order by station_name, measured_at desc;
