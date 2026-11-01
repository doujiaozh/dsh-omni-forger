/**
 * Omni-Forger · minimal logger (zero deps, ANSI-aware but harmless on legacy cmd).
 * 保持输出可控：SUCCESS / INFO / WARN / ERROR / DIM 五级。
 */
export type LogLevel = 'success' | 'info' | 'warn' | 'error' | 'dim';

const COLORS: Record<LogLevel, string> = {
  success: '\x1b[32m',
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  dim: '\x1b[90m',
};
const RESET = '\x1b[0m';

let verbose = true;

export function setVerbose(v: boolean): void {
  verbose = v;
}

export function log(level: LogLevel, msg: string): void {
  if (!verbose && level === 'dim') return;
  const stamp = new Date().toISOString().slice(11, 19);
  const prefix = `[${stamp}]`;
  if (process.env.OMNI_NO_COLOR) {
    console.log(`${prefix} ${msg}`);
  } else {
    console.log(`${COLORS[level]}${prefix} ${msg}${RESET}`);
  }
}

export function banner(text: string): void {
  const line = '═'.repeat(Math.max(text.length + 4, 40));
  console.log(`\n\x1b[35m╔${line}╗\n║  ${text}  ║\n╚${line}╝\x1b[0m\n`);
}
