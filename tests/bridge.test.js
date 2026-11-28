import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBlockSource,
  createUniversalBridge
} from '../src/bridge/index.js';

test('createUniversalBridge 在本机实测 probeOpenness("21") 成功反射加载 Siemens.Engineering.Base.dll', async () => {
  const bridge = createUniversalBridge();
  const probeResult = await bridge.probeOpenness('21');

  assert.equal(probeResult.ok, true, `probeOpenness 失败: ${probeResult.error || ''}`);
  assert.equal(probeResult.action, 'probe');
  assert.equal(probeResult.version, '21');
  assert.match(probeResult.opennessPath, /Portal V21\\PublicAPI\\V21\\net48$/i);
  assert.match(probeResult.baseDllPath, /Siemens\.Engineering\.Base\.dll$/i);
  assert.ok(probeResult.loadedAssemblies.includes('Siemens.Engineering.Base'));
  assert.equal(probeResult.tiaPortalTypeAvailable, true);
});

test('createUniversalBridge 支持 dry-run 自检模式', async () => {
  const bridge = createUniversalBridge();
  const dryTree = await bridge.getProjectTree({ version: '21', dryRun: true, projectPath: 'D:\\Demo.ap21' });
  assert.equal(dryTree.ok, true);
  assert.equal(dryTree.dryRun, true);
  assert.equal(dryTree.action, 'get_tree');
  assert.match(dryTree.message, /Dry-Run/);

  const dryImport = await bridge.importScl({ version: '21', dryRun: true, sourcePath: 'C:\\demo.scl' });
  assert.equal(dryImport.ok, true);
  assert.equal(dryImport.action, 'import_scl');
});

test('analyzeBlockSource 离线解析 SimaticML XML 块与常通触点警告', () => {
  const xmlSample = `<?xml version="1.0" encoding="utf-8"?>
<Document>
  <SW.Blocks.FB ID="0">
    <AttributeList>
      <Name>FB_Conveyor</Name>
      <ProgrammingLanguage>LAD</ProgrammingLanguage>
      <Interface>
        <Sections>
          <Section Name="Input">
            <Member Name="StartCmd" Datatype="Bool" />
            <Member Name="StopCmd" Datatype="Bool" />
          </Section>
          <Section Name="Output">
            <Member Name="MotorRun" Datatype="Bool" />
          </Section>
        </Sections>
      </Interface>
    </AttributeList>
    <ObjectList>
      <SW.Blocks.CompileUnit ID="1">
        <AttributeList>
          <NetworkSource>
            <FlgNet>
              <Parts>
                <Access Scope="LiteralConstant" UId="21"><Constant><ConstantValue>TRUE</ConstantValue></Constant></Access>
                <Access Scope="LocalVariable" UId="22"><Symbol><Component Name="StartCmd" /></Symbol></Access>
                <Access Scope="LocalVariable" UId="23"><Symbol><Component Name="MotorRun" /></Symbol></Access>
                <Part Name="Contact" UId="24" />
                <Part Name="Coil" UId="25" />
              </Parts>
            </FlgNet>
          </NetworkSource>
        </AttributeList>
        <ObjectList>
          <MultilingualText ID="2" CompositionName="Title">
            <ObjectList>
              <MultilingualTextItem ID="3"><AttributeList><Text>输送带启动控制</Text></AttributeList></MultilingualTextItem>
            </ObjectList>
          </MultilingualText>
        </ObjectList>
      </SW.Blocks.CompileUnit>
    </ObjectList>
  </SW.Blocks.FB>
</Document>`;

  const result = analyzeBlockSource({ content: xmlSample, format: 'auto', fileName: 'FB_Conveyor.xml' });
  assert.equal(result.format, 'xml');
  assert.equal(result.blockName, 'FB_Conveyor');
  assert.equal(result.blockType, 'FB');
  assert.equal(result.language, 'LAD');
  assert.equal(result.interface.input.length, 2);
  assert.equal(result.interface.output.length, 1);
  assert.equal(result.networks.length, 1);
  assert.equal(result.networks[0].title, '输送带启动控制');
  assert.ok(result.networks[0].warnings.some((w) => w.includes('TRUE')));
  assert.ok(result.tagsUsed.includes('StartCmd'));
  assert.ok(result.tagsUsed.includes('MotorRun'));
});

test('analyzeBlockSource 离线解析 S7DCL 与 SCL 块逻辑', () => {
  const sclSample = `FUNCTION_BLOCK "FB_PumpControl"
VAR_INPUT
  Enable : Bool;
  Setpoint : Real := 50.0;
END_VAR
VAR_OUTPUT
  Running : Bool;
END_VAR
BEGIN
REGION 启停联锁
  IF TRUE THEN
    "PumpMotor" := #Enable;
  END_IF;
END_REGION
END_FUNCTION_BLOCK`;

  const sclResult = analyzeBlockSource({ content: sclSample, format: 'scl' });
  assert.equal(sclResult.format, 'scl');
  assert.equal(sclResult.blockName, 'FB_PumpControl');
  assert.equal(sclResult.blockType, 'FB');
  assert.equal(sclResult.interface.input.length, 2);
  assert.equal(sclResult.interface.output.length, 1);
  assert.ok(sclResult.tagsUsed.includes('PumpMotor'));
  assert.ok(sclResult.networks.some((n) => n.warnings.some((w) => w.includes('常通/常断'))));

  const s7dclSample = `FUNCTION "FC_SafetyGate" : Void
VAR_INPUT
  DoorClosed : Bool;
END_VAR
NETWORK
TITLE = 安全门检测
  "GateOk" := #DoorClosed AND "AlwaysTRUE";
END_FUNCTION`;

  const s7dclResult = analyzeBlockSource({ content: s7dclSample, format: 's7dcl', fileName: 'FC_SafetyGate.s7dcl' });
  assert.equal(s7dclResult.format, 's7dcl');
  assert.equal(s7dclResult.blockType, 'FC');
  assert.equal(s7dclResult.language, 'S7DCL');
  assert.equal(s7dclResult.networks[0].title, '安全门检测');
  assert.ok(s7dclResult.networks[0].warnings.length >= 1);
});

import { BRIDGE_ACTIONS } from '../src/bridge/index.js';

test('createUniversalBridge 24 个 V16-V21 标准动作（含 5 项删除动作）均支持 runAction DryRun 计划返回', async () => {
  assert.equal(BRIDGE_ACTIONS.length, 24);
  for (const delAction of ['delete_device', 'delete_block', 'delete_tag_table', 'delete_tag', 'delete_udt']) {
    assert.ok(BRIDGE_ACTIONS.includes(delAction), `BRIDGE_ACTIONS 应包含 ${delAction}`);
  }
  const bridge = createUniversalBridge({
    execFileFn: async (_cmd, args) => {
      const actionIdx = args.indexOf('-Action');
      const verIdx = args.indexOf('-Version');
      const action = actionIdx >= 0 ? args[actionIdx + 1] : '';
      const version = verIdx >= 0 ? args[verIdx + 1] : '16';
      return {
        stdout: JSON.stringify({
          ok: true,
          dryRun: args.includes('-DryRun'),
          action,
          version,
          message: `Dry-Run 自检通过，已生成 V${version} Openness 动作 [${action}] 的执行计划。`
        })
      };
    }
  });

  for (const action of BRIDGE_ACTIONS) {
    const res = await bridge.runAction(action, {
      version: '16',
      projectPath: 'D:\\Demo\\V16Demo.ap16',
      dryRun: true
    });
    assert.equal(res.ok, true);
    assert.equal(res.dryRun, true);
    assert.equal(res.action, action);
    assert.equal(res.version, '16');
  }

  // 验证非法动作拦截
  const invalid = await bridge.runAction('unknown_action', {});
  assert.equal(invalid.ok, false);
});

test('createUniversalBridge 在本机实测 listOpenProjects("21") 不发生 StackOverflowException 崩溃', async () => {
  const bridge = createUniversalBridge();
  const res = await bridge.listOpenProjects('21');
  assert.equal(res.ok, true, `listOpenProjects 失败: ${res.error || ''}`);
  assert.equal(res.action, 'list_projects');
  assert.ok(Array.isArray(res.projects));
});

test('openness-runner.ps1 采用纯 C# OpennessAssemblyResolver 防重入且 Bridge 显式传递 -STA', async () => {
  const psPath = new URL('../src/bridge/openness-runner.ps1', import.meta.url);
  const { readFileSync } = await import('node:fs');
  const psContent = readFileSync(psPath, 'utf8');

  assert.equal(psContent.includes('add_AssemblyResolve({'), false, '不应再使用 PowerShell ScriptBlock 作为 AssemblyResolve 回调');
  assert.ok(psContent.includes('TiaMcpStudio.OpennessAssemblyResolver'), '应使用纯 C# OpennessAssemblyResolver');
  assert.ok(psContent.includes('[ThreadStatic]'), '应包含 ThreadStatic 防重入深度保护');
  assert.ok(psContent.includes('.Dispose()'), '应在 finally 中释放 TiaPortal 实例连接');

  let capturedArgs = [];
  const bridge = createUniversalBridge({
    execFileFn: async (_cmd, args) => {
      capturedArgs = args;
      return { stdout: JSON.stringify({ ok: true, action: 'probe', version: '16' }) };
    }
  });
  await bridge.probeOpenness('16');
  assert.equal(capturedArgs[0], '-STA', '应显式以 -STA 模式启动 PowerShell');
});

test('openness-runner.ps1 已写实 get_tree/export_block 等动作且 Bridge 自动透传参数并解析导出块', async () => {
  const psPath = new URL('../src/bridge/openness-runner.ps1', import.meta.url);
  const { readFileSync } = await import('node:fs');
  const psContent = readFileSync(psPath, 'utf8');

  assert.equal(psContent.includes('调度就绪'), false, '不应保留任何空壳占位返回');
  for (const fn of ['Find-AllSoftwareTargets', 'Collect-PlcBlocks', 'Collect-PlcTagTables', 'Collect-HmiInfo', 'GenerateBlocksFromSource']) {
    assert.ok(psContent.includes(fn), `缺少真实 Openness 实现函数: ${fn}`);
  }

  let capturedTreeArgs = [];
  const sampleXml = `<?xml version="1.0" encoding="utf-8"?>
<Document>
  <SW.Blocks.FC ID="0">
    <AttributeList><Name>FC_Demo</Name><ProgrammingLanguage>SCL</ProgrammingLanguage></AttributeList>
    <ObjectList>
      <SW.Blocks.CompileUnit ID="1" CompositionName="CompileUnits">
        <AttributeList><NetworkSource><StructuredText>Out := In1;</StructuredText></NetworkSource></AttributeList>
      </SW.Blocks.CompileUnit>
    </ObjectList>
  </SW.Blocks.FC>
</Document>`;

  const bridge = createUniversalBridge({
    execFileFn: async (_cmd, args) => {
      const action = args[args.indexOf('-Action') + 1];
      if (action === 'get_tree') {
        capturedTreeArgs = args;
        return { stdout: JSON.stringify({ ok: true, action: 'get_tree', devices: [] }) };
      }
      if (action === 'export_block') {
        return {
          stdout: JSON.stringify({
            ok: true,
            action: 'export_block',
            blockName: 'FC_Demo',
            xmlContent: sampleXml
          })
        };
      }
      return { stdout: JSON.stringify({ ok: true, action }) };
    }
  });

  await bridge.getProjectTree({
    version: '16',
    includeBlocks: true,
    includeTags: true,
    includeDetails: true
  });
  assert.equal(capturedTreeArgs[capturedTreeArgs.indexOf('-IncludeBlocks') + 1], 'true');
  assert.equal(capturedTreeArgs[capturedTreeArgs.indexOf('-IncludeTags') + 1], 'true');
  assert.equal(capturedTreeArgs[capturedTreeArgs.indexOf('-IncludeDetails') + 1], 'true');

  const exportRes = await bridge.exportBlock({ version: '16', blockName: 'FC_Demo' });
  assert.equal(exportRes.ok, true);
  assert.ok(exportRes.analysis, 'export_block 返回 xmlContent 时应自动附带 analysis 逻辑解析');
  assert.equal(exportRes.analysis.blockName, 'FC_Demo');
});

import fs from 'node:fs';

test('createUniversalBridge 支持内存 content 自动补 UTF-8 BOM 落盘并透传 AutoCompile', async () => {
  let capturedArgs = [];
  const bridge = createUniversalBridge({
    execFileFn: async (_cmd, args) => {
      capturedArgs = args;
      return {
        stdout: JSON.stringify({
          ok: true,
          action: 'import_scl',
          version: '16'
        })
      };
    }
  });

  const res = await bridge.importScl({
    version: '16',
    blockName: 'FB_中文电机',
    content: 'FUNCTION_BLOCK "FB_中文电机"\nBEGIN\nEND_FUNCTION_BLOCK\n',
    autoCompile: false
  });

  assert.equal(res.ok, true);
  assert.ok(res.generatedSourcePath, '应返回自动生成的临时文件路径');
  assert.ok(res.generatedSourcePath.endsWith('.scl'));
  assert.ok(fs.existsSync(res.generatedSourcePath));

  const rawBuf = fs.readFileSync(res.generatedSourcePath);
  assert.equal(rawBuf[0], 0xef);
  assert.equal(rawBuf[1], 0xbb);
  assert.equal(rawBuf[2], 0xbf);

  const srcIdx = capturedArgs.indexOf('-SourcePath');
  assert.ok(srcIdx >= 0);
  assert.equal(capturedArgs[srcIdx + 1], res.generatedSourcePath);

  const acIdx = capturedArgs.indexOf('-AutoCompile');
  assert.ok(acIdx >= 0);
  assert.equal(capturedArgs[acIdx + 1], 'false');

  fs.unlinkSync(res.generatedSourcePath);
});

test('openness-runner.ps1 包含 archive_project 压缩模式、export_block 自动编译与 get_cross_references 非占位实现', () => {
  const psContent = fs.readFileSync(
    new URL('../src/bridge/openness-runner.ps1', import.meta.url),
    'utf8'
  );
  assert.match(psContent, /\[string\]\$AutoCompile = 'true'/);
  assert.match(psContent, /ProjectArchivationMode\]::Compressed/);
  assert.match(psContent, /\$project\.Save\(\)/);
  assert.match(psContent, /autoCompiled\s*=\s*\$true/);
  assert.match(psContent, /compileErrors\s*=/);
  assert.match(psContent, /CrossReferenceService/);
  assert.match(psContent, /StaticSymbolFallback/);
  assert.doesNotMatch(psContent, /建议使用 tia_analyze_block/);
});

test('本机实测 openness-runner.ps1 get_tree -DryRun 正常返回', async () => {
  const bridge = createUniversalBridge();
  const res = await bridge.getProjectTree({ version: '21', dryRun: true, projectPath: 'D:\\Demo\\Test.ap21' });
  assert.equal(res.ok, true);
  assert.equal(res.dryRun, true);
  assert.equal(res.action, 'get_tree');
});
