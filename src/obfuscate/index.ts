/**
 * Omni-Forger · forge_obfuscate 编排器
 *
 * 输入一个项目目录 → 逐文件混淆 → 输出到目标目录。
 * 引擎选择：优先 Babel AST；不可用或单文件解析失败时自动降级到 lite 词法引擎。
 * Win7 红线：全程纯 JS，Babel 全家桶也是纯 JS 实现，无任何原生编译。
 */
import * as fs from 'fs';
import * as path from 'path';
import { ObfuscateOptions, TransformResult, TransformStats, transformSource } from './babelEngine';
import { obfuscateLite } from './liteEngine';
import { readText, walkDir, writeFileRecursive } from '../utils/fs';
import { banner, log } from '../utils/log';

export interface ObfuscateTreeOptions {
  outDir: string;
  /** 混淆强度 1-5 */
  intensity?: number;
  /** 强制使用 lite 词法引擎 */
  lite?: boolean;
  /** 是否深入 node_modules（默认否） */
  includeDeps?: boolean;
}

export interface ObfuscateTreeResult {
  outDir: string;
  files: string[];
  stats: TransformStats;
  engine: 'babel' | 'lite' | 'mixed';
  notes: string[];
}

let babelProbe: boolean | null = null;
export function hasBabel(): boolean {
  if (babelProbe !== null) return babelProbe;
  try {
    require('@babel/parser');
    require('@babel/traverse');
    require('@babel/generator');
    babelProbe = true;
  } catch {
    babelProbe = false;
    log('warn', 'Babel 不可用，降级为 lite 词法引擎（能力子集：字符串加密/注释剥离/掐断泄露点）');
  }
  return babelProbe;
}

const CODE_EXT = new Set(['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts', '.tsx']);

export function intensityDefaults(intensity: number): ObfuscateOptions {
  const i = Math.max(1, Math.min(5, intensity));
  return {
    intensity: i,
    stringArray: true,
    deadCode: i >= 3,
    rename: i >= 3,
    unicodeNames: i >= 4,
    killEvalConsole: i >= 2,
    minify: i >= 3,
    minStringLength: i >= 5 ? 1 : 2,
  };
}

/** 内存级变换：代码 → 混淆代码（Babel 优先，解析失败降级 lite）。 */
export function transformCode(code: string, filename: string, options: ObfuscateOptions): TransformResult {
  if (hasBabel()) {
    try {
      return transformSource(code, filename, options);
    } catch (e) {
      log('warn', `AST 解析失败，降级 lite: ${filename} (${(e as Error).message})`);
      return obfuscateLite(code, filename, options);
    }
  }
  return obfuscateLite(code, filename, options);
}

export function obfuscateFile(filePath: string, outPath: string, options: ObfuscateOptions): TransformStats {
  const code = readText(filePath);
  if (code === null) throw new Error(`无法读取: ${filePath}`);
  const result = transformCode(code, path.basename(filePath), options);
  writeFileRecursive(outPath, result.code);
  if (result.notes.length > 0) {
    for (const note of result.notes) log('dim', `  ${path.basename(filePath)}: ${note}`);
  }
  return result.stats;
}

export function obfuscate(input: string, opts: ObfuscateTreeOptions): ObfuscateTreeResult {
  const inputAbs = path.resolve(input);
  const outDir = path.resolve(opts.outDir);
  const intensity = opts.intensity ?? 3;
  const options = intensityDefaults(intensity);
  const stats: TransformStats = {
    stringsEncrypted: 0,
    identifiersRenamed: 0,
    deadCodeInjected: 0,
    evalConsoleKilled: 0,
    engine: hasBabel() ? 'babel' : 'lite',
  };
  const notes: string[] = [];
  let engines = new Set<string>();
  let processed = 0;

  banner(`forge_obfuscate · intensity ${intensity}`);

  const isDir = fs.statSync(inputAbs).isDirectory();
  const files = isDir
    ? walkDir(inputAbs, {
        excludeDirs: ['node_modules', '.git', ...(opts.includeDeps ? [] : [])],
        excludeFiles: ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'],
      })
    : [path.basename(inputAbs)];

  for (const rel of files) {
    const srcAbs = isDir ? path.join(inputAbs, rel) : inputAbs;
    const outAbs = isDir ? path.join(outDir, rel) : outDir;
    const ext = path.extname(srcAbs).toLowerCase();

    if (!CODE_EXT.has(ext)) {
      // 非代码文件原样保留（schema.sql / package.json / Dockerfile …）
      const content = readText(srcAbs);
      if (content !== null) writeFileRecursive(outAbs, content);
      continue;
    }

    const fileStats = obfuscateFile(srcAbs, outAbs, options);
    stats.stringsEncrypted += fileStats.stringsEncrypted;
    stats.identifiersRenamed += fileStats.identifiersRenamed;
    stats.deadCodeInjected += fileStats.deadCodeInjected;
    stats.evalConsoleKilled += fileStats.evalConsoleKilled;
    engines.add(fileStats.engine);
    processed++;
  }

  const engine: 'babel' | 'lite' | 'mixed' =
    engines.has('babel') && engines.has('lite') ? 'mixed' : engines.has('babel') ? 'babel' : 'lite';

  log('success', `混淆完成: ${processed} 个代码文件 → ${outDir}`);
  log(
    'dim',
    `字符串加密 ${stats.stringsEncrypted} · 重命名 ${stats.identifiersRenamed} · 死代码 ${stats.deadCodeInjected} · 泄露点掐断 ${stats.evalConsoleKilled}`
  );
  if (stats.evalConsoleKilled === 0 && intensity >= 2) {
    notes.push('未发现 eval/console 调用（代码可能已经很干净）');
  }

  return { outDir, files, stats, engine, notes };
}
