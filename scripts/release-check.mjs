#!/usr/bin/env node
// release-check.mjs — zero-dependency pre-release gate for the mohmad-dev ecosystem.
// Usage: node release-check.mjs [repo-dir] [--strict] [--json] [--tag vX.Y.Z] [--skip-pack]
// Exit 0 = no errors (warnings allowed unless --strict). Exit 1 = errors (or warnings in --strict).
// Offline: never touches the network, never publishes, runs `npm pack --dry-run --ignore-scripts` only.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const asJson = args.includes('--json');
const skipPack = args.includes('--skip-pack');
const tagIdx = args.indexOf('--tag');
const tag = tagIdx >= 0 ? args[tagIdx + 1] : null;
const dir = resolve(args.find((a) => !a.startsWith('--') && a !== tag) || '.');

const findings = [];
const err = (id, msg) => findings.push({ level: 'error', id, msg });
const warn = (id, msg) => findings.push({ level: 'warn', id, msg });
const ok = (id, msg) => findings.push({ level: 'ok', id, msg });

const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const pkgPath = join(dir, 'package.json');
const pkg = readJson(pkgPath);
if (!pkg) { console.error(`release-check: no readable package.json in ${dir}`); process.exit(1); }

// --- identity / metadata ---
if (!pkg.name) err('name', 'package.json: missing "name"'); else ok('name', `name ${pkg.name}`);
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
if (!pkg.version || !SEMVER.test(pkg.version)) err('version', `version "${pkg.version}" is not valid semver`);
else ok('version', `version ${pkg.version}`);
if (tag) {
  const want = tag.replace(/^v/, '');
  if (want !== pkg.version) err('tag', `tag ${tag} != package.json version ${pkg.version}`);
  else ok('tag', `tag ${tag} matches version`);
}
if (!pkg.license) err('license', 'missing "license" in package.json');
if (!existsSync(join(dir, 'LICENSE')) && !existsSync(join(dir, 'LICENSE.md'))) err('license-file', 'LICENSE file missing');
if (!pkg.description || pkg.description.length < 30) warn('description', 'description missing or <30 chars (npm search snippet)');
if (!Array.isArray(pkg.keywords) || pkg.keywords.length < 5) warn('keywords', `keywords: ${pkg.keywords?.length ?? 0} (<5 hurts npm discovery)`);
for (const f of ['repository', 'homepage', 'bugs']) if (!pkg[f]) warn(f, `missing "${f}" in package.json`);
if (!pkg.engines?.node) warn('engines', 'missing engines.node');
if (pkg.private === true) err('private', '"private": true blocks publishing');
if (pkg.name?.startsWith('@') && pkg.publishConfig?.access !== 'public')
  warn('access', 'scoped package without publishConfig.access="public" (publish needs --access public)');
if (pkg.publishConfig?.provenance !== true)
  warn('provenance', 'publishConfig.provenance not true — provenance then depends on the workflow flag');
if (pkg.sideEffects === undefined) warn('sideEffects', 'sideEffects not declared (bundlers cannot tree-shake safely)');
if (!Array.isArray(pkg.files) || pkg.files.length === 0) warn('files', 'no "files" whitelist — tarball may ship src/tests');
for (const s of ['test', 'build']) if (!pkg.scripts?.[s]) warn(`script-${s}`, `no "${s}" script`);
if (!pkg.scripts?.typecheck) warn('script-typecheck', 'no "typecheck" script');
if (!pkg.scripts?.prepublishOnly && !pkg.scripts?.prepack) warn('prepublish', 'no prepublishOnly/prepack guard');

// --- dependencies ---
const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}), ...(pkg.peerDependencies || {}) };
for (const [name, spec] of Object.entries(deps))
  if (/^(file:|link:|workspace:)/.test(String(spec))) err('local-dep', `${name}: "${spec}" is a local-path dependency — not publishable`);
const runtimeDeps = Object.keys(pkg.dependencies || {});
if (runtimeDeps.length && (pkg.keywords || []).some((k) => /zero[- ]dep/i.test(k)))
  err('zero-dep-claim', `claims zero-dependency but has runtime deps: ${runtimeDeps.join(', ')}`);
else ok('deps', runtimeDeps.length ? `runtime deps: ${runtimeDeps.join(', ')}` : 'zero runtime dependencies');

// --- lockfile agreement ---
const lock = readJson(join(dir, 'package-lock.json'));
if (!lock) warn('lockfile', 'no package-lock.json (npm ci in CI will fail)');
else {
  if (lock.name && lock.name !== pkg.name) err('lock-name', `lockfile name ${lock.name} != ${pkg.name}`);
  if (lock.version && lock.version !== pkg.version) err('lock-version', `lockfile version ${lock.version} != ${pkg.version} (run npm install --package-lock-only)`);
  else ok('lockfile', 'lockfile name/version agree');
}

// --- CHANGELOG ---
const changelog = ['CHANGELOG.md', 'CHANGELOG'].map((f) => join(dir, f)).find(existsSync);
if (!changelog) err('changelog', 'CHANGELOG.md missing');
else {
  const text = readFileSync(changelog, 'utf8');
  const hasVersion = new RegExp(`^#{1,3}\\s*\\[?v?${pkg.version.replace(/\./g, '\\.')}\\]?`, 'm').test(text);
  const hasUnreleased = /^#{1,3}\s*\[?Unreleased\]?/im.test(text);
  if (hasVersion) ok('changelog', `CHANGELOG has a ${pkg.version} section`);
  else if (hasUnreleased && !strict) warn('changelog', `CHANGELOG only has Unreleased — rename it to ${pkg.version} before tagging`);
  else err('changelog', `CHANGELOG has no ${pkg.version} section${strict ? ' (--strict)' : ''}`);
  // Claims about infra that must be true on main before release (learned 2026-12-29).
  if (/trusted publishing|provenance/i.test(text.split(/^#{1,3}\s/m)[1] || ''))
    warn('changelog-claims', 'latest CHANGELOG section mentions provenance/trusted publishing — verify it is true on main, not only in a pending patch');
}
if (!existsSync(join(dir, 'README.md'))) err('readme', 'README.md missing');

// --- exports / entry points exist on disk ---
const targets = new Set();
const collect = (v) => {
  if (typeof v === 'string') { if (v.startsWith('./')) targets.add(v.slice(2)); }
  else if (v && typeof v === 'object') Object.values(v).forEach(collect);
};
collect(pkg.exports); collect(pkg.main); collect(pkg.module); collect(pkg.types); collect(pkg.bin);
targets.delete('package.json');
if (!pkg.exports && !pkg.main) err('entry', 'neither "exports" nor "main" declared');
let missing = 0;
for (const t of targets) {
  if (t.includes('*')) continue; // subpath patterns: checked by pack step only
  if (!existsSync(join(dir, t))) { err('exports-target', `entry target missing on disk: ${t} (build first?)`); missing++; }
}
if (targets.size && !missing) ok('exports', `${targets.size} entry target(s) exist on disk`);
const exportText = JSON.stringify(pkg.exports || {});
if (pkg.exports && !exportText.includes('"types"') && !pkg.types) warn('types', 'exports has no "types" condition and no top-level "types"');

// --- VERSION constant drift (shipproof 1.4.1 CLI said 1.4.0) ---
const scanDirs = ['src', 'lib'].map((d) => join(dir, d)).filter((d) => existsSync(d) && statSync(d).isDirectory());
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
for (const d of scanDirs) for (const f of walk(d).filter((f) => /\.(ts|js|mjs|cjs)$/.test(f))) {
  const m = readFileSync(f, 'utf8').match(/(?:VERSION|version)\s*[:=]\s*['"](\d+\.\d+\.\d+)['"]/);
  if (m && m[1] !== pkg.version) err('version-drift', `${relative(dir, f)} hardcodes version ${m[1]} != ${pkg.version} — read it from package.json`);
}

// --- npm pack dry-run ---
if (!skipPack) {
  try {
    const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const pack = JSON.parse(out.slice(out.indexOf('[')))[0];
    const files = (pack.files || []).map((f) => f.path);
    ok('pack', `tarball: ${files.length} files, ${(pack.size / 1024).toFixed(1)} kB packed, ${(pack.unpackedSize / 1024).toFixed(1)} kB unpacked`);
    for (const must of ['package.json', 'README.md', 'LICENSE'])
      if (!files.some((f) => f === must || f.startsWith(must + '.'))) err('pack-missing', `${must} not in tarball`);
    for (const t of targets) if (!t.includes('*') && !files.includes(t)) err('pack-exports', `entry target not in tarball: ${t}`);
    const junk = files.filter((f) => /(^|\/)(\.env|.*\.pem|.*\.key|id_rsa)/.test(f) || /^(src|tests?|examples?|node_modules)\//.test(f));
    if (junk.length) err('pack-junk', `tarball ships unwanted files: ${junk.slice(0, 8).join(', ')}${junk.length > 8 ? '…' : ''}`);
    if (files.length > 200) warn('pack-count', `${files.length} files in tarball (>200 — check sourcemaps/duplicates)`);
    if (pack.size > 512 * 1024) warn('pack-size', `packed size ${(pack.size / 1024).toFixed(0)} kB (>512 kB)`);
  } catch (e) {
    err('pack', `npm pack --dry-run failed: ${String(e.stderr || e.message).trim().split('\n').slice(-2).join(' ')}`);
  }
}

// --- report ---
const errors = findings.filter((f) => f.level === 'error');
const warns = findings.filter((f) => f.level === 'warn');
if (asJson) console.log(JSON.stringify({ dir, name: pkg.name, version: pkg.version, strict, errors: errors.length, warnings: warns.length, findings }, null, 2));
else {
  for (const f of findings) console.log(`${f.level === 'error' ? '✗' : f.level === 'warn' ? '!' : '✓'} [${f.id}] ${f.msg}`);
  console.log(`\n${pkg.name}@${pkg.version}: ${errors.length} error(s), ${warns.length} warning(s)${strict ? ' (--strict: warnings fail)' : ''}`);
}
process.exit(errors.length || (strict && warns.length) ? 1 : 0);
