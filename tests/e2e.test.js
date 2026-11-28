import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import * as detector from '../src/detector/index.js';
import { analyzeBlockSource, createUniversalBridge } from '../src/bridge/index.js';
import {
  convertTableData,
  createGatewayController,
  preflightScl,
  preflightSource,
  searchTools
} from '../src/gateway/index.js';
import { createAgentService } from '../src/agent/index.js';
import { createHttpServer } from '../src/server/httpServer.js';
import { createConfigStore } from '../src/server/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');

async function requestJson(baseUrl, pathname, { method = 'GET', body } = {}) {
  const options = {
    method,
    headers: { Accept: 'application/json' }
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${pathname}`, options);
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, headers: res.headers, data };
}

function collectJsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

test('TIA MCP Studio v3.0 全量端到端集成测试（Electron + Agent + Bridge + Gateway + UI）', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-mcp-studio-e2e-v3-'));
  const tempConfigPath = path.join(tempDir, 'studio-config.json');
  const configStore = createConfigStore({
    studioRoot: STUDIO_ROOT,
    configPath: tempConfigPath
  });
  configStore.update({
    snapshotDir: path.join(tempDir, 'snapshots'),
    auditDir: path.join(tempDir, 'audit')
  });

  const bridge = createUniversalBridge({ studioRoot: STUDIO_ROOT });
  const gatewayController = createGatewayController({
    detector,
    bridge,
    configStore,
    studioRoot: STUDIO_ROOT,
    skipHandshake: true
  });
  const agentService = createAgentService({
    dataDir: path.join(tempDir, 'agent'),
    detector,
    bridge,
    gatewayController,
    analyzeBlockSource,
    preflightSource,
    searchTools
  });

  const httpServer = await createHttpServer({
    studioRoot: STUDIO_ROOT,
    configStore,
    detector,
    bridge,
    analyzeBlockSource,
    gatewayController,
    preflightScl,
    preflightSource,
    searchTools,
    convertTableData,
    agentService,
    host: '127.0.0.1',
    port: 0
  });

  const { url: baseUrl } = await httpServer.start();
  t.after(async () => {
    await httpServer.stop();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  await t.test('1. 健康检查、本机 TIA Portal V21 / Openness DLL 探测与能力矩阵', async () => {
    const health = await requestJson(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.accessMode, 'read-only');

    const env = await requestJson(baseUrl, '/api/environment');
    assert.equal(env.status, 200);
    const v21 = env.data.installations.find((item) => item.majorVersion === 21);
    assert.ok(v21, '应探测到本机安装的 TIA Portal V21');
    assert.match(v21.opennessPath, /PublicAPI\\V21\\net48/i);
    assert.equal(v21.dllStatus.complete, true, 'V21 Openness DLL 应完整');

    const caps = await requestJson(baseUrl, '/api/capabilities');
    assert.equal(caps.status, 200);
    assert.ok(caps.data.detectedVersions.includes(21));
    assert.ok(Array.isArray(caps.data.features) && caps.data.features.length > 0);
  });

  await t.test('2. Universal Openness Bridge 实机探测与多版本路由', async () => {
    const bridgeProbe = await requestJson(baseUrl, '/api/bridge/probe', {
      method: 'POST',
      body: { version: '21' }
    });
    assert.equal(bridgeProbe.status, 200);
    assert.equal(bridgeProbe.data.ok, true);
    assert.equal(bridgeProbe.data.probe.tiaPortalTypeAvailable, true);
    assert.match(bridgeProbe.data.probe.baseDllPath, /Siemens\.Engineering\.Base\.dll$/i);

    const r21 = await requestJson(baseUrl, '/api/route/resolve', {
      method: 'POST',
      body: { projectPath: 'D:\\Projects\\Demo\\Line01.ap21' }
    });
    assert.equal(r21.data.matchedVersion, 21);
    assert.equal(r21.data.slotKey, 'v21');

    const r20 = await requestJson(baseUrl, '/api/route/resolve', {
      method: 'POST',
      body: { projectPath: 'D:\\Projects\\Legacy\\Line20.ap20' }
    });
    assert.equal(r20.data.matchedVersion, 20);
    assert.equal(r20.data.slotKey, 'v20');

    const r18 = await requestJson(baseUrl, '/api/route/resolve', {
      method: 'POST',
      body: { projectPath: 'D:\\Projects\\Old\\Station.ap18' }
    });
    assert.equal(r18.data.matchedVersion, 18);
    assert.ok(r18.data.slotKey === 'v17_19' || r18.data.slotKey === 'v16_19');

    const r16 = await requestJson(baseUrl, '/api/route/resolve', {
      method: 'POST',
      body: { projectPath: 'D:\\Projects\\Legacy16\\Line16.ap16' }
    });
    assert.equal(r16.data.matchedVersion, 16);
    assert.equal(r16.data.slotKey, 'v16');
  });

  await t.test('3. 默认 read-only 物理拦截、切换 read-write 预检与高危审批流转', async () => {
    const blockedWrite = await requestJson(baseUrl, '/api/tools/invoke', {
      method: 'POST',
      body: {
        toolName: 'import_scl',
        args: { content: 'FUNCTION_BLOCK "FB_Test"\nEND_FUNCTION_BLOCK' }
      }
    });
    assert.equal(blockedWrite.data.ok, false);
    assert.equal(blockedWrite.data.blocked, true);
    assert.equal(blockedWrite.data.code, 'ACCESS_DENIED');

    const updateRes = await requestJson(baseUrl, '/api/gateway/config', {
      method: 'PUT',
      body: { accessMode: 'read-write' }
    });
    assert.equal(updateRes.data.config.accessMode, 'read-write');

    const badScl = 'FUNCTION_BLOCK "FB_Motor"\n// 中文注释无BOM\nEND_FUNCTION_BLOCK';
    const preflightRes = await requestJson(baseUrl, '/api/tools/preflight', {
      method: 'POST',
      body: { content: badScl, format: 'scl', filePath: 'FB_Motor.scl', hasBom: false, autoFix: true }
    });
    assert.equal(preflightRes.status, 200);
    assert.equal(preflightRes.data.ok, true);
    assert.ok(preflightRes.data.fixedContent.startsWith('\uFEFF'));

    const highRisk = await requestJson(baseUrl, '/api/tools/invoke', {
      method: 'POST',
      body: {
        toolName: 'delete_block',
        args: { blockName: 'FB_Legacy' },
        projectPath: 'D:\\Projects\\Demo\\Line01.ap21'
      }
    });
    assert.equal(highRisk.data.pendingApproval, true);

    const rejectRes = await requestJson(
      baseUrl,
      `/api/approvals/${encodeURIComponent(highRisk.data.approvalId)}/reject`,
      { method: 'POST', body: { reason: 'E2E 拒绝测试' } }
    );
    assert.equal(rejectRes.data.approval.status, 'rejected');

    // 恢复回 read-only 以便后续 Agent 安全拦截验证
    await requestJson(baseUrl, '/api/gateway/config', {
      method: 'PUT',
      body: { accessMode: 'read-only' }
    });
  });

  await t.test('4. AI Agent REST 与 SSE 流式对话（预设、Profile 脱敏、会话、工具调用）', async () => {
    const presets = await requestJson(baseUrl, '/api/agent/presets');
    assert.equal(presets.status, 200);
    assert.ok(presets.data.items.length >= 8);

    // 启动本地 Mock OpenAI SSE 服务端
    let callCount = 0;
    const mockAiServer = http.createServer(async (req, res) => {
      if (req.url?.endsWith('/chat/completions')) {
        callCount += 1;
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache'
        });
        if (callCount === 1) {
          res.write(`data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant', tool_calls: [{ index: 0, id: 'call_e2e_1', type: 'function', function: { name: 'tia_scan_environment', arguments: '{}' } }] } }] })}\n\n`);
          res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] })}\n\n`);
          res.write('data: [DONE]\n\n');
        } else {
          res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '已通过 E2E 探测到 TIA Portal V21。' } }] })}\n\n`);
          res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`);
          res.write('data: [DONE]\n\n');
        }
        res.end();
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise((resolve) => mockAiServer.listen(0, '127.0.0.1', resolve));
    const mockPort = mockAiServer.address().port;
    t.after(() => mockAiServer.close());

    const savedProfile = await requestJson(baseUrl, '/api/agent/profiles', {
      method: 'POST',
      body: {
        id: 'e2e-mock-openai',
        name: 'E2E Mock OpenAI',
        protocol: 'openai',
        baseUrl: `http://127.0.0.1:${mockPort}/v1`,
        apiKey: 'sk-e2e-secret-123456',
        model: 'gpt-4o',
        activate: true
      }
    });
    assert.equal(savedProfile.status, 200);

    const profilesList = await requestJson(baseUrl, '/api/agent/profiles');
    assert.equal(profilesList.status, 200);
    const profiles = profilesList.data.profiles || profilesList.data.items || [];
    const saved = profiles.find((p) => p.id === 'e2e-mock-openai');
    assert.ok(saved);
    assert.equal(saved.hasApiKey, true);
    assert.ok(saved.apiKeyMasked.includes('****'));
    assert.equal(saved.apiKey, undefined, '列表接口不得泄露明文 apiKey');

    const chatRes = await fetch(`${baseUrl}/api/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '请扫描当前博途环境', profileId: 'e2e-mock-openai' })
    });
    assert.equal(chatRes.status, 200);
    const sseText = await chatRes.text();
    assert.match(sseText, /event: tool_start/);
    assert.match(sseText, /tia_scan_environment/);
    assert.match(sseText, /event: tool_result/);
    assert.match(sseText, /event: done/);

    // 回归验证：DELETE /api/agent/profiles/:id 可正常删除保存的模型配置
    const delProfile = await requestJson(baseUrl, '/api/agent/profiles/e2e-mock-openai', {
      method: 'DELETE'
    });
    assert.equal(delProfile.status, 200);
    assert.equal(delProfile.data.deleted, true);

    const afterDelList = await requestJson(baseUrl, '/api/agent/profiles');
    const remaining = afterDelList.data.profiles || afterDelList.data.items || [];
    assert.equal(remaining.some((p) => p.id === 'e2e-mock-openai'), false);
  });

  await t.test('5. Electron 原生桌面壳与全部 v3.0 UI 静态资源校验', async () => {
    const electronExe = path.join(STUDIO_ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');
    assert.equal(fs.existsSync(electronExe), true, 'node_modules/electron/dist/electron.exe 必须存在');

    for (const desktopFile of [
      path.join(STUDIO_ROOT, 'src', 'desktop', 'preload.js'),
      path.join(STUDIO_ROOT, 'src', 'desktop', 'electron-main.js'),
      path.join(STUDIO_ROOT, 'src', 'desktop', 'launchWindow.js')
    ]) {
      execFileSync(process.execPath, ['--check', desktopFile], { stdio: 'pipe' });
    }

    for (const asset of ['/index.html', '/app.js', '/styles.css', '/api.js', '/state.js', '/icons.js']) {
      const res = await fetch(`${baseUrl}${asset}`);
      assert.equal(res.status, 200, `${asset} 应返回 200`);
    }

    const uiJsFiles = collectJsFiles(path.join(STUDIO_ROOT, 'src', 'ui'));
    assert.ok(uiJsFiles.length >= 10, `应包含全部 v3.0 UI JS 模块（实际 ${uiJsFiles.length} 个）`);
    for (const file of uiJsFiles) {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    }
  });

  await t.test('6. 客户端配置预览与同步（仅写入 os.tmpdir() 临时文件）', async () => {
    const tempClientPath = path.join(tempDir, 'mock-mcp-config.json');
    fs.writeFileSync(tempClientPath, JSON.stringify({ mcpServers: { existing: { command: 'echo' } } }), 'utf8');

    const syncRes = await requestJson(baseUrl, '/api/clients/sync', {
      method: 'POST',
      body: { client: 'antigravity', targetPath: tempClientPath, dryRun: false }
    });
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.data.ok, true);
    assert.equal(syncRes.data.written, true);
    assert.ok(syncRes.data.backupPath && fs.existsSync(syncRes.data.backupPath));
  });

  await t.test('7. v3.1 PROFINET 规划体检、Auto-Save 守护与 Windows EXE 打包产物校验', async () => {
    const profinetRes = await requestJson(baseUrl, '/api/profinet/validate', {
      method: 'POST',
      body: {
        devices: [
          { deviceName: 'PLC_Main', ipAddress: '192.168.0.1', subnetMask: '255.255.255.0' },
          { deviceName: 'IO_Rack_1', ipAddress: '192.168.0.1', subnetMask: '255.255.255.0' }
        ]
      }
    });
    assert.equal(profinetRes.status, 200);
    assert.equal(profinetRes.data.ok, false, '重复 IP 与下划线命名应被体检拦截');
    assert.ok(profinetRes.data.errors.length >= 2);

    const autoStatus = await requestJson(baseUrl, '/api/autosave/status');
    assert.equal(autoStatus.status, 200);
    assert.equal(typeof autoStatus.data.enabled, 'boolean');

    const autoCfg = await requestJson(baseUrl, '/api/autosave/config', {
      method: 'PUT',
      body: { enabled: false, intervalMinutes: 10, snapshotBeforeSave: true }
    });
    assert.equal(autoCfg.status, 200);
    assert.equal(autoCfg.data.intervalMinutes, 10);

    const pkgRes = await requestJson(baseUrl, '/api/packaging/info');
    assert.equal(pkgRes.status, 200);
    assert.ok(Array.isArray(pkgRes.data.exeArtifacts));
    const readyExes = pkgRes.data.exeArtifacts.filter(
      (item) => item.path && item.sizeBytes > 0 && fs.existsSync(item.path)
    );
    assert.ok(readyExes.length >= 1, 'dist/release 下应存在已构建的正式 Windows .exe 产物');

    // 回归验证：Prewarm 支持 V16 及多版本列表，且 Bridge listOpenProjects 无 StackOverflowException
    const prewarmRes = await requestJson(baseUrl, '/api/prewarm/status');
    assert.equal(prewarmRes.status, 200);
    assert.ok(Array.isArray(prewarmRes.data.supportedVersions));
    assert.ok(prewarmRes.data.supportedVersions.includes('16'));

    const openProjRes = await bridge.listOpenProjects('21');
    assert.equal(openProjRes.ok, true, `listOpenProjects 不应崩溃: ${openProjRes.error || ''}`);

    // 回归验证 v3.2：打包态 resources/manifest、templates 与 openness-runner.ps1 均已就绪
    const unpackedResDir = path.join(STUDIO_ROOT, 'dist', 'release', 'win-unpacked', 'resources');
    assert.equal(fs.existsSync(path.join(unpackedResDir, 'manifest', 'tools-list.json')), true);
    assert.equal(fs.existsSync(path.join(unpackedResDir, 'templates')), true);
    const runnerPs1 = path.join(unpackedResDir, 'bridge', 'openness-runner.ps1');
    assert.equal(fs.existsSync(runnerPs1), true);
    assert.match(fs.readFileSync(runnerPs1, 'utf8'), /CrossReferenceService/);

    // 回归验证 v3.2：模拟打包态仅传 resourceRoot 调用 searchTools 与 listBlueprintTemplates
    const packagedTools = searchTools({ query: 'block', version: 16, studioRoot: tempDir, resourceRoot: unpackedResDir });
    assert.ok(packagedTools.total > 0, '打包态下 searchTools(block, v16) 应命中工具');

    execFileSync(process.execPath, ['--check', path.join(STUDIO_ROOT, 'src', 'shared', 'runtimePaths.js')], {
      stdio: 'pipe'
    });
  });
});
