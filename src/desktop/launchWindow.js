import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHttpServer } from '../server/httpServer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_ROOT = path.resolve(__dirname, '../..');

/**
 * 解析命令行启动参数
 * 支持: --port <n> / --port=<n>, --host <h>, --no-window, --browser-only, --help
 */
export function parseCliArgs(argv = []) {
  const options = {
    port: 0,
    host: '127.0.0.1',
    noWindow: false,
    browserOnly: false,
    help: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--no-window') {
      options.noWindow = true;
    } else if (arg === '--browser-only') {
      options.browserOnly = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--port' && argv[i + 1]) {
      options.port = Number.parseInt(argv[i + 1], 10) || 0;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      options.port = Number.parseInt(arg.slice('--port='.length), 10) || 0;
    } else if (arg === '--host' && argv[i + 1]) {
      options.host = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      options.host = arg.slice('--host='.length);
    }
  }

  return options;
}

/**
 * 检测本机可用的 Electron 可执行文件路径
 * Windows 下优先使用 node_modules/electron/dist/electron.exe，避免 .cmd 弹出黑框闪退
 */
export function findElectronExecutable(studioRoot = STUDIO_ROOT) {
  if (process.platform === 'win32') {
    const directExe = path.join(studioRoot, 'node_modules', 'electron', 'dist', 'electron.exe');
    if (fs.existsSync(directExe)) {
      return directExe;
    }
    const localCmd = path.join(studioRoot, 'node_modules', '.bin', 'electron.cmd');
    if (fs.existsSync(localCmd)) {
      return localCmd;
    }
  } else {
    const localBin = path.join(studioRoot, 'node_modules', '.bin', 'electron');
    if (fs.existsSync(localBin)) {
      return localBin;
    }
  }

  const probeCmd = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(probeCmd, ['electron'], { encoding: 'utf8', windowsHide: true });
  if (res.status === 0 && res.stdout) {
    const firstLine = res.stdout.split(/\r?\n/).find((line) => line.trim());
    if (firstLine && fs.existsSync(firstLine.trim())) {
      return firstLine.trim();
    }
  }

  return null;
}

/**
 * 查找本机支持 --app 独立窗口模式的 Chromium 内核浏览器（仅在 --browser-only 时使用）
 */
export function findAppBrowserExecutable() {
  if (process.platform !== 'win32') {
    for (const cmd of ['microsoft-edge', 'google-chrome', 'chromium']) {
      const res = spawnSync('which', [cmd], { encoding: 'utf8' });
      if (res.status === 0 && res.stdout.trim()) {
        return { name: cmd, path: res.stdout.trim() };
      }
    }
    return null;
  }

  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

  const candidates = [
    { name: 'msedge', path: path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { name: 'msedge', path: path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { name: 'msedge', path: path.join(localAppData, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { name: 'chrome', path: path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { name: 'chrome', path: path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { name: 'chrome', path: path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe') }
  ];

  for (const item of candidates) {
    if (item.path && fs.existsSync(item.path)) {
      return item;
    }
  }

  for (const exe of ['msedge.exe', 'chrome.exe']) {
    const res = spawnSync('where', [exe], { encoding: 'utf8', windowsHide: true });
    if (res.status === 0 && res.stdout) {
      const firstLine = res.stdout.split(/\r?\n/).find((line) => line.trim());
      if (firstLine && fs.existsSync(firstLine.trim())) {
        return { name: exe.replace('.exe', ''), path: firstLine.trim() };
      }
    }
  }

  return null;
}

/**
 * 启动 TIA MCP Studio 控制面服务与独立桌面窗口
 * 默认强制启动 Electron 原生窗口；仅传 --browser-only 时使用 Edge/Chrome --app 窗口
 */
export async function launchStudio(customOptions = {}) {
  const studioRoot = customOptions.studioRoot || STUDIO_ROOT;
  const host = customOptions.host || '127.0.0.1';
  const port = customOptions.port ?? 0;
  const noWindow = Boolean(customOptions.noWindow);
  const browserOnly = Boolean(customOptions.browserOnly);

  const serverHandle = await createHttpServer({
    studioRoot,
    host,
    port
  });

  const info = await serverHandle.start();
  console.log(`[TIA MCP Studio] 控制面服务已启动: ${info.url}`);

  let windowMode = 'headless';
  let childProcess = null;
  let closing = false;

  async function shutdown(signal = 'SIGTERM') {
    if (closing) {
      return;
    }
    closing = true;
    console.log(`\n[TIA MCP Studio] 正在停止服务 (${signal})...`);
    if (childProcess && !childProcess.killed) {
      try {
        childProcess.kill();
      } catch {
        // 忽略子进程退出异常
      }
    }
    await serverHandle.stop();
    console.log('[TIA MCP Studio] 服务已安全关闭。');
  }

  if (!noWindow) {
    if (browserOnly) {
      const browser = findAppBrowserExecutable();
      if (browser) {
        windowMode = `${browser.name}-app`;
        const profileDir = path.join(studioRoot, 'data', 'browser-profile');
        fs.mkdirSync(profileDir, { recursive: true });

        console.log(
          `[TIA MCP Studio] 正在使用 ${browser.name} 独立应用窗口模式打开: ${info.url}`
        );

        const launchedAt = Date.now();
        childProcess = spawn(
          browser.path,
          [
            `--app=${info.url}`,
            `--user-data-dir=${profileDir}`,
            '--no-first-run',
            '--no-default-browser-check',
            '--window-size=1440,900'
          ],
          {
            cwd: studioRoot,
            stdio: 'ignore',
            detached: false
          }
        );

        childProcess.on('exit', async (code) => {
          const aliveMs = Date.now() - launchedAt;
          if (aliveMs < 2500 && code === 0) {
            console.log(
              `[TIA MCP Studio] 桌面窗口已交由现有浏览器实例托管，控制面继续运行于 ${info.url}（按 Ctrl+C 退出）。`
            );
            return;
          }
          await shutdown('WINDOW_CLOSED');
        });
      } else {
        windowMode = 'manual-browser';
        console.warn(
          `[TIA MCP Studio] 未检测到 Edge / Chrome，请手动在浏览器中打开: ${info.url}`
        );
      }
    } else {
      const electronExe = findElectronExecutable(studioRoot);
      if (!electronExe) {
        await shutdown('ELECTRON_MISSING');
        throw new Error(
          '未检测到 Electron 可执行文件（node_modules/electron/dist/electron.exe），请先运行 npm install --save-dev electron，或改用 --browser-only / --no-window。'
        );
      }

      windowMode = 'electron';
      const mainScript = path.join(__dirname, 'electron-main.js');
      console.log(`[TIA MCP Studio] 正在启动 Electron 原生独立桌面窗口 (${electronExe})...`);

      const isCmdWrapper = electronExe.toLowerCase().endsWith('.cmd');
      childProcess = spawn(electronExe, [mainScript, `--url=${info.url}`], {
        cwd: studioRoot,
        stdio: 'ignore',
        shell: isCmdWrapper,
        windowsHide: false,
        env: {
          ...process.env,
          TIA_STUDIO_URL: info.url
        }
      });

      childProcess.on('exit', async () => {
        await shutdown('ELECTRON_CLOSED');
        process.exit(0);
      });
    }
  } else {
    console.log('[TIA MCP Studio] 当前以无头服务模式 (--no-window) 运行。');
  }

  return {
    ...info,
    windowMode,
    serverHandle,
    shutdown
  };
}

function printHelp() {
  console.log(`TIA MCP Studio 启动器

用法:
  node src/desktop/launchWindow.js [选项]

选项:
  --port <端口>      指定本地监听端口（默认随机空闲端口）
  --host <地址>      指定监听地址（默认 127.0.0.1）
  --no-window        仅启动控制面 HTTP 服务，不打开桌面窗口
  --browser-only     使用 Edge/Chrome --app 浏览器窗口替代 Electron 原生窗口
  -h, --help         显示帮助信息
`);
}

const isDirectEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectEntry) {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help) {
    printHelp();
    process.exit(0);
  }

  launchStudio(cli)
    .then((studio) => {
      const handleSignal = async (sig) => {
        await studio.shutdown(sig);
        process.exit(0);
      };
      process.on('SIGINT', () => handleSignal('SIGINT'));
      process.on('SIGTERM', () => handleSignal('SIGTERM'));
    })
    .catch((err) => {
      console.error(`[TIA MCP Studio] 启动失败: ${err.message}`);
      process.exit(1);
    });
}
