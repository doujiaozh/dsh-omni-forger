/**
 * Omni-Forger 自测（零测试框架依赖，Win7 安全）
 * 覆盖：字符串数组加密往返、探针误报、AST 混淆端到端、脚手架意图解析。
 * 运行：npm test（先 pretest 编译 dist）
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const { createVault, vaultAdd, vaultFinalize } = require(path.join(dist, 'obfuscate', 'stringCipher'));
const { transformCode } = require(path.join(dist, 'obfuscate', 'index'));
const { runProbes } = require(path.join(dist, 'verify', 'probes'));
const { parseSpec, scaffold } = require(path.join(dist, 'scaffold'));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  PASS  ' + name);
  } catch (e) {
    console.error('  FAIL  ' + name + '\n        ' + (e && e.message));
    process.exitCode = 1;
  }
}

console.log('\nstringCipher 编解码对称性');
test('ASCII / 正则源串 / 中文 / 长串 / 代理对 往返一致', () => {
  const samples = [
    'short',
    '((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29',
    'SELECT * FROM accounts WHERE id = ?',
    '数据库连接失败：请检查 DB_PATH 环境变量',
    'x'.repeat(500),
    'emoji 😀 and ünïcode',
    '',
  ];
  const vault = createVault();
  const idxs = samples.map((s) => vaultAdd(vault, s));
  vaultFinalize(vault);
  const decode = new Function(vault.bootstrap + ' return ' + vault.name + ';')();
  samples.forEach((s, i) => assert.strictEqual(decode(idxs[i]), s, '第 ' + i + ' 条样本解码不一致'));
});

console.log('\nverify 探针');
test('filename: 不再被误判为 manifest-keys', () => {
  const r = runProbes('var x = { filename: "a.js" };');
  assert.strictEqual(r.hits.filter((h) => h.probe.id === 'manifest-keys').length, 0);
});
test('真正的 package.json 键仍会被命中', () => {
  const r = runProbes('{"name":"app","main":"dist/index.js"}');
  assert.ok(r.hits.some((h) => h.probe.id === 'manifest-keys'));
});
test('明文 API 路由与密钥字面量会被命中', () => {
  const r = runProbes("app.get('/api/ledger'); const jwtSecret = 'hunter2hunter2';");
  assert.ok(r.hits.some((h) => h.probe.id === 'api-route'));
  assert.ok(r.hits.some((h) => h.probe.id === 'secret-literal'));
});

console.log('\nobfuscate 端到端');
test('明文常量/密钥消失，运行时解码正确，产物语法合法', () => {
  const src =
    "const API = '/api/ledger-accounts';\n" +
    "function secretKey() { return 'super-secret-value'; }\n" +
    'module.exports = { API: API, secretKey: secretKey };\n';
  const out = transformCode(src, 'demo.js', { intensity: 5 });
  assert.ok(out.code.indexOf('/api/ledger-accounts') < 0, 'API 路由明文仍残留在产物中');
  assert.ok(out.code.indexOf('super-secret-value') < 0, '密钥明文仍残留在产物中');
  assert.ok(out.code.indexOf('function secretKey') < 0, '函数名未被重命名');
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', out.code)(mod, mod.exports, require);
  assert.strictEqual(mod.exports.API, '/api/ledger-accounts');
  assert.strictEqual(mod.exports.secretKey(), 'super-secret-value');
});
test('插件自身探针在混淆产物上不命中高/中危项', () => {
  const src = "const r = '/api/users';\nconst jwtSecret = 'abcdef123456';\nmodule.exports = { r: r, s: jwtSecret };\n";
  const out = transformCode(src, 'demo2.js', { intensity: 5 });
  const r = runProbes(out.code);
  const bad = r.hits.filter((h) => h.probe.severity !== 'low');
  assert.strictEqual(bad.length, 0, '高危探针命中: ' + bad.map((h) => h.probe.id).join(','));
});

console.log('\nscaffold 意图解析');
test('一句话推理出框架/鉴权/数据库/实体', () => {
  const spec = parseSpec('做一个带 JWT 鉴权和 SQLite 的记账 API');
  assert.strictEqual(spec.type, 'api');
  assert.strictEqual(spec.auth, 'jwt');
  assert.strictEqual(spec.db, 'sqlite');
  assert.ok(spec.entities.indexOf('account') >= 0, '未识别出 account 实体');
});
test('落盘生成完整项目结构', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'omni-scaffold-'));
  try {
    const res = scaffold('做一个带 JWT 鉴权和 SQLite 的记账 API', { outDir: tmp, name: 'ledger-api' });
    const must = ['package.json', 'tsconfig.json', 'Dockerfile', '.env.example', 'src/index.ts', 'src/db.ts', 'src/middleware/auth.ts'];
    must.forEach((rel) => assert.ok(fs.existsSync(path.join(tmp, rel)), '缺少 ' + rel));
    assert.ok(res.files['.github/workflows/ci.yml'], '缺少 CI 工作流');
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {
      /* Win7 上偶发句柄占用，忽略 */
    }
  }
});

console.log('\n' + (process.exitCode ? 'SOME TESTS FAILED' : 'ALL TESTS PASSED') + ' (' + passed + ' passed)\n');
