import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateV16Scaffold, V16_SCAFFOLD_TOOL } from '../src/bridge/v16ScaffoldSpec.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeSpec(overrides = {}) {
  const spec = {
    projectName: 'V16Demo',
    directoryPath: 'D:\\TIA_Projects',
    templateProjectPath: 'D:\\Templates\\Panel\\Panel.ap16',
    templateProjectPath: 'D:\\Templates\\V16PanelTemplate.ap16',
    plc: {
      name: 'PLC_1',
      typeIdentifier: 'CPU 1511-1 PN',
      sources: [
        { name: 'MainSrc', content: 'FUNCTION "Main" : VOID\r\nEND_FUNCTION', blocks: ['FC1', 'FB1'] }
      ],
      tags: [
        { name: 'StartCmd', dataType: 'Bool', address: '%M0.0' },
        { name: 'MotorRun', dataType: 'Bool', address: '%M0.1' }
      ]
    },
    hmi: {
      name: 'HMI_1',
      typeIdentifier: 'TP1200 Comfort',
      connectionName: 'HMI_PLC_Conn',
      tags: [
        { name: 'HmiStart', plcTag: 'StartCmd' },
        { name: 'HmiRun', plcTag: 'MotorRun' }
      ],
      screens: [
        {
          name: 'Screen_1',
          fields: [
            { name: 'BtnStart', tag: 'HmiStart', left: 10, top: 20 },
            { name: 'LampRun', tag: 'HmiRun', left: 100, top: 20 }
          ]
        }
      ]
    }
  };
  if (overrides.plc) Object.assign(spec.plc, overrides.plc);
  if (overrides.hmi) Object.assign(spec.hmi, overrides.hmi);
  return { ...spec, ...overrides, plc: spec.plc, hmi: spec.hmi };
}

test('V16_SCAFFOLD_TOOL 常量为 bridge_scaffold_project', () => {
  assert.equal(V16_SCAFFOLD_TOOL, 'bridge_scaffold_project');
});

test('合法样例 spec 通过校验并返回正确的 .ap16 工程路径', () => {
  const params = { spec: makeSpec(), dryRun: true };
  const result = validateV16Scaffold(params);

  assert.equal(result.spec, params.spec);
  assert.equal(result.projectPath, 'D:\\TIA_Projects\\V16Demo\\V16Demo.ap16');
});

test('spec 以 JSON 字符串传入时也能解析并通过校验', () => {
  const spec = makeSpec();
  const result = validateV16Scaffold({ spec: JSON.stringify(spec) });
  assert.equal(result.spec.projectName, 'V16Demo');
  assert.equal(result.projectPath, 'D:\\TIA_Projects\\V16Demo\\V16Demo.ap16');
});

test('缺少 templateProjectPath 时拒绝', () => {
  const spec = makeSpec();
  delete spec.templateProjectPath;
  assert.throws(() => validateV16Scaffold({ spec }), /spec\.templateProjectPath is required/);
});

test('templateProjectPath 非绝对 .ap16 路径时拒绝', () => {
  for (const templateProjectPath of ['Template.ap16', 'D:\\Templates\\Template.ap21', 'relative\\Template.ap16']) {
    const spec = makeSpec();
    spec.templateProjectPath = templateProjectPath;
    assert.throws(() => validateV16Scaffold({ spec }), /absolute \.ap16 file path/, templateProjectPath);
  }
});

test('examples/v16-scaffold.json 样例通过校验且工程路径正确', () => {
  const sample = JSON.parse(fs.readFileSync(path.join(repoRoot, 'examples', 'v16-scaffold.json'), 'utf8'));
  const result = validateV16Scaffold({ spec: sample });
  assert.equal(result.projectPath, 'C:\\Users\\ZSS\\Documents\\TiaMcpV16\\V16PanelDemo\\V16PanelDemo.ap16');
  assert.equal(result.spec.templateProjectPath, sample.templateProjectPath);
});

test('dryRun 非布尔值时拒绝', () => {
  assert.throws(() => validateV16Scaffold({ spec: makeSpec(), dryRun: 'yes' }), /dryRun must be a boolean/);
});

test('缺少顶层必填字段时拒绝', () => {
  const spec = makeSpec();
  delete spec.hmi;
  assert.throws(() => validateV16Scaffold({ spec }), /spec\.hmi is required/);
});

test('directoryPath 非绝对 Windows 盘符路径时拒绝', () => {
  for (const directoryPath of ['relative\\dir', '/usr/local', '\\\\server\\share', 'C:relative']) {
    const spec = makeSpec();
    spec.directoryPath = directoryPath;
    assert.throws(() => validateV16Scaffold({ spec }), /absolute Windows drive path/, directoryPath);
  }
});

test('工程名、设备名、连接名非法或重复标识符时拒绝', () => {
  const cases = [
    ['projectName', '1Bad', /projectName contains an invalid identifier/],
    ['projectName', 'Bad-Name', /projectName contains an invalid identifier/],
    ['projectName', 'CON', /projectName contains an invalid identifier/],
    ['plc', { name: '9PLC' }, /devices contains an invalid identifier/],
    ['hmi', { name: 'HMI-1' }, /devices contains an invalid identifier/],
    ['hmi', { connectionName: 'LPT1' }, /hmi\.connectionName contains an invalid identifier/]
  ];
  for (const [field, value, pattern] of cases) {
    const spec = makeSpec();
    if (field === 'plc' || field === 'hmi') Object.assign(spec[field], value);
    else spec[field] = value;
    assert.throws(() => validateV16Scaffold({ spec }), pattern, JSON.stringify(value));
  }
});

test('源名称与块名称重复（忽略大小写）时拒绝', () => {
  const spec = makeSpec();
  spec.plc.sources = [
    { name: 'SrcA', content: 'x', blocks: ['FC1'] },
    { name: 'srca', content: 'y', blocks: ['FB1'] }
  ];
  assert.throws(() => validateV16Scaffold({ spec }), /plc\.sources contains duplicate identifier/);

  spec.plc.sources = [{ name: 'SrcA', content: 'x', blocks: ['FC1'] }];
  spec.plc.sources.push({ name: 'SrcB', content: 'y', blocks: ['fc1'] });
  assert.throws(() => validateV16Scaffold({ spec }), /plc\.blocks contains duplicate identifier/);
});

test('块、HMI 变量、画面与字段列表为空时拒绝', () => {
  const spec = makeSpec();
  spec.plc.sources[0].blocks = [];
  assert.throws(() => validateV16Scaffold({ spec }), /plc\.sources\[0\]\.blocks has an invalid list length/);

  spec.plc.sources[0].blocks = ['FC1'];
  spec.hmi.tags = [];
  assert.throws(() => validateV16Scaffold({ spec }), /hmi\.tags has an invalid list length/);

  spec.hmi.tags = [{ name: 'HmiStart', plcTag: 'StartCmd' }];
  spec.hmi.screens = [];
  assert.throws(() => validateV16Scaffold({ spec }), /hmi\.screens has an invalid list length/);

  spec.hmi.screens = [{ name: 'Screen_1', fields: [] }];
  assert.throws(() => validateV16Scaffold({ spec }), /hmi\.screens\[0\]\.fields has an invalid list length/);
});

test('画面字段坐标非法（负数、非整数、越界）时拒绝', () => {
  for (const left of [-1, 1.5, 32768]) {
    const spec = makeSpec();
    spec.hmi.screens[0].fields[0].left = left;
    assert.throws(() => validateV16Scaffold({ spec }), /must be an integer between 0 and 32767/, String(left));
  }
});

test('HMI 变量引用不存在的 PLC 符号时拒绝', () => {
  const spec = makeSpec();
  spec.hmi.tags[0].plcTag = 'NoSuchTag';
  assert.throws(() => validateV16Scaffold({ spec }), /Unknown PLC tag: NoSuchTag/);
});

test('画面字段引用不存在的 HMI 变量时拒绝', () => {
  const spec = makeSpec();
  spec.hmi.screens[0].fields[0].tag = 'NoSuchHmiTag';
  assert.throws(() => validateV16Scaffold({ spec }), /Unknown HMI tag: NoSuchHmiTag/);
});

test('交叉引用名称忽略大小写匹配', () => {
  const spec = makeSpec();
  spec.hmi.tags[0].plcTag = 'startcmd';
  spec.hmi.screens[0].fields[0].tag = 'hmistart';
  const result = validateV16Scaffold({ spec });
  assert.equal(result.spec.hmi.tags[0].plcTag, 'startcmd');
});
