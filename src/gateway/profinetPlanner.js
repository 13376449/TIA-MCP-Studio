/**
 * PROFINET 网络规划与设备校验器
 * 借鉴 OpennessProfinetEditor：检测 IPv4 格式、重复 IP、子网一致性、RFC 1123 设备名合法性并生成自动修复建议
 */

const DEFAULT_SUBNET_MASK = '255.255.255.0';

/**
 * 解析 IPv4 字符串为 32 位无符号整数，非法则返回 null
 * @param {string} ip
 * @returns {number | null}
 */
export function parseIpv4ToInt(ip) {
  if (typeof ip !== 'string') return null;
  const trimmed = ip.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return null;

  let value = 0;
  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = ((value << 8) | num) >>> 0;
  }
  return value;
}

/**
 * 校验子网掩码是否为合法的连续高位 1 掩码
 * @param {string} mask
 * @returns {number | null}
 */
function parseSubnetMaskToInt(mask) {
  const num = parseIpv4ToInt(mask);
  if (num === null || num === 0) return null;
  const inv = (~num) >>> 0;
  // 合法子网掩码取反加 1 应为 2 的幂
  if ((inv & (inv + 1)) !== 0) return null;
  return num;
}

/**
 * 按 RFC 1123 与 PROFINET IO 规范校验设备名称
 * @param {string} name
 * @returns {{ valid: boolean, reason?: string }}
 */
export function validateRfc1123DeviceName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    return { valid: false, reason: '设备名称不能为空。' };
  }
  const raw = name.trim();
  if (raw.length > 240) {
    return { valid: false, reason: '设备名称总长度不能超过 240 个字符。' };
  }
  if (raw !== raw.toLowerCase()) {
    return { valid: false, reason: 'PROFINET 设备名必须全部为小写字母（不允许大写字母）。' };
  }
  if (/[^a-z0-9.-]/.test(raw)) {
    return { valid: false, reason: 'PROFINET 设备名仅允许小写字母 a-z、数字 0-9、连字符 - 与点号 .。' };
  }

  const labels = raw.split('.');
  for (const label of labels) {
    if (!label || label.length > 63) {
      return { valid: false, reason: '每个域名标签长度必须在 1–63 个字符之间。' };
    }
    if (label.startsWith('-') || label.endsWith('-')) {
      return { valid: false, reason: '设备名标签首尾不能为连字符 `-`。' };
    }
    if (/^port-\d{3}(-\d{5})?$/.test(label)) {
      return { valid: false, reason: '不允许使用 PROFINET 保留前缀 `port-xxx`。' };
    }
  }

  if (/^\d+(\.\d+)*$/.test(raw)) {
    return { valid: false, reason: 'PROFINET 设备名不能为纯数字。' };
  }

  return { valid: true };
}

/**
 * 将任意名称自动转换为合法的 RFC 1123 PROFINET 设备名建议
 * @param {string} rawName
 * @param {number} index
 * @returns {string}
 */
export function suggestRfc1123Name(rawName, index = 0) {
  const base = String(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s/\\]+/g, '-')
    .replace(/[^a-z0-9.-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '');

  const labels = base
    .split('.')
    .map((seg) => seg.replace(/^-+|-+$/g, '').slice(0, 63))
    .filter(Boolean);

  let candidate = labels.join('.');
  if (!candidate || /^\d+(\.\d+)*$/.test(candidate) || /^port-\d{3}/.test(candidate)) {
    candidate = `pn-device-${index + 1}`;
  }
  return candidate.slice(0, 240);
}

/**
 * 校验 PROFINET 设备规划列表
 * @param {Array<{ name?: string, deviceName?: string, ip?: string, ipAddress?: string, subnetMask?: string, routerIp?: string, deviceType?: string }>} devices
 * @returns {{
 *   ok: boolean,
 *   total: number,
 *   validCount: number,
 *   errorCount: number,
 *   warningCount: number,
 *   errors: Array<{ index: number, deviceName: string, code: string, message: string, suggestion?: string }>,
 *   warnings: Array<{ index: number, deviceName: string, code: string, message: string }>,
 *   items: Array<object>,
 *   suggestedDevices: Array<object>
 * }}
 */
export function validateProfinetPlan(devices = []) {
  if (!Array.isArray(devices)) {
    return {
      ok: false,
      total: 0,
      validCount: 0,
      errorCount: 1,
      warningCount: 0,
      errors: [{ index: -1, deviceName: '', code: 'INVALID_INPUT', message: 'devices 必须为设备数组。' }],
      warnings: [],
      items: [],
      suggestedDevices: [],
    };
  }

  const errors = [];
  const warnings = [];
  const seenIps = new Map();
  const seenNames = new Map();
  const networkSubnets = new Map();
  const items = [];
  const suggestedDevices = [];

  devices.forEach((raw, index) => {
    const dev = raw && typeof raw === 'object' ? raw : {};
    const name = String(dev.name ?? dev.deviceName ?? '').trim();
    const ip = String(dev.ip ?? dev.ipAddress ?? '').trim();
    const subnetMask = String(dev.subnetMask ?? dev.subnet ?? DEFAULT_SUBNET_MASK).trim() || DEFAULT_SUBNET_MASK;
    const routerIp = dev.routerIp ? String(dev.routerIp).trim() : '';
    const deviceType = String(dev.deviceType ?? dev.type ?? 'IO-Device').trim();

    const itemErrors = [];
    const itemWarnings = [];

    // 1. 设备名 RFC 1123 校验
    const nameCheck = validateRfc1123DeviceName(name);
    let suggestedName = name;
    if (!nameCheck.valid) {
      suggestedName = suggestRfc1123Name(name, index);
      const err = {
        index,
        deviceName: name || `#${index + 1}`,
        code: 'INVALID_PROFINET_NAME',
        message: `设备 #${index + 1} 名称 '${name}' 不符合 RFC 1123：${nameCheck.reason}`,
        suggestion: suggestedName,
      };
      errors.push(err);
      itemErrors.push(err);
    } else if (seenNames.has(name)) {
      const firstIdx = seenNames.get(name);
      suggestedName = `${name}-${index + 1}`;
      const err = {
        index,
        deviceName: name,
        code: 'DUPLICATE_PROFINET_NAME',
        message: `设备 #${index + 1} 名称 '${name}' 与设备 #${firstIdx + 1} 重复。`,
        suggestion: suggestedName,
      };
      errors.push(err);
      itemErrors.push(err);
    } else {
      seenNames.set(name, index);
    }

    // 2. IPv4 格式与特殊地址校验
    const ipInt = parseIpv4ToInt(ip);
    const maskInt = parseSubnetMaskToInt(subnetMask);
    if (ipInt === null || ipInt === 0 || ipInt === 0xffffffff) {
      const err = {
        index,
        deviceName: name || `#${index + 1}`,
        code: 'INVALID_IPV4',
        message: `设备 #${index + 1} (${name || '未命名'}) 的 IPv4 地址 '${ip}' 无效。`,
      };
      errors.push(err);
      itemErrors.push(err);
    } else if (seenIps.has(ip)) {
      const firstIdx = seenIps.get(ip);
      const err = {
        index,
        deviceName: name || `#${index + 1}`,
        code: 'DUPLICATE_IP',
        message: `IP 地址冲突：设备 #${index + 1} (${name || '未命名'}) 与设备 #${firstIdx + 1} 使用了相同 IP '${ip}'。`,
      };
      errors.push(err);
      itemErrors.push(err);
    } else {
      seenIps.set(ip, index);
    }

    // 3. 子网掩码与子网一致性校验
    if (maskInt === null) {
      const err = {
        index,
        deviceName: name || `#${index + 1}`,
        code: 'INVALID_SUBNET_MASK',
        message: `设备 #${index + 1} 的子网掩码 '${subnetMask}' 非法。`,
      };
      errors.push(err);
      itemErrors.push(err);
    } else if (ipInt !== null) {
      const networkId = (ipInt & maskInt) >>> 0;
      if (!networkSubnets.has(networkId)) {
        networkSubnets.set(networkId, index);
      }

      if (routerIp) {
        const routerInt = parseIpv4ToInt(routerIp);
        if (routerInt === null) {
          const err = {
            index,
            deviceName: name || `#${index + 1}`,
            code: 'INVALID_ROUTER_IP',
            message: `设备 #${index + 1} 的网关地址 '${routerIp}' 格式非法。`,
          };
          errors.push(err);
          itemErrors.push(err);
        } else if (((routerInt & maskInt) >>> 0) !== networkId) {
          const warn = {
            index,
            deviceName: name || `#${index + 1}`,
            code: 'ROUTER_SUBNET_MISMATCH',
            message: `设备 #${index + 1} 的网关 '${routerIp}' 与设备 IP '${ip}' 不在同一子网。`,
          };
          warnings.push(warn);
          itemWarnings.push(warn);
        }
      }
    }

    items.push({
      index,
      name,
      ip,
      subnetMask,
      routerIp,
      deviceType,
      valid: itemErrors.length === 0,
      errors: itemErrors,
      warnings: itemWarnings,
    });

    suggestedDevices.push({
      name: suggestedName,
      ip,
      subnetMask,
      ...(routerIp ? { routerIp } : {}),
      deviceType,
    });
  });

  if (networkSubnets.size > 1) {
    warnings.push({
      index: -1,
      deviceName: 'ALL',
      code: 'SUBNET_MISMATCH',
      message: `检测到设备分布在 ${networkSubnets.size} 个不同子网中，PROFINET 实时通信建议所有 IO 设备处于同一子网。`,
    });
  }

  const validCount = items.filter((it) => it.valid).length;
  return {
    ok: errors.length === 0,
    total: devices.length,
    validCount,
    errorCount: errors.length,
    warningCount: warnings.length,
    errors,
    warnings,
    items,
    suggestedDevices,
  };
}

/**
 * 解析 PROFINET 设备 CSV 文本
 * @param {string} csvText
 * @returns {{ ok: boolean, devices: Array<object>, count: number, warnings: string[] }}
 */
export function parseProfinetCsv(csvText = '') {
  const clean = String(csvText || '').replace(/^\uFEFF/, '');
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { ok: false, devices: [], count: 0, warnings: ['CSV 至少需要包含表头与一行设备记录。'] };
  }

  const splitLine = (line) => {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase());
  const devices = [];
  const warnings = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });

    devices.push({
      name: row.name || row.devicename || row['设备名'] || '',
      ip: row.ip || row.ipaddress || row['ip地址'] || '',
      subnetMask: row.subnetmask || row.subnet || row['子网掩码'] || DEFAULT_SUBNET_MASK,
      routerIp: row.routerip || row.gateway || row['网关'] || '',
      deviceType: row.devicetype || row.type || row['类型'] || 'IO-Device',
    });
  }

  return {
    ok: true,
    devices,
    count: devices.length,
    warnings,
  };
}

/**
 * 将 PROFINET 设备列表格式化为带 UTF-8 BOM 的 CSV 字符串
 * @param {Array<object>} devices
 * @returns {string}
 */
export function formatProfinetCsv(devices = []) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = 'Name,IP,SubnetMask,RouterIP,DeviceType';
  const rows = (Array.isArray(devices) ? devices : []).map((d) =>
    [
      esc(d.name ?? d.deviceName ?? ''),
      esc(d.ip ?? d.ipAddress ?? ''),
      esc(d.subnetMask ?? d.subnet ?? DEFAULT_SUBNET_MASK),
      esc(d.routerIp ?? ''),
      esc(d.deviceType ?? d.type ?? 'IO-Device'),
    ].join(','),
  );
  return `\uFEFF${[header, ...rows].join('\r\n')}\r\n`;
}
