// Liga o bot e, quando ele pede (tecla Enter), baixa a versão nova e liga de novo na mesma janela.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UPDATE_CODE } from './keys.js';

const REPO = 'https://github.com/rdgsquel/rdgsquel.git';
const BRANCH = 'claude/whatsapp-sticker-bot-gt3vjr';

export function update(dir) {
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  console.log('[bot] procurando atualização...');
  try {
    if (!existsSync(`${dir}/.git`)) {
      git('init', '-q');
      git('remote', 'add', 'origin', REPO);
    }
    git('fetch', '-q', 'origin', BRANCH);
    let current = '';
    try { current = git('rev-parse', '-q', '--verify', 'HEAD'); } catch { /* primeira vez */ }
    if (current === git('rev-parse', 'FETCH_HEAD')) {
      console.log('[bot] já está na versão mais nova.');
      return false;
    }
    git('reset', '-q', '--hard', 'FETCH_HEAD');
    execFileSync('npm install --silent --no-audit --no-fund', { cwd: dir, stdio: ['ignore', 'inherit', 'inherit'], shell: true });
    console.log('[bot] atualizado ✅');
    return true;
  } catch (e) {
    console.log(`[bot] não consegui atualizar: ${(e.stderr || e.message).toString().trim()}`);
    return false;
  }
}

const runNode = (dir, file) => new Promise((resolve) => {
  spawn(process.execPath, [file], { cwd: dir, stdio: 'inherit' }).on('exit', (code) => resolve(code ?? 1));
});

export async function main(dir) {
  for (;;) {
    await runNode(dir, 'scripts/patch-baileys.js');
    const code = await runNode(dir, 'src/index.js');
    if (code !== UPDATE_CODE) return code;
    update(dir);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(await main(fileURLToPath(new URL('..', import.meta.url))));
}
