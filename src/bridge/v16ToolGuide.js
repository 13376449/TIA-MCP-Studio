import fs from 'node:fs';

const guideUrl = new URL('../../docs/V16_MCP_TOOL_GUIDE.md', import.meta.url);
let guide;

export function getV16ToolGuide(toolName) {
  if (!guide) {
    const markdown = fs.readFileSync(guideUrl, 'utf8');
    const [decisionTree, ...sections] = markdown.split(/^## (?=bridge_|gateway_status|preflight_|tia_)/m);
    const entries = new Map(sections.map((section) => {
      const endOfTitle = section.indexOf('\n');
      const name = section.slice(0, endOfTitle).trim();
      const body = section.slice(endOfTitle + 1).trim();
      const requests = Array.from(body.matchAll(/^\x60{3}json\r?\n([\s\S]*?)^\x60{3}/gm),
        ([, json]) => JSON.parse(json));
      return [name, { toolName: name, markdown: body, requests }];
    }));
    guide = { decisionTree: decisionTree.trim(), entries };
  }
  if (toolName === undefined) return { decisionTree: guide.decisionTree, tools: Array.from(guide.entries.keys()) };
  const entry = guide.entries.get(toolName);
  if (!entry) throw new TypeError('Unknown V16 MCP tool name. Omit toolName to list available entries.');
  return structuredClone(entry);
}
