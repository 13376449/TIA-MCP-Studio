/**
 * TIA MCP Studio - Electron 原生独立桌面窗口主进程
 * 支持两种启动模式：
 * 1) 自举一体化模式（无 --url 参数，直接双击打包 .exe 时自动拉起内嵌控制面服务）
 * 2) 外部连接模式（传入 --url=... 或 TIA_STUDIO_URL，兼容 launchWindow.js）
 */
import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHttpServer } from '../server/httpServer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveExternalUrl() {
  const urlArg = process.argv.find((arg) => arg.startsWith('--url='));
  if (urlArg) {
    return urlArg.slice('--url='.length);
  }
  if (process.env.TIA_STUDIO_URL) {
    return process.env.TIA_STUDIO_URL;
  }
  return null;
}

let mainWindow = null;
let embeddedServerHandle = null;
let shuttingDown = false;

function isSafeExternalUrl(url) {
  return typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'));
}

ipcMain.handle('desktop:open-external', async (_event, url) => {
  if (!isSafeExternalUrl(url)) {
    return { ok: false, error: '仅允许打开 http/https 外部链接' };
  }
  await shell.openExternal(url);
  return { ok: true };
});

async function ensureTargetUrl() {
  const externalUrl = resolveExternalUrl();
  if (externalUrl) {
    return externalUrl;
  }

  const studioRoot = app.getAppPath();
  const resourceRoot = app.isPackaged ? process.resourcesPath : studioRoot;
  const dataDir = app.getPath('userData');

  embeddedServerHandle = await createHttpServer({
    studioRoot,
    resourceRoot,
    dataDir,
    host: '127.0.0.1',
    port: 0
  });
  const info = await embeddedServerHandle.start();
  console.log(`[Electron] 自举内嵌控制面服务已启动: ${info.url}`);
  return info.url;
}

async function stopEmbeddedServer() {
  if (shuttingDown || !embeddedServerHandle) {
    return;
  }
  shuttingDown = true;
  try {
    await embeddedServerHandle.stop();
  } catch (err) {
    console.warn(`[Electron] 关闭内嵌服务异常: ${err?.message || err}`);
  } finally {
    embeddedServerHandle = null;
  }
}

function createMainWindow(targetUrl) {
  const preloadPath = path.join(__dirname, 'preload.js');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    title: 'TIA MCP Studio',
    backgroundColor: '#0b0f17',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0c111a',
      symbolColor: '#cbd5e1',
      height: 42
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.loadURL(targetUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    const targetUrl = await ensureTargetUrl();
    createMainWindow(targetUrl);

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        const url = embeddedServerHandle?.getUrl?.() || (await ensureTargetUrl());
        createMainWindow(url);
      }
    });
  } catch (err) {
    console.error(`[Electron] 启动失败: ${err?.message || err}`);
    await stopEmbeddedServer();
    app.quit();
  }
});

app.on('before-quit', async (event) => {
  if (embeddedServerHandle && !shuttingDown) {
    event.preventDefault();
    await stopEmbeddedServer();
    app.quit();
  }
});

app.on('window-all-closed', async () => {
  await stopEmbeddedServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
