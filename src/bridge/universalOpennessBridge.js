import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveStudioPaths } from '../shared/runtimePaths.js';
import { analyzeBlockSource } from './blockAnalyzer.js';
import { validateV16Scaffold } from './v16ScaffoldSpec.js';

const execFileAsync = promisify(execFile);

/**
 * 支持的 24 个 V16-V21 Universal Openness Bridge 标准动作清单
 */
export const BRIDGE_ACTIONS = [
  'probe',
  'list_projects',
  'open_project',
  'create_project',
  'save',
  'archive_project',
  'get_tree',
  'export_block',
  'import_block_xml',
  'import_scl',
  'export_tags',
  'import_tags',
  'export_udt',
  'import_udt',
  'list_hardware',
  'set_profinet',
  'get_cross_references',
  'export_hmi',
  'compile',
  'delete_device',
  'delete_block',
  'delete_tag_table',
  'delete_tag',
  'delete_udt'
];

const CONTENT_IMPORT_ACTIONS = new Set([
  'import_scl',
  'import_block_xml',
  'import_tags',
  'import_udt'
]);

/**
 * 将内存中的 SCL/XML 源码补齐 UTF-8 BOM 后落盘到临时目录供 Openness 导入
 * @param {string} action
 * @param {string} rawContent
 * @param {object} [params]
 * @returns {string}
 */
function materializeImportContent(action, rawContent, params = {}) {
  const importDir = path.join(os.tmpdir(), 'tia-mcp-studio-imports');
  fs.mkdirSync(importDir, { recursive: true });

  const baseName = String(params.blockName || params.targetName || action || 'import')
    .replace(/[^A-Za-z0-9_\u4e00-\u9fa5-]/g, '_')
    .slice(0, 48) || 'import';
  const ext = action === 'import_scl' ? 'scl' : 'xml';
  const fileName = `${baseName}_${Date.now()}.${ext}`;
  const filePath = path.join(importDir, fileName);

  const text = String(rawContent);
  const withBom = text.startsWith('\uFEFF') ? text : `\uFEFF${text}`;
  fs.writeFileSync(filePath, withBom, 'utf8');
  return filePath;
}

/**
 * 创建全版本自适应 Universal Openness Bridge
 * 支持通过 PowerShell + AssemblyResolve 动态反射加载本机 V16-V21 Openness DLL
 * @param {object} [options]
 * @param {string} [options.studioRoot]
 * @param {string} [options.resourceRoot]
 * @param {string} [options.runnerPath]
 * @param {Function} [options.execFileFn]
 * @returns {object}
 */
export function createUniversalBridge(options = {}) {
  const paths = resolveStudioPaths({
    studioRoot: options.studioRoot,
    resourceRoot: options.resourceRoot
  });
  const runnerPath = options.runnerPath || paths.bridgeRunnerPs1;
  const execFileFn = options.execFileFn || execFileAsync;

  async function runAction(action, params = {}) {
    if (action !== 'scaffold_project' && !BRIDGE_ACTIONS.includes(action)) {
      return {
        ok: false,
        action,
        error: `不支持的 Bridge 动作：${action}`
      };
    }

    const version = String(params.version || (action === 'scaffold_project' ? '16' : '21')).replace(/^v/i, '');
    const dryRun = Boolean(params.dryRun);
    let scaffold;
    if (action === 'scaffold_project') {
      try {
        if (version !== '16') throw new Error('scaffold_project requires TIA Portal V16.');
        scaffold = validateV16Scaffold(params);
      } catch (error) {
        return { ok: false, action, version, error: error.message };
      }
      if (params.dryRun !== false) {
        return { ok: true, action, version, dryRun: true, projectPath: scaffold.projectPath };
      }
    }

    if (process.platform !== 'win32' && !options.execFileFn) {
      return {
        ok: false,
        action,
        version,
        dryRun,
        error: 'Universal Openness Bridge 仅支持 Windows 平台。'
      };
    }

    if (!fs.existsSync(runnerPath) && !options.execFileFn) {
      return {
        ok: false,
        action,
        version,
        dryRun,
        error: `未找到 Openness Bridge 执行脚本：${runnerPath}`
      };
    }

    const effectiveParams = { ...params };
    let generatedSourcePath = '';

    // 针对导入动作：若传入内存 content/sclContent/xmlContent 且未提供有效磁盘 sourcePath，自动补 UTF-8 BOM 落盘
    if (CONTENT_IMPORT_ACTIONS.has(action)) {
      const hasValidDiskPath = Boolean(
        effectiveParams.sourcePath && fs.existsSync(String(effectiveParams.sourcePath))
      );
      const inlineContent =
        effectiveParams.content ?? effectiveParams.sclContent ?? effectiveParams.xmlContent;
      if (!hasValidDiskPath && typeof inlineContent === 'string' && inlineContent.trim()) {
        generatedSourcePath = materializeImportContent(action, inlineContent, effectiveParams);
        effectiveParams.sourcePath = generatedSourcePath;
      }
    }

    const args = [
      '-STA',
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      runnerPath,
      '-Action',
      action,
      '-Version',
      version
    ];

    const optionalFlags = [
      ['projectPath', '-ProjectPath'],
      ['blockName', '-BlockName'],
      ['outputPath', '-OutputPath'],
      ['sourcePath', '-SourcePath'],
      ['targetName', '-TargetName'],
      ['ipAddress', '-IpAddress'],
      ['subnetMask', '-SubnetMask'],
      ['deviceName', '-DeviceName'],
      ['plcName', '-PlcName']
    ];

    for (const [key, flag] of optionalFlags) {
      if (
        effectiveParams[key] !== undefined &&
        effectiveParams[key] !== null &&
        String(effectiveParams[key]) !== ''
      ) {
        args.push(flag, String(effectiveParams[key]));
      }
    }

    if (effectiveParams.includeBlocks !== undefined) {
      args.push('-IncludeBlocks', effectiveParams.includeBlocks ? 'true' : 'false');
    }
    if (effectiveParams.includeTags !== undefined) {
      args.push('-IncludeTags', effectiveParams.includeTags ? 'true' : 'false');
    }
    if (effectiveParams.includeDetails !== undefined) {
      args.push('-IncludeDetails', effectiveParams.includeDetails ? 'true' : 'false');
    }
    if (effectiveParams.autoCompile !== undefined) {
      args.push('-AutoCompile', effectiveParams.autoCompile ? 'true' : 'false');
    }

    if (dryRun) {
      args.push('-DryRun');
    }
    if (params.headless === true) args.push('-Headless');

    let requestDir;
    try {
      if (scaffold) {
        requestDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v16-'));
        const specPath = path.join(requestDir, 'spec.json');
        fs.writeFileSync(specPath, JSON.stringify(scaffold.spec), 'utf8');
        args.push('-SpecPath', specPath);
      }
      const { stdout } = await execFileFn('powershell.exe', args, {
        timeout: effectiveParams.timeoutMs || (scaffold ? 300000 : version === '16' ? 120000 : 25000),
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024
      });
      const trimmed = (stdout || '').trim();
      if (!trimmed) {
        return {
          ok: false,
          action,
          version,
          ...(generatedSourcePath ? { generatedSourcePath } : {}),
          error: 'Openness Bridge 未返回输出。'
        };
      }
      const parsed = JSON.parse(trimmed);
      if (generatedSourcePath && !parsed.generatedSourcePath) {
        parsed.generatedSourcePath = generatedSourcePath;
      }
      if (
        action === 'export_block' &&
        parsed?.ok &&
        typeof parsed.xmlContent === 'string' &&
        parsed.xmlContent.trim()
      ) {
        try {
          parsed.analysis = analyzeBlockSource({
            content: parsed.xmlContent,
            format: 'xml',
            fileName: `${parsed.blockName || effectiveParams.blockName || 'Block'}.xml`
          });
        } catch {
          // 离线解析失败不影响原始导出内容返回
        }
      }
      return parsed;
    } catch (error) {
      return {
        ok: false,
        action,
        version,
        ...(generatedSourcePath ? { generatedSourcePath } : {}),
        error: error?.message || String(error)
      };
    } finally {
      if (requestDir) fs.rmSync(requestDir, { recursive: true, force: true });
    }
  }

  return {
    supportedActions: [...BRIDGE_ACTIONS],
    runAction,
    probeOpenness(version = '21', opts = {}) {
      return runAction('probe', { ...opts, version });
    },
    listOpenProjects(version = '21', opts = {}) {
      return runAction('list_projects', { ...opts, version });
    },
    openProject(opts = {}) {
      return runAction('open_project', opts);
    },
    createProject(opts = {}) {
      return runAction('create_project', opts);
    },
    saveProject(opts = {}) {
      return runAction('save', opts);
    },
    archiveProject(opts = {}) {
      return runAction('archive_project', opts);
    },
    getProjectTree(opts = {}) {
      return runAction('get_tree', opts);
    },
    exportBlock(opts = {}) {
      return runAction('export_block', opts);
    },
    importBlockXml(opts = {}) {
      return runAction('import_block_xml', opts);
    },
    importScl(opts = {}) {
      return runAction('import_scl', opts);
    },
    exportTags(opts = {}) {
      return runAction('export_tags', opts);
    },
    importTags(opts = {}) {
      return runAction('import_tags', opts);
    },
    exportUdt(opts = {}) {
      return runAction('export_udt', opts);
    },
    importUdt(opts = {}) {
      return runAction('import_udt', opts);
    },
    listHardware(opts = {}) {
      return runAction('list_hardware', opts);
    },
    setProfinet(opts = {}) {
      return runAction('set_profinet', opts);
    },
    getCrossReferences(opts = {}) {
      return runAction('get_cross_references', opts);
    },
    exportHmi(opts = {}) {
      return runAction('export_hmi', opts);
    },
    compileProject(opts = {}) {
      return runAction('compile', opts);
    },
    deleteDevice(opts = {}) {
      return runAction('delete_device', opts);
    },
    deleteBlock(opts = {}) {
      return runAction('delete_block', opts);
    },
    deleteTagTable(opts = {}) {
      return runAction('delete_tag_table', opts);
    },
    deleteTag(opts = {}) {
      return runAction('delete_tag', opts);
    },
    deleteUdt(opts = {}) {
      return runAction('delete_udt', opts);
    }
  };
}
