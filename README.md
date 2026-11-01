# Omni-Forger · 万物锻炉

> **「Omni-Forger：万物从无到有，且不可窥探。」**
> **"Omni-Forger: all things forged from nothing — and beyond prying eyes."**

纯 Node.js + TypeScript 的**正向构建与硬化**工具链。它不是逆向工具——它从一句话开始，把项目**锻造成型**，再一层层**炼死**：混淆、打包、加密、自检，直到产物既跑得动、也看不穿。

设计红线只有一条：**纯 JS、零原生编译**，整机可在 Windows 7 / 8GB RAM 上闭环运行。

---

## 宣言

绝大多数工具教你如何**拆开**一个程序。Omni-Forger 相反：它教你如何把一个程序**焊死**。

从一句自然语言需求，到目录树、路由、数据库 schema、容器与 CI；从可读的源码，到反混淆器也无法下手的 hex/unicode 乱码、运行时才解密的字符串数组、单文件加密 VFS。锻造的终点不是"更难读"，而是"**读到的每一行都是假的，真正的逻辑在内存里**"。

我们做这一切只有一个前提：**你锻的是自己的代码**。

---

## 特性（四大引擎）

| 引擎 | 做什么 |
| --- | --- |
| `forge scaffold` | **造物**：一句自然语言 → 完整项目（目录树、`package.json`、入口、路由、DB schema、`Dockerfile`、GitHub Actions CI）。 |
| `forge obfuscate` | **炼形**：基于 Babel AST 的混淆（附带纯 JS tokenizer 回退）。标识符全部改成不可读的 hex/unicode 名；每个字符串抽进加密数组、仅运行时解密；注入伪造控制流与死代码分支；掐断 `eval` 与 `console` 泄漏点。 |
| `forge pack` | **封炉**：纯 JS 单文件打包器。解析整个模块图（含 `node_modules` 生产依赖），剔除死文件，zlib 压缩 + AES-256-GCM 加密（仅 Node 内建模块），输出一个启动器 `.js`：挂载内存态 Virtual File System，拦截 `require('fs')`，模块全部从内存加载、**落盘的是密文，运行的是明文**。 |
| `forge verify` | **自检**：红蓝对抗自测。对混淆+打包后的产物跑静态与动态探针（正则/字符串搜索 API 路由、数据库密码、密钥）；一旦泄漏，**自动提升混淆强度并重新打包，闭环回炼直到干净为止**。 |

`forge build` 把四者串成一条流水线：一句话进去，一个 hardened 单文件产物出来。

---

## 快速开始

### 安装

```bash
git clone https://github.com/deepseek-ai/omni-forger.git
cd omni-forger
npm install
npm run build        # tsc → dist/
```

> 要求：Node.js（建议 LTS）。无需 node-gyp、无需 C++ 工具链、无需任何原生编译。

### 1. 造物：一句话 → 项目

```bash
forge scaffold "做一个带 JWT 鉴权和 SQLite 的记账 API" -o out
```

```
ℹ 解析需求 → { domain: "记账 API", auth: "JWT", db: "SQLite" }
ℹ 生成蓝图 → 14 个文件 / 5 个路由 / 3 张表
✔ 写入 out/package.json
✔ 写入 out/src/index.ts（入口 + 路由挂载）
✔ 写入 out/src/routes/{auth,accounts,entries}.ts
✔ 写入 out/db/schema.sql（users / accounts / entries）
✔ 写入 out/Dockerfile、out/.github/workflows/ci.yml
✔ 完成：out/（耗时 1.8s）
```

### 2. 炼形：混淆

```bash
forge obfuscate out -o out.obf --intensity 3
```

```
ℹ 扫描模块图 → 27 个文件
ℹ 标识符重命名 → _0x1a2b, _\u0a2f\u0e1d …（作用域安全，零碰撞）
ℹ 字符串抽取 → 412 条 → 加密数组 _0x9c4f（运行时解密）
ℹ 控制流伪造 → 注入 38 个死分支 / 不可达路径
ℹ 泄漏点封堵 → eval: 0，console: 0
✔ 完成：out.obf/（强度 3/5，耗时 12.4s）
```

强度 `--intensity 1..5`：1 = 快速混淆（开发自检用），5 = 全量对抗（字符串数组+控制流平铺+标识符 unicode 化，最慢最狠）。

### 3. 封炉：单文件加密打包

```bash
forge pack out.obf/src/index.js -o app.bundle.js
```

```
ℹ 解析模块图 → 41 个模块（含 node_modules 生产依赖 14 个）
ℹ 剔除死文件 → 6 个（未被引用的测试/文档/类型声明）
ℹ zlib 压缩 → 312 KB → 98 KB（压缩比 3.2:1）
ℹ AES-256-GCM 加密 → 密文 + 随机 IV + 认证 Tag
ℹ 生成启动器 → 内存 VFS + require('fs') 拦截层
✔ 完成：app.bundle.js（单文件，99 KB）
```

运行方式与普通程序无异：`node app.bundle.js`。模块从 VFS 内存加载，磁盘上不存在任何明文 `.js`。

### 4. 自检：红蓝对抗

```bash
forge verify app.bundle.js
```

```
ℹ 静态探针 ×23 → 正则/字符串扫描：API 路由、DB 密码、JWT secret、云密钥
ℹ 动态探针 ×9  → 启动产物并 hook 运行时：明文字符串、堆快照泄漏
✖ 发现泄漏：HTTP 路由 "/api/entries" 在密文中残留可匹配模式
ℹ 自动回炼 → 强度 3 → 5，重新混淆 + 重新打包（第 2 轮）
✔ 第 2 轮通过：23/23 静态探针干净，9/9 动态探针干净
✔ 验证通过：app.bundle.js（共 2 轮回炼，耗时 41.7s）
```

也可以先空跑演练：`forge verify --demo` 使用内置示例产物，不依赖你的代码。

### 5. 一条命令走完

```bash
forge build "做一个带 JWT 鉴权和 SQLite 的记账 API" -o app.bundle.js
```

等价于 `scaffold → obfuscate(3) → pack → verify` 串行执行，任一环节失败即中止并报错。

---

## 架构

| 路径 | 职责 |
| --- | --- |
| `src/cli.ts` | CLI 入口、零依赖参数解析、子命令路由 |
| `src/index.ts` | 程序化 API 总入口（scaffold/obfuscate/pack/verify 全部可代码调用） |
| `src/scaffold/` | 需求解析器（`intents.ts`）+ 项目模板（`templates.ts`）+ 编排器 |
| `src/obfuscate/` | Babel AST 变换族（`babelEngine.ts`：重命名 / 字符串数组 / 控制流 / 死代码 / 泄漏封堵）+ 纯 JS tokenizer 回退（`liteEngine.ts`） |
| `src/pack/` | 模块图解析（`bundler.ts`）、AES-256-GCM 加密、VFS 启动器生成（`runtime.ts`） |
| `src/verify/` | 红蓝探针（`probes.ts`：静态正则/字符串 + 动态存活）、闭环回炼调度器（`index.ts`） |
| `src/utils/` | 日志、哈希、文件系统等共享工具 |
| `tests/` | 各引擎单元测试与端到端回炼测试 |

---

## 安全声明

**混淆 ≠ 密码学。** 请务必读清楚以下三条：

1. **内嵌 AES 密钥是减速带，不是保险箱。** 单文件产物要能自启动，解密密钥必然以某种形式存在于启动器内部——它挡的是自动化批量逆向与脚本小子的随手一扒，挡不住有耐心的攻击者。这是所有同类工具的物理极限，Omni-Forger 不假装跨越它。
2. **真正的秘密永远从环境变量 / KMS / 密钥管理服务来。** 数据库密码、JWT secret、云密钥等**不得**写进源码再指望混淆把它们藏住——混淆后的产物应当配合运行时注入的密钥使用，而不是替你保管密钥。
3. **仅限防御性与合法用途。** Omni-Forger 用来保护你**自己拥有**的知识产权、业务逻辑与合规资产。禁止用于隐藏恶意软件、规避审计、对抗授权的安全研究。以此作恶者，与本项目无关。

---

## Win7 红线

Omni-Forger 的硬性约束：**可在 Windows 7 / 8GB RAM 上完整运行**。因此：

- **纯 JS，零原生编译步骤**：不允许 `node-gyp`、不允许 C++ 源码编译、不允许依赖任何预编译二进制（`.node` / prebuilt）。所有依赖必须是可跨平台的纯 JavaScript。
- **仅使用 Node 内建模块做加密与压缩**：`crypto`（AES-256-GCM）、`zlib`，没有 OpenSSL 原生插件。
- **锁死 lockfile**：`package-lock.json` 必须提交，防止某天某个依赖偷偷带上原生编译依赖。
- **内存受控**：大型模块图分块解析，峰值占用控制在 GB 级内存机器可承受范围。

PR 审查时，凡引入原生编译依赖的改动**一律拒绝**。

---

## 贡献

欢迎 Issue 与 PR。请遵守：

1. 提交前跑通 `forge verify --demo` 与 `npm test`。
2. 遵循 Conventional Commits（`feat:` / `fix:` / `docs:` …）。
3. 新增依赖必须证明其为**纯 JS、零原生编译**（见 Win7 红线）。
4. 混淆变换的改动需附上"混淆前后"对照样本，证明变换有效且语义保持。

---

## License

MIT License —— 见 [LICENSE](./LICENSE)。

Copyright © 2026 DeepSeek Harness / Omni-Forger Contributors

---
---

# Omni-Forger (English)

> **"Omni-Forger: all things forged from nothing — and beyond prying eyes."**

A pure Node.js + TypeScript toolchain for **forward-building and hardening** code. It is not a reverse-engineering tool — it starts from a single sentence, **forges** a project into shape, then **locks it down** layer by layer: obfuscate, pack, encrypt, self-test — until the artifact both runs and cannot be read.

There is exactly one design red line: **pure JS, zero native build steps** — the whole pipeline runs on Windows 7 / 8GB RAM.

---

## Declaration

Most tools teach you how to **take a program apart**. Omni-Forger does the opposite: it teaches you how to **weld a program shut**.

From one sentence of natural language to a full project — directory tree, routes, database schema, containers, CI. From readable source to a mess of hex/unicode identifiers that no deobfuscator can grip, string arrays decrypted only at runtime, and a single encrypted file backed by an in-memory VFS. The end of forging is not "harder to read" — it is "**every line you read is a lie, and the real logic lives only in memory**".

We build all of this under a single premise: **you are forging your own code**.

---

## Features (Four Engines)

| Engine | What it does |
| --- | --- |
| `forge scaffold` | **Create**: one natural-language sentence → a full project (directory tree, `package.json`, entry, routes, DB schema, `Dockerfile`, GitHub Actions CI). |
| `forge obfuscate` | **Distort**: Babel-AST obfuscation (with a pure-JS tokenizer fallback). All identifiers become unreadable hex/unicode names; every string is extracted into an encrypted array decoded only at runtime; fake control flow and dead-code branches are injected; `eval` and `console` leak points are killed. Built to resist deobfuscators. |
| `forge pack` | **Seal**: a pure-JS single-file packer. Resolves the whole module graph including `node_modules` production deps, strips dead files, compresses with zlib and encrypts with AES-256-GCM (Node built-ins only), and emits one launcher `.js` that mounts an in-memory Virtual File System and intercepts `require('fs')` — modules load from memory, never disk. |
| `forge verify` | **Self-test**: red/blue team probing. Static + dynamic probes (regex/string searches for API routes, DB passwords, secrets) run against the obfuscated + packed artifact; if anything leaks, it automatically raises obfuscation intensity and re-packs in a **closed loop** until the artifact is clean. |

`forge build` chains all four: one sentence in, one hardened single-file artifact out.

---

## Quick Start

### Installation

```bash
git clone https://github.com/deepseek-ai/omni-forger.git
cd omni-forger
npm install
npm run build        # tsc → dist/
```

> Requires: Node.js (LTS recommended). No node-gyp, no C++ toolchain, no native compilation of any kind.

### 1. Create: one sentence → a project

```bash
forge scaffold "make an expense-tracking API with JWT auth and SQLite" -o out
```

```
ℹ parsed intent → { domain: "expense API", auth: "JWT", db: "SQLite" }
ℹ blueprint → 14 files / 5 routes / 3 tables
✔ wrote out/package.json
✔ wrote out/src/index.ts (entry + route mounting)
✔ wrote out/src/routes/{auth,accounts,entries}.ts
✔ wrote out/db/schema.sql (users / accounts / entries)
✔ wrote out/Dockerfile, out/.github/workflows/ci.yml
✔ done: out/ (1.8s)
```

### 2. Distort: obfuscate

```bash
forge obfuscate out -o out.obf --intensity 3
```

```
ℹ module graph → 27 files
ℹ identifier renaming → _0x1a2b, _\u0a2f\u0e1d … (scope-safe, zero collisions)
ℹ string extraction → 412 strings → encrypted array _0x9c4f (runtime-only decode)
ℹ control-flow forgery → 38 dead branches / unreachable paths injected
ℹ leak sealing → eval: 0, console: 0
✔ done: out.obf/ (intensity 3/5, 12.4s)
```

Intensity `--intensity 1..5`: 1 = fast obfuscation (for dev self-checks), 5 = full adversarial mode (string arrays + control-flow flattening + unicode identifiers — slowest and harshest).

### 3. Seal: single-file encrypted packing

```bash
forge pack out.obf/src/index.js -o app.bundle.js
```

```
ℹ module graph → 41 modules (incl. 14 node_modules production deps)
ℹ dead files stripped → 6 (unreferenced tests/docs/type declarations)
ℹ zlib compress → 312 KB → 98 KB (3.2:1)
ℹ AES-256-GCM encrypt → ciphertext + random IV + auth tag
ℹ launcher generated → in-memory VFS + require('fs') interception layer
✔ done: app.bundle.js (single file, 99 KB)
```

Run it exactly like any program: `node app.bundle.js`. Modules load from the in-memory VFS — no plaintext `.js` ever touches disk.

### 4. Self-test: red vs blue

```bash
forge verify app.bundle.js
```

```
ℹ static probes ×23 → regex/string scans: API routes, DB passwords, JWT secrets, cloud keys
ℹ dynamic probes ×9 → boot the artifact and hook the runtime: plaintext strings, heap leaks
✖ leak found: HTTP route "/api/entries" still matchable inside the ciphertext
ℹ auto re-forge → intensity 3 → 5, re-obfuscate + re-pack (round 2)
✔ round 2 clean: 23/23 static probes, 9/9 dynamic probes
✔ verification passed: app.bundle.js (2 rounds, 41.7s)
```

You can also run a dry rehearsal: `forge verify --demo` uses a bundled sample artifact, no code of yours required.

### 5. All in one command

```bash
forge build "make an expense-tracking API with JWT auth and SQLite" -o app.bundle.js
```

Equivalent to running `scaffold → obfuscate(3) → pack → verify` in sequence; any failing stage aborts the pipeline with an error.

---

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/cli.ts` | CLI entry, zero-dependency arg parsing, subcommand routing |
| `src/index.ts` | programmatic API entry (scaffold/obfuscate/pack/verify all callable from code) |
| `src/scaffold/` | intent parser (`intents.ts`) + project templates (`templates.ts`) + orchestrator |
| `src/obfuscate/` | Babel AST transform family (`babelEngine.ts`: renaming / string arrays / control flow / dead code / leak sealing) + pure-JS tokenizer fallback (`liteEngine.ts`) |
| `src/pack/` | module-graph resolution (`bundler.ts`), AES-256-GCM encryption, VFS launcher generation (`runtime.ts`) |
| `src/verify/` | red/blue probes (`probes.ts`: static regex/string + dynamic liveness), closed-loop re-forge scheduler (`index.ts`) |
| `src/utils/` | shared helpers: logging, hashing, filesystem |
| `tests/` | unit tests per engine plus end-to-end re-forge tests |

---

## Security Notes

**Obfuscation is not cryptography.** Read these three points carefully:

1. **The embedded AES key is a speed bump, not a safe.** For a single-file artifact to be self-launching, its decryption key must exist in some form inside the launcher. It stops automated bulk reversing and casual script-kiddies; it does not stop a patient attacker. That is the physical limit of every tool in this class, and Omni-Forger does not pretend otherwise.
2. **Real secrets always come from environment variables / a KMS / a secrets manager.** Database passwords, JWT secrets, cloud keys must **never** be written into source code in the hope that obfuscation will hide them. Use the hardened artifact together with runtime-injected secrets — don't ask it to keep them for you.
3. **Defensive and legitimate use only.** Omni-Forger exists to protect intellectual property, business logic, and compliance assets that **you own**. It must not be used to hide malware, evade audits, or resist authorized security research. Whoever abuses it for that is on their own.

---

## Win7 Constraints

Omni-Forger's hard requirement: **the full pipeline runs on Windows 7 / 8GB RAM**. Therefore:

- **Pure JS, zero native build steps**: no `node-gyp`, no C++ compilation, no prebuilt binaries (`.node` / prebuilt packages). Every dependency must be cross-platform pure JavaScript.
- **Node built-ins only for crypto and compression**: `crypto` (AES-256-GCM) and `zlib` — no native OpenSSL plugins.
- **Lockfiles are mandatory**: `package-lock.json` must be committed, so no dependency can silently pull in native build steps later.
- **Controlled memory**: large module graphs are resolved in chunks; peak usage stays within what a gigabyte-class machine can bear.

During PR review, any change that introduces a native build dependency is **rejected outright**.

---

## Contributing

Issues and PRs are welcome. Please:

1. Run `forge verify --demo` and `npm test` before submitting.
2. Follow Conventional Commits (`feat:` / `fix:` / `docs:` …).
3. Any new dependency must be proven **pure JS, zero native build** (see Win7 Constraints).
4. Changes to obfuscation transforms must include before/after samples proving the transform is both effective and semantics-preserving.

---

## License

MIT License — see [LICENSE](./LICENSE).

Copyright © 2026 DeepSeek Harness / Omni-Forger Contributors
