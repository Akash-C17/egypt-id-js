#!/usr/bin/env node
// triage-suggest.mjs — deterministic, dry-run issue triage suggestions (no API, no writes).
// Usage: echo '{"title":"...","body":"...","authorAssociation":"NONE"}' | node triage-suggest.mjs
//        node triage-suggest.mjs --title "crash on parse" --body "..." [--json]
// A human (or the pre-approved routine contributor handling, in English) applies the result.
// Rules are intentionally boring and explainable: every suggestion carries its reason.
const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };

async function readInput() {
  if (flag('--title') || flag('--body'))
    return { title: flag('--title') || '', body: flag('--body') || '', authorAssociation: flag('--association') || '' };
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  return raw.trim() ? JSON.parse(raw) : {};
}

const { title = '', body = '', authorAssociation = '' } = await readInput();
const text = `${title}\n${body}`.toLowerCase();
const labels = [];
const add = (label, why) => { if (!labels.some((l) => l.label === label)) labels.push({ label, why }); };

// Security first: never let a vuln report sit in the normal queue.
if (/\b(security|vulnerab|exploit|xss|injection|prototype pollution|redos|CVE-\d)/.test(text))
  add('security', 'security keyword — route to SECURITY.md private reporting, do not discuss details publicly');
if (/\b(bug|crash|error|fails?|broken|regression|throws?|exception|wrong result)\b/.test(text)) add('bug', 'failure language');
if (/\b(feature|request|support for|add|please add|would be nice|enhancement)\b/.test(text)) add('enhancement', 'feature language');
if (/\b(docs?|readme|typo|example|documentation)\b/.test(text)) add('documentation', 'docs language');
if (/\b(question|how (do|to)|help|usage)\b/.test(text)) add('question', 'question language');
if (/\b(arabic|rtl|bidi|tashkeel|diacritic|arabic-indic)\b/.test(text)) add('arabic', 'Arabic/RTL domain');
if (/\b(egypt|national id|governorate|birth ?date)\b/.test(text)) add('egypt-id', 'Egyptian ID domain');
if (/\b(typescript|types?|\.d\.ts|tsconfig)\b/.test(text)) add('types', 'TypeScript surface');
if (/\b(performance|slow|benchmark|memory|bundle size)\b/.test(text)) add('performance', 'performance language');
if (authorAssociation === 'FIRST_TIME_CONTRIBUTOR' || authorAssociation === 'NONE')
  add('first-time', 'new contributor — reply fast, offer a small scoped next step');
if (!labels.some((l) => ['bug', 'enhancement', 'documentation', 'question', 'security'].includes(l.label)))
  add('needs-triage', 'no type signal — human classification needed');

// Completeness: a bug without repro/version costs a round-trip.
const missing = [];
if (labels.some((l) => l.label === 'bug')) {
  if (!/```/.test(body)) missing.push('reproduction code block');
  if (!/\b\d+\.\d+\.\d+\b/.test(body)) missing.push('package version');
  if (!/node(\.js)?\s*v?\d+/i.test(body)) missing.push('Node version');
}
if (missing.length) add('needs-info', `missing: ${missing.join(', ')}`);

// Priority + first-response target (calendar days; maintainer is a student — honest SLAs).
let priority = 'P2', sla = 'first response ≤ 3 days';
if (labels.some((l) => l.label === 'security')) { priority = 'P0'; sla = 'acknowledge ≤ 24h, private channel'; }
else if (/\b(regression|data loss|crash|broken in \d+\.\d+)/.test(text)) { priority = 'P1'; sla = 'first response ≤ 48h'; }
else if (labels.some((l) => l.label === 'question' || l.label === 'documentation')) { priority = 'P3'; sla = 'first response ≤ 7 days'; }

const result = { title, labels, priority, sla, missingInfo: missing, dryRun: true };
if (argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`priority ${priority} · ${sla} · (dry-run, nothing applied)`);
  for (const l of labels) console.log(`  ${l.label} — ${l.why}`);
  if (missing.length) console.log(`  ask for: ${missing.join(', ')}`);
}
