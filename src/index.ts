/**
 * Omni-Forger · 万物锻炉 —— 程序化 API 总入口
 *
 *   forge_scaffold  : 一句话 → 完整项目
 *   forge_obfuscate : AST 级代码混淆（反逆向防御）
 *   forge_pack      : 单文件封装 + 内存 VFS
 *   forge_verify    : 红蓝对抗自检 + 自动升级强度
 *
 * 「Omni-Forger：万物从无到有，且不可窥探。」
 * "Omni-Forger: all things forged from nothing — and beyond prying eyes."
 */
export { scaffold, parseSpec, ScaffoldResult } from './scaffold';
export { ProjectSpec, AppType, Framework, AuthMode, DbType } from './scaffold/intents';
export { obfuscate, obfuscateFile, transformCode, intensityDefaults, hasBabel, ObfuscateTreeOptions, ObfuscateTreeResult } from './obfuscate';
export { ObfuscateOptions, TransformResult, TransformStats, scanDeobfuscationRisks } from './obfuscate/babelEngine';
export { packProject, PackOptions, PackResult, RUNTIME_TEMPLATE } from './pack';
export { verifyBundle, decryptBundle, runFullPipeline, VerifyReport, FullPipelineReport } from './verify';
export { PROBES, runProbes } from './verify/probes';
