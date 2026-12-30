// 원본(SOURCE)의 main에 있는 파일을 그대로 가져오되, 이름과 주소만 RENAME대로 바꿔 커밋한다. 원본에서 지운 파일은 여기서도 지운다.
// FORBID에 적은 말이 파일이나 커밋 메시지에 하나라도 남으면 올리지 않고 실패한다.
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const KEEP = ['docs/BLACK-MARKET-Setup.exe', 'docs/.nojekyll'];   // 이 저장소에만 있는 것(.github과 함께)
const { SOURCE, RENAME, FORBID } = process.env; if (!SOURCE || !RENAME || !FORBID) throw new Error('비밀 값이 없습니다');
const rules = JSON.parse(RENAME), forbid = new RegExp(FORBID, 'i');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).trim();
const swap = (s) => rules.reduce((t, [a, b]) => t.split(a).join(b), s);

const src = mkdtempSync(join(tmpdir(), 'src-')), here = process.cwd();
git(here, 'clone', '-q', '--depth', '1', '--branch', 'main', `https://github.com/${SOURCE}.git`, src);
const list = (d) => git(d, '-c', 'core.quotepath=off', 'ls-files').split('\n').filter((f) => f && !f.startsWith('.github/') && !KEEP.includes(f));
const files = list(src), subject = swap(git(src, 'log', '-1', '--format=%s')).replace(/\s*\[skip [^\]]*\]/gi, '').trim();
for (const f of list(here)) rmSync(join(here, f), { force: true });
const bad = forbid.test(subject) ? ['커밋 메시지'] : [];
for (const f of files) {
  const to = join(here, f); cpSync(join(src, f), to, { recursive: true }); const b = readFileSync(to);
  if (!b.includes(0)) { const s = b.toString('utf8'), t = swap(s); if (t !== s) { writeFileSync(to, t); console.log('이름을 바꿈:', f); } }
  if (forbid.test(readFileSync(to, 'utf8')) || forbid.test(f)) bad.push(f);
}
if (bad.length) throw new Error('이름이 남아 있어 올리지 않습니다: ' + bad.join(', '));
git(here, 'add', '-A');
if (!git(here, 'status', '--porcelain')) console.log('바뀐 것 없음');
else {
  git(here, '-c', 'user.name=새벽노크 게임즈', '-c', 'user.email=dawn-knock-games@users.noreply.github.com', 'commit', '-q', '-m', subject);
  git(here, 'push', '-q', 'origin', 'HEAD:main'); console.log('올림:', files.length + '개 파일,', subject);
  appendFileSync(process.env.GITHUB_OUTPUT, 'changed=yes\n');
}
