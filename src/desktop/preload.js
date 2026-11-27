/**
 * TIA MCP Studio - Electron 预加载脚本
 * 向渲染进程安全暴露桌面环境标识与外部链接打开能力
 */
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('tiaDesktop', {
  isElectron: true,
  platform: process.platform,
  appVersion: '3.0.0',
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url)
});
