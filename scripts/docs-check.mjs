#!/usr/bin/env node
// docs-check.mjs — zero-dependency, offline documentation validation.
// Usage: node docs-check.mjs [repo-dir] [--strict] [--json]
// Checks: required community files, README sections, relative links + anchors,
// balanced code fences, placeholders. External URLs are NOT fetched (offline by design).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const asJson = args.includes('--json');
const dir = resolve(args.find((a) => !a.startsWith('--')) || '.');
const findings = [];
const err = (id, msg) => findings.push({ level: 'error', id, msg });
const warn = (id, msg) => findings.push({ level: 'warn', id, msg });
const ok = (id, msg) => findings.push({ level: 'ok', id, msg });

// Required files: README/LICENSE/CHANGELOG are errors; community files are warnings
// (they are the contributor-trust surface, but a docs-only fix should not block a release).
for (const f of ['README.md', 'LICENSE', 'CHANGELOG.md'])
  existsSync(join(dir, f)) ? ok('file', f) : err('file', `${f} missing`);
for (const f of ['CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md'])
  existsSync(join(dir, f)) ? ok('file', f) : warn('file', `${f} missing (contributor trust)`);
if (!existsSync(join(dir, '.github/ISSUE_TEMPLATE')) && !existsSync(join(dir, '.github/ISSUE_TEMPLATE.md')))
  warn('issue-templates', '.github/ISSUE_TEMPLATE missing — bugs arrive without repro/version info');
if (!existsSync(join(dir, '.github/PULL_REQUEST_TEMPLATE.md')) && !existsSync(join(dir, 'PULL_REQUEST_TEMPLATE.md')))
  warn('pr-template', 'PULL_REQUEST_TEMPLATE.md missing');

// Collect markdown (skip node_modules/dist/.git).
const SKIP = new Set(['node_modules', 'dist', '.git', 'coverage']);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(join(d, e.name)))
                  : (e.name.endsWith('.md') ? [join(d, e.name)] : []));
const mdFiles = existsSync(dir) ? walk(dir) : [];
const slug = (h) => h.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');
const anchorsOf = (file) => new Set([...readFileSync(file, 'utf8').matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1])));

let linkCount = 0;
for (const file of mdFiles) {
  const rel = relative(dir, file);
  const text = readFileSync(file, 'utf8');
  const fences = (text.match(/^```/gm) || []).length;
  if (fences % 2) err('fences', `${rel}: unbalanced code fences (${fences})`);
  if (/\b(TODO|FIXME|lorem ipsum|coming soon)\b/i.test(text) && !/CHANGELOG/.test(rel))
    warn('placeholder', `${rel}: placeholder text (TODO/FIXME/lorem/coming soon)`);
  for (const m of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:|data:)/.test(target)) continue; // offline: external not fetched
    linkCount++;
    const [pathPart, anchor] = target.split('#');
    const dest = pathPart ? resolve(dirname(file), decodeURIComponent(pathPart)) : file;
    if (!existsSync(dest)) { err('link', `${rel}: broken relative link -> ${target}`); continue; }
    if (anchor && dest.endsWith('.md') && statSync(dest).isFile() && !anchorsOf(dest).has(decodeURIComponent(anchor).toLowerCase()))
      warn('anchor', `${rel}: anchor #${anchor} not found in ${relative(dir, dest)}`);
  }
}
ok('links', `${linkCount} relative link(s) checked across ${mdFiles.length} markdown file(s), external links skipped (offline)`);

// README sections a user/contributor needs in the first screenful.
const readme = join(dir, 'README.md');
if (existsSync(readme)) {
  const text = readFileSync(readme, 'utf8');
  const checks = [
    ['install', /npm (i|install|add)|yarn add|pnpm add/i, 'install command'],
    ['usage', /^#{1,3}\s*(usage|quick ?start|example|getting started)/im, 'Usage/Quick start section'],
    ['api', /^#{1,3}\s*(api|reference|options)/im, 'API section'],
    ['license', /^#{1,3}\s*license/im, 'License section'],
    ['contributing', /contributing/i, 'Contributing pointer'],
  ];
  for (const [id, re, label] of checks) re.test(text) ? ok(`readme-${id}`, label) : warn(`readme-${id}`, `README: no ${label}`);
  if (text.length < 1200) warn('readme-size', `README is only ${text.length} chars — thin for npm/GitHub conversion`);
}

const errors = findings.filter((f) => f.level === 'error');
const warns = findings.filter((f) => f.level === 'warn');
if (asJson) console.log(JSON.stringify({ dir, strict, errors: errors.length, warnings: warns.length, findings }, null, 2));
else {
  for (const f of findings) console.log(`${f.level === 'error' ? '✗' : f.level === 'warn' ? '!' : '✓'} [${f.id}] ${f.msg}`);
  console.log(`\ndocs-check: ${errors.length} error(s), ${warns.length} warning(s)${strict ? ' (--strict: warnings fail)' : ''}`);
}
process.exit(errors.length || (strict && warns.length) ? 1 : 0);
