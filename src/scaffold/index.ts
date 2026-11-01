/**
 * Omni-Forger · forge_scaffold 编排器
 * 一句话 → ProjectSpec → 文件集 → 落盘 → 打印目录树
 */
import * as path from 'path';
import { parseIntent, ProjectSpec } from './intents';
import { buildFiles } from './templates';
import { ensureDir, printTree, writeFileRecursive } from '../utils/fs';
import { banner, log } from '../utils/log';

export interface ScaffoldResult {
  spec: ProjectSpec;
  files: Record<string, string>;
  outDir: string;
}

export function parseSpec(input: string, opts: { outDir?: string; name?: string } = {}): ProjectSpec {
  return parseIntent(input, opts);
}

export function scaffold(input: string, opts: { outDir: string; name?: string }): ScaffoldResult {
  const spec = parseIntent(input, opts);
  const outDir = path.resolve(opts.outDir);
  const files = buildFiles(spec);

  banner(`forge_scaffold · ${spec.name}`);
  log('info', `意图: ${input}`);
  log(
    'dim',
    `类型=${spec.type} 框架=${spec.framework} 鉴权=${spec.auth ?? 'none'} 数据库=${spec.db ?? 'none'} ` +
      `WS=${spec.websocket} GraphQL=${spec.graphql} 实体=[${spec.entities.join(', ')}]`
  );

  for (const [rel, content] of Object.entries(files)) {
    writeFileRecursive(path.join(outDir, rel), content);
  }
  // SQLite 项目需要 data 目录占位（运行时由 db.ts 创建）
  if (spec.db === 'sqlite') ensureDir(path.join(outDir, 'data'));

  log('success', `已生成 ${Object.keys(files).length} 个文件 → ${outDir}`);
  console.log('\n' + printTree(Object.keys(files)) + '\n');

  return { spec, files, outDir };
}
