// GitHub Actions에서 Supabase REST API로 직접 upsert (PRD 11: 크론은 GitHub Actions, DB는 Supabase)

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} 환경변수가 설정되지 않았습니다.`);
  return value;
}

export async function upsert(table, rows, conflictColumns) {
  if (rows.length === 0) return;
  const url = requireEnv("SUPABASE_URL");
  const key = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  const endpoint = `${url}/rest/v1/${table}?on_conflict=${conflictColumns}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase upsert 실패 (${table}, ${res.status}): ${text.slice(0, 500)}`);
  }
}
