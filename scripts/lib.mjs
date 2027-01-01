// Antibodies are data, never code: a pattern, an explanation and proof that it works.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIELDS = ['id', 'title', 'severity', 'files', 'pattern', 'flags', 'unless', 'why', 'fix', 'examples'];
const LIMITS = { title: 100, why: 300, fix: 300, pattern: 400, unless: 400 };
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'vendor', '.venv', 'venv', '__pycache__', '.next', 'coverage', '.immune', '.ghosts']);

// Runs a regex with a hard time limit, so a slow or hostile pattern cannot hang the editor.
export function match(pattern, flags, text, ms = 150) {
  return vm.runInNewContext(
    `(() => { const r = new RegExp(p, f); const out = []; let m;
      while (out.length < 20 && (m = r.exec(t))) { out.push(m.index); if (m[0] === '') r.lastIndex++; }
      return JSON.stringify(out); })()`,
    { p: pattern, f: [...new Set((flags || '') + 'g')].join(''), t: text }, { timeout: ms });
}
const hits = (a, text) => {
  if (a.unless && JSON.parse(match(a.unless, a.flags, text)).length) return [];
  return JSON.parse(match(a.pattern, a.flags, text));
};

export function validate(a) {
  const errs = [];
  if (!a || typeof a !== 'object' || Array.isArray(a)) return ['not an object'];
  for (const k of Object.keys(a)) if (!FIELDS.includes(k)) errs.push(`unknown field "${k}"`);
  if (!/^[a-z0-9][a-z0-9-]{2,59}$/.test(a.id || '')) errs.push('id must be 3-60 lowercase letters, digits or dashes');
  if (!['warn', 'block'].includes(a.severity)) errs.push('severity must be warn or block');
  for (const k of ['title', 'why', 'fix', 'pattern']) if (typeof a[k] !== 'string' || !a[k].trim()) errs.push(`${k} is required`);
  for (const [k, n] of Object.entries(LIMITS)) if (a[k] !== undefined && (typeof a[k] !== 'string' || a[k].length > n)) errs.push(`${k} must be text of at most ${n} characters`);
  for (const k of ['title', 'why', 'fix']) if (/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]|[<>]{2,}|<\/?[a-z]/i.test(a[k] || '')) errs.push(`${k} must be one line of plain text`);
  if (a.flags !== undefined && !/^[ims]*$/.test(a.flags)) errs.push('flags may only use i, m and s');
  if (!Array.isArray(a.files) || !a.files.length || a.files.some(f => !/^\.[a-z0-9]+$/i.test(f))) errs.push('files must list extensions such as ".js"');
  const bad = a.examples?.bad, good = a.examples?.good;
  if (!Array.isArray(bad) || !bad.length || !Array.isArray(good) || !good.length || [...(bad || []), ...(good || [])].some(e => typeof e !== 'string' || e.length > 2000)) errs.push('examples needs at least one bad and one good snippet');
  if (errs.length) return errs;
  try {
    for (const e of bad) if (!hits(a, e).length) errs.push(`does not catch its own bad example: ${e.slice(0, 60)}`);
    for (const e of good) if (hits(a, e).length) errs.push(`wrongly catches its good example: ${e.slice(0, 60)}`);
    for (const s of ['a', ' ', '0', '(', 'ab ', 'x=']) for (const t of [s.repeat(20000), s.repeat(5000) + '!']) { match(a.pattern, a.flags, t); if (a.unless) match(a.unless, a.flags, t); }
  } catch (e) { errs.push(/timed out/.test(e.message) ? 'pattern is too slow to run safely' : `pattern is not valid: ${e.message}`); }
  return errs;
}

export const projectRoot = (cwd = process.cwd()) => {
  let d = path.resolve(cwd);
  for (;;) {
    if (fs.existsSync(path.join(d, '.immune')) || fs.existsSync(path.join(d, '.git'))) return d;
    const up = path.dirname(d); if (up === d) return path.resolve(cwd); d = up;
  }
};
export const readDir = dir => !fs.existsSync(dir) ? [] : fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().flatMap(f => {
  const p = path.join(dir, f);
  try {
    if (!fs.lstatSync(p).isFile() || fs.statSync(p).size > 20000) throw new Error('not a small regular file');
    return [{ file: p, a: JSON.parse(fs.readFileSync(p, 'utf8')) }];
  } catch (e) { return [{ file: p, a: null, error: e.message }]; }
});
export const sha = a => crypto.createHash('sha256').update(JSON.stringify(a)).digest('hex');

// Built in, then your own, then installed packs. An installed antibody whose content no longer
// matches what a person approved is ignored.
export function load(root) {
  const out = new Map(), skipped = [];
  const put = (list, source, lock) => { for (const { file, a, error } of list) {
    const why = error || validate(a)[0] || (lock && lock[a.id] !== sha(a) && 'changed since it was approved');
    if (why) skipped.push({ file, why }); else if (!out.has(a.id)) out.set(a.id, { ...a, source });
  } };
  put(readDir(path.join(root, '.immune/antibodies')), 'yours');
  put(readDir(path.join(PLUGIN_ROOT, 'antibodies')), 'built in');
  const packs = path.join(root, '.immune/packs');
  let lock = {}; try { lock = JSON.parse(fs.readFileSync(path.join(root, '.immune/lock.json'), 'utf8')); } catch {}
  if (fs.existsSync(packs)) for (const p of fs.readdirSync(packs)) put(readDir(path.join(packs, p)), p, lock[p]?.antibodies || {});
  let off = []; try { off = JSON.parse(fs.readFileSync(path.join(root, '.immune/disabled.json'), 'utf8')); } catch {}
  return { antibodies: [...out.values()].filter(a => !off.includes(a.id)), skipped };
}

export function checkText(text, file, antibodies) {
  const ext = path.extname(file).toLowerCase(), lines = text.split('\n'), found = [];
  for (const a of antibodies) {
    if (!a.files.map(f => f.toLowerCase()).includes(ext)) continue;
    let at; try { at = hits(a, text); } catch { continue; }
    for (const i of at) {
      const line = text.slice(0, i).split('\n').length;
      const near = (lines[line - 2] || '') + '\n' + (lines[line - 1] || '');
      if (!near.includes(`immune-ignore ${a.id}`)) found.push({ a, file, line, text: (lines[line - 1] || '').trim().slice(0, 120) });
    }
  }
  return found;
}

export function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else if (e.isFile() && fs.statSync(p).size < 500000) yield p;
  }
}

// What must not leave the building.
export function leaks(a, root) {
  const text = [a.id, a.title, a.why, a.fix, a.pattern, a.unless, ...a.examples.bad, ...a.examples.good].filter(Boolean).join('\n');
  const hard = [], soft = [];
  for (const [name, re] of [
    ['an email address', /[\w.+-]+@(?!example\.)[\w-]+\.[a-z]{2,}/i],
    ['a web address', /https?:\/\/(?!(?:[\w-]+\.)*example\.(?:com|org|net)|localhost)[\w.-]+/i],
    ['an IP address', /\b(?!127\.0\.0\.1|0\.0\.0\.0)\d{1,3}(?:\.\d{1,3}){3}\b/],
    ['a home folder path', /(?:\/Users\/|\/home\/|C:\\+Users\\+)\w+/i],
    ['something that looks like a key or token', /\b(?:sk|pk|ghp|gho|xox[bp]|AKIA|AIza)[-_A-Za-z0-9]{12,}|-----BEGIN|\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Z])(?=[A-Za-z0-9_-]*[a-z])[A-Za-z0-9_-]{32,}\b/],
  ]) if (re.test(text)) hard.push(name);
  const git = (...x) => { try { return execFileSync('git', ['-C', root, ...x], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  const names = new Set([path.basename(root), git('config', 'user.name'), ...(git('remote', 'get-url', 'origin').match(/[^/:]+(?=\/|\.git$|$)/g) || []).slice(-2)]);
  try { names.add(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).name); } catch {}
  for (const n of names) if (n && n.length > 3 && !['github.com', 'home', 'code'].includes(n) && text.toLowerCase().includes(n.toLowerCase())) hard.push(`your project or account name ("${n}")`);
  // Names you made up, such as chargeAcmeCustomer, are the usual accidental leak.
  const own = new Set(([...a.examples.bad, ...a.examples.good, a.why, a.fix].join('\n').match(/\b(?:[a-z]+(?:[A-Z][a-z0-9]+)+|[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]+)+|[a-z]+(?:_[a-z0-9]+)+)\b/g)) || []);
  if (own.size) for (const f of walk(root)) {
    if (!/\.(m?[jt]sx?|py|rb|go|java|php|cs|rs|kt|swift|vue|svelte|sql)$/i.test(f)) continue;
    const src = fs.readFileSync(f, 'utf8');
    for (const w of own) if (new RegExp(`\\b(?:function|class|const|let|var|def|func|fn|interface|type|struct)\\s+${w}\\b`).test(src)) { soft.push(w); own.delete(w); }
  }
  return { hard, soft };
}
