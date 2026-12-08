import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const nodeCmd = process.execPath;
const viteCmd = isWin ? 'npx.cmd' : 'npx';

const backend = spawn(nodeCmd, ['server/index.mjs'], {
  stdio: 'inherit',
});

const frontend = spawn(viteCmd, ['vite'], {
  stdio: 'inherit',
  shell: isWin,
});

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', code => {
  if (code !== null && code !== 0) {
    console.error(`[dev] Backend exited with code ${code}`);
  }
});

frontend.on('exit', code => {
  backend.kill();
  process.exit(code ?? 0);
});
