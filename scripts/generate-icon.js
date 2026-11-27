/**
 * 纯 Node.js 生成工业青绿科技风格的 256x256 + 64x64 多尺寸 build/icon.ico
 * 使用内置 node:zlib 生成标准 PNG-in-ICO，无需任何外部图像处理依赖
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_ICON = path.join(STUDIO_ROOT, 'build', 'icon.ico');

// 预计算 CRC32 查找表
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createPngBuffer(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const half = size / 2;
  const cornerRadius = size * 0.2;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter type 0

    for (let x = 0; x < size; x += 1) {
      const px = rowStart + 1 + x * 4;
      // 圆角矩形遮罩
      const dx = Math.max(0, Math.abs(x - half + 0.5) - (half - cornerRadius));
      const dy = Math.max(0, Math.abs(y - half + 0.5) - (half - cornerRadius));
      const distCorner = Math.hypot(dx, dy);

      if (distCorner > cornerRadius) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // 默认深石墨背景 #0B0F17
      let r = 11;
      let g = 15;
      let b = 23;
      const a = 255;

      const nx = x / size;
      const ny = y / size;

      // 外圈工业青绿边框 #00C4B4
      if (distCorner > cornerRadius - Math.max(2, size * 0.035)) {
        r = 0;
        g = 196;
        b = 180;
      } else {
        // 内部工业节点矩阵与 "T" 形 PLC 逻辑符号
        const inTopBar = ny >= 0.24 && ny <= 0.34 && nx >= 0.24 && nx <= 0.76;
        const inStem = ny >= 0.34 && ny <= 0.76 && nx >= 0.44 && nx <= 0.56;
        const inLeftNode = Math.hypot(nx - 0.28, ny - 0.62) <= 0.085;
        const inRightNode = Math.hypot(nx - 0.72, ny - 0.62) <= 0.085;
        const inConnLine = ny >= 0.59 && ny <= 0.65 && nx >= 0.28 && nx <= 0.72;

        if (inTopBar || inStem) {
          r = 0;
          g = 212;
          b = 194;
        } else if (inLeftNode || inRightNode) {
          r = 56;
          g = 189;
          b = 248;
        } else if (inConnLine) {
          r = 148;
          g = 163;
          b = 184;
        }
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function createIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

function main() {
  fs.mkdirSync(path.dirname(OUTPUT_ICON), { recursive: true });
  const png256 = createPngBuffer(256);
  const png64 = createPngBuffer(64);
  const icoBuffer = createIcoFromPngs([
    { size: 256, png: png256 },
    { size: 64, png: png64 }
  ]);
  fs.writeFileSync(OUTPUT_ICON, icoBuffer);
  console.log(`[generate-icon] 已生成多尺寸图标 (256x256, 64x64): ${OUTPUT_ICON} (${icoBuffer.length} bytes)`);
}

main();
