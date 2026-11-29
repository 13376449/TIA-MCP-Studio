import path from 'node:path';

export const V16_SCAFFOLD_TOOL = 'bridge_scaffold_project';

export const V16_SCAFFOLD_SCHEMA = {
  type: 'object',
  required: ['spec'],
  properties: {
    version: { type: 'string', enum: ['16'], default: '16', description: '目标 TIA Portal V16。填写字符串 "16"。' },
    dryRun: { type: 'boolean', default: true, description: '默认 true，校验后返回输出路径。false 复制样板、生成、编译、保存和重开。' },
    spec: {
      type: 'object',
      description: '工程名、绝对输出目录、绝对 .ap16 样板路径、PLC 源码与标签以及经典 HMI 画面定义。',
      required: ['projectName', 'directoryPath', 'templateProjectPath', 'plc', 'hmi'],
      properties: {
        projectName: { type: 'string' },
        directoryPath: { type: 'string', description: 'Absolute path on the V16 host.' },
        templateProjectPath: { type: 'string', description: 'V16 project with an integrated classic HMI connection.' },
        plc: {
          type: 'object',
          required: ['name', 'typeIdentifier', 'sources', 'tags'],
          properties: {
            name: { type: 'string' },
            typeIdentifier: { type: 'string' },
            sources: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name', 'content', 'blocks'],
                properties: {
                  name: { type: 'string' },
                  content: { type: 'string' },
                  blocks: { type: 'array', minItems: 1, items: { type: 'string' } },
                },
              },
            },
            tags: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name', 'dataType', 'address'],
                properties: {
                  name: { type: 'string' },
                  dataType: { type: 'string' },
                  address: { type: 'string' },
                },
              },
            },
          },
        },
        hmi: {
          type: 'object',
          required: ['name', 'typeIdentifier', 'connectionName', 'tags', 'screens'],
          properties: {
            name: { type: 'string' },
            typeIdentifier: { type: 'string' },
            connectionName: { type: 'string' },
            tags: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['name', 'plcTag'],
                properties: { name: { type: 'string' }, plcTag: { type: 'string' } },
              },
            },
            screens: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['name', 'fields'],
                properties: {
                  name: { type: 'string' },
                  fields: {
                    type: 'array',
                    minItems: 1,
                    items: {
                      type: 'object',
                      required: ['name', 'tag', 'left', 'top'],
                      properties: {
                        name: { type: 'string' },
                        tag: { type: 'string' },
                        left: { type: 'integer', minimum: 0 },
                        top: { type: 'integer', minimum: 0 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

function validate(value, schema, field) {
  if (schema.type === 'object') {
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      throw new Error(field + ' must be an object.');
    }
    for (const name of schema.required || []) {
      if (!Object.hasOwn(value, name)) throw new Error(field + '.' + name + ' is required.');
    }
    for (const [name, definition] of Object.entries(schema.properties)) {
      if (Object.hasOwn(value, name)) validate(value[name], definition, field + '.' + name);
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length < (schema.minItems || 0)) {
      throw new Error(field + ' has an invalid list length.');
    }
    value.forEach((item, index) => validate(item, schema.items, field + '[' + index + ']'));
  } else if (schema.type === 'integer') {
    if (!Number.isSafeInteger(value) || value < schema.minimum || value > 32767) {
      throw new Error(field + ' must be an integer between 0 and 32767.');
    }
  } else if (typeof value !== schema.type || (schema.type === 'string' && !value.trim())) {
    throw new Error(field + ' must be a non-empty ' + schema.type + '.');
  }
}

function names(items, field) {
  const result = new Set();
  for (const name of items) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) {
      throw new Error(field + ' contains an invalid identifier: ' + name);
    }
    const key = name.toLowerCase();
    if (result.has(key)) throw new Error(field + ' contains duplicate identifier: ' + name);
    result.add(key);
  }
  return result;
}

export function validateV16Scaffold(params) {
  if (params.dryRun !== undefined && typeof params.dryRun !== 'boolean') {
    throw new Error('dryRun must be a boolean.');
  }
  const spec = typeof params.spec === 'string' ? JSON.parse(params.spec) : params.spec;
  validate(spec, V16_SCAFFOLD_SCHEMA.properties.spec, 'spec');
  const { projectName, directoryPath, templateProjectPath, plc, hmi } = spec;
  if (!path.win32.isAbsolute(directoryPath) || !/^[A-Za-z]:[\\/]/.test(directoryPath)) {
    throw new Error('spec.directoryPath must be an absolute Windows drive path.');
  }
  if (!/^[A-Za-z]:[\\/].*\.ap16$/i.test(templateProjectPath)) {
    throw new Error('spec.templateProjectPath must be an absolute .ap16 file path.');
  }
  names([projectName], 'projectName');
  names([plc.name, hmi.name], 'devices');
  names([hmi.connectionName], 'hmi.connectionName');
  names(plc.sources.map((source) => source.name), 'plc.sources');
  names(plc.sources.flatMap((source) => source.blocks), 'plc.blocks');
  const plcTags = names(plc.tags.map((tag) => tag.name), 'plc.tags');
  const hmiTags = names(hmi.tags.map((tag) => tag.name), 'hmi.tags');
  names(hmi.screens.map((screen) => screen.name), 'hmi.screens');
  for (const tag of hmi.tags) {
    if (!plcTags.has(tag.plcTag.toLowerCase())) throw new Error('Unknown PLC tag: ' + tag.plcTag);
  }
  for (const screen of hmi.screens) {
    names(screen.fields.map((field) => field.name), screen.name + '.fields');
    for (const field of screen.fields) {
      if (!hmiTags.has(field.tag.toLowerCase())) throw new Error('Unknown HMI tag: ' + field.tag);
    }
  }

  return {
    spec,
    projectPath: path.win32.join(directoryPath, projectName, projectName + '.ap16'),
  };
}
