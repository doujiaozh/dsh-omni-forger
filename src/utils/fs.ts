import * as fs from 'fs';
import * as path from 'path';

/** 递归创建目录（兼容 Win7 / Node 14+）。 */
export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

/** 递归写入文件，自动创建父目录。 */
export function writeFileRecursive(file: string, content: string | Buffer): void {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content);
}

export interface WalkOptions {
  /** 命中即跳过的目录名 */
  excludeDirs?: string[];
  /** 仅保留这些扩展名（小写，含点）；为空表示全部 */
  includeExt?: string[];
  /** 排除的文件名 */
  excludeFiles?: string[];
}

/** 深度优先遍历目录，返回相对根目录的 posix 风格路径列表。 */
export function walkDir(root: string, opts: WalkOptions = {}): string[] {
  const excludeDirs = new Set(opts.excludeDirs ?? ['node_modules', '.git', 'dist', '.cache']);
  const excludeFiles = new Set(opts.excludeFiles ?? []);
  const includeExt = opts.includeExt?.map((e) => e.toLowerCase());
  const out: string[] = [];

  function visit(dir: string, rel: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const relChild = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (excludeDirs.has(ent.name)) continue;
        visit(path.join(dir, ent.name), relChild);
      } else if (ent.isFile()) {
        if (excludeFiles.has(ent.name)) continue;
        if (includeExt && !includeExt.includes(path.extname(ent.name).toLowerCase())) continue;
        out.push(relChild);
      }
    }
  }
  visit(root, '');
  return out.sort();
}

/** 判断路径是否存在（文件或目录）。 */
export function exists(p: string): boolean {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

/** 读取文件，失败返回 null。 */
export function readText(p: string): string | null {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}

/** ASCII 目录树打印（用于 scaffold 结果展示）。 */
export function printTree(files: string[]): string {
  const sorted = [...files].sort();
  const lines: string[] = [];
  for (const f of sorted) {
    const parts = f.split('/');
    const indent = '  '.repeat(parts.length - 1);
    lines.push(`${indent}${parts[parts.length - 1]}`);
  }
  return lines.join('\n');
}

/** 简单确定性哈希（用于生成标识符后缀，非密码学用途）。 */
export function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}

/** 随机十六进制字符串。 */
export function randHex(len: number): string {
  const chars = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * 16)];
  return s;
}
