import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import { resolveStudioPaths } from '../shared/runtimePaths.js';

const execFileAsync = promisify(execFile);

/**
 * 支持的 19 个 V16-V21 Universal Openness Bridge 标准动作清单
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
  'compile'
];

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
    if (!BRIDGE_ACTIONS.includes(action)) {
      return {
        ok: false,
        action,
        error: `不支持的 Bridge 动作：${action}`
      };
    }

    const version = String(params.version || '21').replace(/^v/i, '');
    const dryRun = Boolean(params.dryRun);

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

    const args = [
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
      ['deviceName', '-DeviceName']
    ];

    for (const [key, flag] of optionalFlags) {
      if (params[key] !== undefined && params[key] !== null && String(params[key]) !== '') {
        args.push(flag, String(params[key]));
      }
    }

    if (dryRun) {
      args.push('-DryRun');
    }

    try {
      const { stdout } = await execFileFn('powershell.exe', args, {
        timeout: params.timeoutMs || 25000,
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024
      });
      const trimmed = (stdout || '').trim();
      if (!trimmed) {
        return {
          ok: false,
          action,
          version,
          error: 'Openness Bridge 未返回输出。'
        };
      }
      return JSON.parse(trimmed);
    } catch (error) {
      return {
        ok: false,
        action,
        version,
        error: error?.message || String(error)
      };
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
    }
  };
}
