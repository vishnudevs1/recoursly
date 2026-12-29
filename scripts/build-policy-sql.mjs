// Regenerates public/downloads/recoursly-policies.sql from src/data/policies-research.json.
// Run with: node scripts/build-policy-sql.mjs
import { readFileSync, writeFileSync } from "node:fs";

const records = JSON.parse(readFileSync("src/data/policies-research.json", "utf8"));

const str = (value) => (value === null || value === undefined ? "null" : `'${String(value).replace(/'/g, "''")}'`);
const bool = (value) => (value === null || value === undefined ? "null" : value ? "true" : "false");

const rows = records.map((r) => {
  const values = [
    str(r.slug),
    str(r.coversAgentErrors),
    str(r.coversUnauthorizedAgent),
    str(r.coversMerchantDisputes),
    r.disputeWindowDays === null ? "null" : String(r.disputeWindowDays),
    bool(r.requiresAgentRegistration),
    `array[${r.keyQuotes.map(str).join(", ")}]`,
    str(r.sourceUrl),
    str(r.sourceTitle),
    str(`${r.verifiedOn}T00:00:00Z`),
    str(r.notes),
  ];
  return `    (${values.join(", ")})`;
});

const sql = `-- Recoursly: the 20 researched policies (verified 29 December 2026).
--
-- Each policy was read from the institution's own published terms and the
-- quotes are copied word for word from that document.
--
-- Easy way: open /admin/research in the site and press one button.
-- Manual way: Supabase -> SQL Editor -> New query -> paste this file -> Run.
-- Safe to run more than once. It replaces the policy for these 20
-- institutions and leaves everything else alone.

with researched (slug, covers_agent_errors, covers_unauthorized_agent, covers_merchant_disputes_for_agent_buys, dispute_window_days, requires_agent_registration, key_quotes, source_url, source_title, last_verified_at, notes) as (
  values
${rows.join(",\n")}
)
insert into public.policies as p (
  institution_id, covers_agent_errors, covers_unauthorized_agent,
  covers_merchant_disputes_for_agent_buys, dispute_window_days,
  requires_agent_registration, key_quotes, source_url, source_title,
  last_verified_at, verified, notes
)
select i.id, r.covers_agent_errors::public.coverage_level, r.covers_unauthorized_agent::public.coverage_level,
  r.covers_merchant_disputes_for_agent_buys::public.coverage_level, r.dispute_window_days::integer,
  r.requires_agent_registration::boolean, r.key_quotes, r.source_url, r.source_title,
  r.last_verified_at::timestamptz, true, r.notes
from researched r
join public.institutions i on i.slug = r.slug
on conflict (institution_id) do update set
  covers_agent_errors = excluded.covers_agent_errors,
  covers_unauthorized_agent = excluded.covers_unauthorized_agent,
  covers_merchant_disputes_for_agent_buys = excluded.covers_merchant_disputes_for_agent_buys,
  dispute_window_days = excluded.dispute_window_days,
  requires_agent_registration = excluded.requires_agent_registration,
  key_quotes = excluded.key_quotes,
  source_url = excluded.source_url,
  source_title = excluded.source_title,
  last_verified_at = excluded.last_verified_at,
  verified = true,
  notes = excluded.notes,
  summary = null,
  summary_generated_at = null;
`;
writeFileSync("public/downloads/recoursly-policies.sql", sql);
console.log(`Wrote public/downloads/recoursly-policies.sql (${records.length} policies, ${sql.length} characters)`);
