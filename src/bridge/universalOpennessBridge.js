import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveStudioPaths } from '../shared/runtimePaths.js';
import { analyzeBlockSource } from './blockAnalyzer.js';
import { validateV16Scaffold } from './v16ScaffoldSpec.js';
import { V16_ONLY_ACTIONS } from './v16Tools.js';
import { createV16SessionManager } from './v16SessionManager.js';
import { preflightScl } from '../gateway/preflightScl.js';
import { validateLadBlockSpec } from './ladSpec.js';
import { buildLadBlockXml, V16_LAD_PROFILE } from './ladXmlBuilder.js';
import { expandLadBlockSugar } from './ladRungSugar.js';
import { validateLadSimaticMlXml } from './ladXmlValidator.js';
import { instantiateLadTemplate, listLadTemplates } from './ladTemplateEngine.js';
import { patchLadBlock } from './ladRoundtrip.js';
import { checkIdentifier } from './ladNativeXml.js';
import { getV16ToolGuide } from './v16ToolGuide.js';
import { parseCompileDiagnostics } from './compileDiagnosticsParser.js';
import { validateClassicHmiSpec } from './classicHmiSpec.js';
import { buildClassicHmiScreenXml, buildClassicHmiTagTableXml } from './classicHmiXmlBuilder.js';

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
  'import_udt',
  'build_and_import_scl',
  'import_hmi_tags',
  'import_hmi_screen',
]);
const SCL_BUILD = 'build_and_import_scl';
const LAD_BUILD = 'build_lad_block';
const HMI_BUILD = 'build_classic_hmi';
const LAD_TEMPLATE = 'instantiate_lad_template';
const LAD_PATCH = 'patch_lad_block';
const nativeLadRequest = Symbol('native LAD request');
const DIAGNOSTIC_ACTIONS = new Set([SCL_BUILD, LAD_BUILD, HMI_BUILD, 'compile_hmi']);
const HMI_IMPORTS = new Set(['import_hmi_tags', 'import_hmi_screen']);
const SINGLE_SHOT_ACTIONS = new Set(['probe', 'list_projects', 'scaffold_project']);

function validateHmiBuildSpec(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec) ||
      Object.keys(spec).some((key) => key !== 'tagTable' && key !== 'screen')) {
    return { valid: false, errors: [{ path: '$', message: 'Expected a tagTable and a screen.' }] };
  }
  const errors = [];
  const tagTable = spec.tagTable;
  const tagValidation = validateClassicHmiSpec(tagTable);
  errors.push(...tagValidation.errors.map(({ path, message }) => ({ path: '$.tagTable' + path.slice(1), message })));
  if (tagTable?.kind !== 'tagTable') errors.push({ path: '$.tagTable.kind', message: 'Expected tagTable.' });
  let screen = spec.screen;
  if (screen?.kind === 'screen' && tagValidation.valid && tagTable.kind === 'tagTable') {
    const tags = tagTable.tags.map(({ name, dataType }) => ({ name, dataType }));
    const explicit = screen.tagReferences;
    if (explicit === undefined) screen = { ...screen, tagReferences: tags };
  }
  const screenValidation = validateClassicHmiSpec(screen);
  errors.push(...screenValidation.errors.map(({ path, message }) => ({ path: '$.screen' + path.slice(1), message })));
  if (screen?.kind !== 'screen') errors.push({ path: '$.screen.kind', message: 'Expected screen.' });
  return { valid: errors.length === 0, errors, screen };
}

function normalizeCompileResult(result) {
  const failed = result.ok === false;
  // Prefer the tree for locations and pass only one representation of each message.
  const messages = result.messageTree?.length ? result.messageTree : result.messages ?? [];
  const parsed = parseCompileDiagnostics({
    state: result.state ?? (failed ? 'Error' : undefined),
    errorCount: result.errors,
    warningCount: result.warnings,
    target: result.blockName || result.name,
    messages: messages.length ? messages : failed ? [{ state: 'Error', description: result.error }] : [],
  });
  // The V16 counters are authoritative. Some tree nodes repeat the final error as a summary.
  if (Number.isInteger(result.errors)) parsed.errorCount = result.errors;
  if (Number.isInteger(result.warnings)) parsed.warningCount = result.warnings;
  if (result.stage === 'save' && result.compiled === true) parsed.compiledOk = true;
  parsed.repairHint = parsed.diagnostics.find(({ severity }) => severity === 'error')?.repairHint
    ?? parsed.diagnostics.find(({ severity }) => severity === 'warning')?.repairHint ?? null;
  return parsed;
}

function validateV16LadXml(xmlContent) {
  return validateLadSimaticMlXml(xmlContent, { profile: V16_LAD_PROFILE });
}

function prepareLadBuild(spec, callInterfaces) {
  let expanded = spec;
  try {
    if (Array.isArray(spec?.networks)) {
      expanded = expandLadBlockSugar(spec, { callInterfaces });
    }
  } catch (error) {
    const { network, line, column, message } = error;
    const location = network === undefined ? {} : { network };
    const path = network === undefined ? '$.networks' : '$.networks[' + (network - 1) + '].rungText';
    const validation = { valid: false, errors: [{
      path, message, ...location, ...(line === undefined ? {} : { line, column }),
    }] };
    return { error: message, validation };
  }
  const validation = validateLadBlockSpec(expanded);
  if (!validation.valid) return { error: 'Invalid LAD block spec.', validation };
  try {
    const xmlContent = buildLadBlockXml(expanded);
    const xmlValidation = validateV16LadXml(xmlContent);
    return xmlValidation.valid
      ? { validation, xmlContent, xmlValidation }
      : { error: 'Invalid V16 LAD SimaticML.', validation, xmlValidation };
  } catch (error) {
    return {
      error: 'Could not generate V16 LAD SimaticML.', validation,
      xmlValidation: { valid: false, errors: [{ path: '/', message: error.message }] },
    };
  }
}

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
  const ext = action === 'import_scl' || action === SCL_BUILD ? 'scl' : 'xml';
  const fileName = `${baseName}_${randomUUID()}.${ext}`;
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
  const session = options.sessionManager || createV16SessionManager({
    workerPath: path.join(path.dirname(runnerPath), 'v16-session-worker.ps1'),
  });

  async function runAction(action, params = {}) {
    if (!V16_ONLY_ACTIONS.has(action) && !BRIDGE_ACTIONS.includes(action)) {
      return {
        ok: false,
        action,
        error: `不支持的 Bridge 动作：${action}`
      };
    }

    const version = String(params.version || (V16_ONLY_ACTIONS.has(action) ? '16' : '21')).replace(/^v/i, '');
    const failure = (error) => ({ ok: false, action, version, error });
    if (V16_ONLY_ACTIONS.has(action) && (version !== '16' ||
      (/\.ap\d+$/i.test(params.projectPath ?? '') && !/\.ap16$/i.test(params.projectPath)))) {
      return failure(`${action} requires TIA Portal V16.`);
    }
    if (action === 'session_status') return { ok: true, action, version, ...session.status() };
    if (action === 'session_close') return { ok: true, action, version, ...(await session.close()) };
    if (action === 'get_tool_guide') {
      try {
        return { ok: true, action, version, ...getV16ToolGuide(params.toolName) };
      } catch (error) {
        return failure(error.message);
      }
    }

    const sessionRequested = params.useSession ?? (params.oneShot !== true);
    if (action === LAD_TEMPLATE || action === LAD_PATCH) {
      return runNativeLad(action, params, sessionRequested);
    }
    const nativeInput = action === LAD_BUILD && params[nativeLadRequest] === true;
    let ladBuild;
    let hmiBuild;
    if ((action === LAD_BUILD && !nativeInput) || action === HMI_BUILD) {
      for (const key of ['dryRun', 'compile', 'save', 'useSession']) {
        if (params[key] !== undefined && typeof params[key] !== 'boolean') {
          return failure(`${key} must be a boolean.`);
        }
      }
      let validation;
      if (action === LAD_BUILD) {
        ladBuild = prepareLadBuild(params.spec, params.callInterfaces);
        if (ladBuild.error) return { ...failure(ladBuild.error), stage: 'preflight', ...ladBuild };
        ({ validation } = ladBuild);
      } else {
        const { screen, ...checked } = validateHmiBuildSpec(params.spec);
        validation = checked;
        if (!validation.valid) return { ...failure('Invalid classic HMI build spec.'), stage: 'preflight', validation };
        hmiBuild = {
          tagTableName: params.spec.tagTable.name,
          screenName: screen.name,
          tagTableXml: buildClassicHmiTagTableXml(params.spec.tagTable),
          screenXml: buildClassicHmiScreenXml(screen),
        };
      }
      if (params.dryRun !== false) {
        return {
          ok: true, action, version, stage: 'preflight', dryRun: true, validation,
          ...(hmiBuild ?? {
            blockName: params.spec.name, xmlContent: ladBuild.xmlContent, xmlValidation: ladBuild.xmlValidation,
          }),
        };
      }
      if (params.save === true && params.compile === false) return failure('Saving requires a successful compile.');
      if (!params.projectPath && (!sessionRequested || !session.status().projectPath)) {
        return failure('Set projectPath or open a project in the persistent V16 session.');
      }
    }

    let preflight;
    if (action === SCL_BUILD) {
      try {
        const filePath = params.sourcePath ? path.resolve(params.sourcePath) : undefined;
        const content = filePath ? fs.readFileSync(filePath) : (params.content ?? params.sclContent);
        preflight = preflightScl({ content, filePath, hasBom: filePath ? undefined : true });
      } catch (error) {
        return { ...failure(error.message), stage: 'preflight' };
      }
      if (!preflight.ok || params.dryRun === true) {
        return { ok: preflight.ok, action, version, dryRun: params.dryRun === true, stage: 'preflight', preflight };
      }
    }
    const dryRun = action === SCL_BUILD ? params.dryRun === true : Boolean(params.dryRun);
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

    if (process.platform !== 'win32' && !options.execFileFn && !options.sessionManager) {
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
    if (action === LAD_BUILD || action === HMI_BUILD) {
      effectiveParams.autoCompile = params.compile !== false;
    }
    if (action === LAD_BUILD && !nativeInput) effectiveParams.blockName = params.spec.name;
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
      ['plcName', '-PlcName'],
      ['hmiName', '-HmiName']
    ];
    const workerArgs = {};
    const addArgument = (flag, value) => {
      workerArgs[flag.slice(1)] = value;
      args.push(flag, value);
    };

    for (const [key, flag] of optionalFlags) {
      if (
        effectiveParams[key] !== undefined &&
        effectiveParams[key] !== null &&
        String(effectiveParams[key]) !== ''
      ) {
        addArgument(flag, String(effectiveParams[key]));
      }
    }

    if (effectiveParams.includeBlocks !== undefined) {
      addArgument('-IncludeBlocks', effectiveParams.includeBlocks ? 'true' : 'false');
    }
    if (effectiveParams.includeTags !== undefined) {
      addArgument('-IncludeTags', effectiveParams.includeTags ? 'true' : 'false');
    }
    if (effectiveParams.includeDetails !== undefined) {
      addArgument('-IncludeDetails', effectiveParams.includeDetails ? 'true' : 'false');
    }
    if (effectiveParams.autoCompile !== undefined) {
      addArgument('-AutoCompile', effectiveParams.autoCompile ? 'true' : 'false');
    }
    if (nativeInput) {
      addArgument('-NativeLad', 'true');
      if (effectiveParams.expectedLadPath) addArgument('-ExpectedLadPath', effectiveParams.expectedLadPath);
    }
    if (effectiveParams.save !== undefined || HMI_IMPORTS.has(action)) {
      addArgument('-Save', String((effectiveParams.save ?? HMI_IMPORTS.has(action)) === true));
    }

    if (dryRun) {
      args.push('-DryRun');
    }
    if (params.headless === true || (V16_ONLY_ACTIONS.has(action) && params.projectPath)) {
      args.push('-Headless');
    }

    let requestDir;
    try {
      if (scaffold) {
        requestDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v16-'));
        const specPath = path.join(requestDir, 'spec.json');
        fs.writeFileSync(specPath, JSON.stringify(scaffold.spec), 'utf8');
        args.push('-SpecPath', specPath);
      }
      if (action === LAD_BUILD && !nativeInput) {
        generatedSourcePath = materializeImportContent(action, ladBuild.xmlContent, effectiveParams);
        addArgument('-SourcePath', generatedSourcePath);
      }
      if (hmiBuild) {
        requestDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v16-hmi-'));
        const { tagTableName, screenName, tagTableXml, screenXml } = hmiBuild;
        const specPath = path.join(requestDir, 'spec.json');
        fs.writeFileSync(path.join(requestDir, 'tags.xml'), '\uFEFF' + tagTableXml);
        fs.writeFileSync(path.join(requestDir, 'screen.xml'), '\uFEFF' + screenXml);
        fs.writeFileSync(specPath, JSON.stringify({ tagTableName, screenName }), 'utf8');
        addArgument('-SpecPath', specPath);
      }
      const timeout = effectiveParams.timeoutMs || (scaffold ? 300000 : version === '16' ? 120000 : 25000);
      let parsed;
      const useSession = version === '16' && !dryRun && sessionRequested && !SINGLE_SHOT_ACTIONS.has(action);
      if (action === 'session_start' || useSession) {
        parsed = await session.run(action, workerArgs, timeout);
      }
      if (!parsed) {
        const { stdout } = await execFileFn('powershell.exe', args, {
          timeout,
          windowsHide: true,
          maxBuffer: 8 * 1024 * 1024
        });
        const trimmed = (stdout || '').trim();
        if (trimmed) parsed = JSON.parse(trimmed);
      }
      if (!parsed) {
        return {
          ok: false,
          action,
          version,
          ...(ladBuild && { xmlValidation: ladBuild.xmlValidation }),
          ...(generatedSourcePath ? { generatedSourcePath } : {}),
          error: 'Openness Bridge 未返回输出。'
        };
      }
      if (preflight) parsed.preflight = preflight;
      if (ladBuild) parsed.xmlValidation = ladBuild.xmlValidation;
      if (DIAGNOSTIC_ACTIONS.has(action)) parsed.parsedDiagnostics = normalizeCompileResult(parsed);
      if (generatedSourcePath && !V16_ONLY_ACTIONS.has(action) && !parsed.generatedSourcePath) {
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
        ...(ladBuild && { xmlValidation: ladBuild.xmlValidation }),
        ...(generatedSourcePath && !V16_ONLY_ACTIONS.has(action) ? { generatedSourcePath } : {}),
        error: error?.message || String(error)
      };
    } finally {
      if (requestDir) fs.rmSync(requestDir, { recursive: true, force: true });
      if (generatedSourcePath && V16_ONLY_ACTIONS.has(action)) fs.rmSync(generatedSourcePath, { force: true });
    }
  }

  async function runNativeLad(action, params, sessionRequested) {
    const common = { action, version: '16' };
    let stage = 'preflight';
    let requestDirectory;
    try {
      for (const key of ['dryRun', 'compile', 'save', 'useSession']) {
        if (params[key] !== undefined && typeof params[key] !== 'boolean') throw new TypeError(key + ' must be a boolean.');
      }
      if (action === LAD_PATCH && params.validateXml !== undefined && typeof params.validateXml !== 'boolean') {
        throw new TypeError('validateXml must be a boolean.');
      }
      const dryRun = params.dryRun !== false;
      if (action === LAD_TEMPLATE && params.templateId === undefined && dryRun && params.parameters === undefined) {
        return { ...common, ok: true, dryRun, stage, templates: listLadTemplates() };
      }
      if (!dryRun) {
        if (params.save && params.compile === false) throw new TypeError('Saving requires a successful compile.');
        if (!params.projectPath && (!sessionRequested || !session.status().projectPath)) {
          throw new TypeError('Set projectPath or open a project in the persistent V16 session.');
        }
      }
      const projectOptions = {
        version: '16', projectPath: params.projectPath, plcName: params.plcName, useSession: sessionRequested,
        timeoutMs: params.timeoutMs, headless: Boolean(params.projectPath),
      };
      let preview;
      let expectedLadPath;
      if (action === LAD_TEMPLATE) {
        preview = instantiateLadTemplate(params.templateId, params.parameters);
      } else if (dryRun) {
        preview = patchLadBlock(params.xmlContent, params.operations);
        if (params.blockName && params.blockName !== preview.blockName) throw new TypeError('blockName does not match the XML.');
      } else {
        checkIdentifier(params.blockName, 'block name');
        if (params.xmlContent !== undefined) throw new TypeError('Live patch exports the current block. Omit xmlContent.');
        stage = 'export';
        requestDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v16-lad-native-'));
        expectedLadPath = path.join(requestDirectory, 'original.xml');
        const exported = await runAction('export_block', {
          ...projectOptions, blockName: params.blockName, autoCompile: false, outputPath: expectedLadPath,
        });
        if (!exported.ok) throw new Error(exported.error || 'Unable to export the existing LAD block.');
        projectOptions.plcName = params.plcName ?? exported.plcName;
        stage = 'patch';
        preview = patchLadBlock(fs.readFileSync(expectedLadPath, 'utf8'), params.operations);
      }
      if (action === LAD_TEMPLATE || params.validateXml === true) {
        const xmlValidation = validateV16LadXml(preview.xmlContent);
        if (!xmlValidation.valid) {
          return { ...common, ok: false, stage, dryRun, saved: false, error: 'Invalid V16 LAD SimaticML.', xmlValidation };
        }
        preview.xmlValidation = xmlValidation;
      }
      if (dryRun) return { ...common, ok: true, dryRun, stage, ...preview };
      requestDirectory ??= fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v16-lad-native-'));
      const sourcePath = path.join(requestDirectory, 'import.xml');
      fs.writeFileSync(sourcePath, '\uFEFF' + preview.xmlContent, 'utf8');
      stage = 'import';
      const result = await runAction(LAD_BUILD, {
        ...projectOptions, blockName: preview.blockName, sourcePath, expectedLadPath,
        compile: params.compile, save: params.save, dryRun: false, [nativeLadRequest]: true,
      });
      const { xmlContent, analysis, ...summary } = preview;
      return { ...summary, ...result, ...common };
    } catch (error) {
      return { ...common, ok: false, stage, saved: false, error: error.message };
    } finally {
      if (requestDirectory) fs.rmSync(requestDirectory, { recursive: true, force: true });
    }
  }

  return {
    supportedActions: [...BRIDGE_ACTIONS],
    getSessionStatus: session.status,
    closeSession: session.close,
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
