# Feiyu Grind for Obsidian

An Obsidian desktop learning plugin ([Fisfzy/feiyu-grind](https://github.com/Fisfzy/feiyu-grind)) ported from [SenmuuuuW/dsh-Grind](https://github.com/SenmuuuuW/dsh-Grind) (`v0.5.2 @ e025ec17`). Connect local **ACP v1** agents (`dsh`, `codex`, `claude`, or any custom ACP CLI) through a local loopback **MCP** teaching bridge to plan courses, teach on an interactive whiteboard you can interrupt, run 460 interactive STEM labs and 21-domain dynamic chalk diagrams, practice quizzes/worked problems, and review with spaced repetition—all stored natively in your Obsidian vault.

![Interactive whiteboard with physics lab, dynamic chalk diagram, and math symbol pad in Obsidian](docs/assets/whiteboard-preview.png)

> [中文说明](#中文说明)

---

## Features

- **Native Study Home & Theme Integration**: Quick model/voice/about bar, Today card with 40-week study heatmap and stats, Continue strip with quick course management menu, Recall fan cards, 4-mode Composer (`Quick grasp`, `Long-term study`, `Exam review`, `Read a paper`), material picker (drag-and-drop, local files, Obsidian notes/folders, web/Bilibili courses, textbooks, course transfer packages), subject-cover shelf with search/pin/archive/30-day undoable trash, adapted to Obsidian light and dark theme variables.
- **Courses, Quizzes, Worked Problems & Spaced Review**: Diagnostic intake, editable course routes, single/multi-choice quizzes with review & skip, step-by-step homework (`work` / "I'm stuck here"), illustrated quiz/homework/recall figures across all 21 chalk domains + circuits + labs, `√x` math/physics/chemistry symbol pad, and one-click course start from the active note, editor selection, or file explorer context menu.
- **Interactive Whiteboard, 460 STEM Labs & 21-Domain Dynamic Chalk**: Step-by-step narrated playback, whole-line KaTeX formula healing and reading, 21-domain dynamic `chalk` diagrams with live partial revisions (`revise`), chemical apparatus (`ware`/`pipe`), 460 interactive physics/chemistry/math/biology/CS labs, dual DC/analog circuit workbench, circle/text-select questions, raise-hand Q&A following the active frame, freehand/highlighter/text annotations, and Feynman spoken retell.
- **Desktop Document & Web Pipelines**: Embedded offline PDF reader (Brotli-compressed inside `main.js`), image/scan import with opt-in macOS Vision OCR confirmation, optional LibreOffice Word/PPT conversion, paper & exam splitting, public web/Bilibili multi-part video course parsing, and everyday textbook topic matching.
- **Voice, Export & Read-Only DSH Migration**: System speech + 76 configurable voice services (domestic, international, local, and OpenAI-compatible) routed through Obsidian `requestUrl()` and timed WebSockets, offline single-file HTML export with `sha256` CSP, Markdown/cheatsheet export, privacy-filtered course packages, and read-only migration from `~/.dsh`.

## Requirements & Disclosures (Desktop Only)

- **Obsidian Desktop `>= 1.13.0`** (`isDesktopOnly: true`). Desktop-only is required because the plugin spawns a user-selected local ACP agent CLI subprocess and hosts a local-only loopback (`127.0.0.1`) MCP teaching bridge.
- **Local ACP Agent CLI**: Install and sign in to at least one supported CLI (`dsh`, `codex`, `claude`, or configure a custom ACP command in Settings).
- **Optional Local Tools**: LibreOffice (`soffice`) for Word/PPT conversion; macOS Vision for user-confirmed OCR on scanned PDFs/images.
- **Network Access Disclosure**:
  - All outbound HTTP requests use Obsidian's `requestUrl()`.
  - Network calls occur only when you enable or trigger the corresponding feature: Wikimedia Commons picture search (optional toggle in Settings), public web / Bilibili course import, and user-configured cloud TTS/ASR/web-search endpoints.
  - **No telemetry, analytics, or silent vault uploads.**
- **Privacy & Secret Storage**:
  - API keys (cloud TTS/ASR/provider secrets) are stored exclusively in Obsidian's `SecretStorage`, never written to vault Markdown files or exported course packages, and redacted from error logs.
  - Large local caches (TTS audio, optional local voice models) are kept outside your vault in the OS application support directory.
- **Bundle Size & Reproducible Build**:
  - `main.js` (~15.3 MB) embeds the Brotli-compressed offline PDF.js reader, 460 offline interactive lab scenes, 21-domain dynamic chalk renderers, and 62 WebP illustrations so installation requires only the standard 3 Obsidian files (`main.js`, `manifest.json`, `styles.css`).
  - Reproduce the exact build locally with Node.js 24 and pnpm 10.14:
    ```bash
    pnpm install --frozen-lockfile
    pnpm typecheck
    pnpm lint
    pnpm test
    pnpm build
    ```

## Installation

### Manual / Local Vault Testing
1. Create `<YourVault>/.obsidian/plugins/feiyu-grind/`.
2. Copy `main.js`, `manifest.json`, and `styles.css` into that folder.
3. Open **Settings → Community plugins**, reload plugins, enable **Feiyu Grind**, and configure your ACP agent backend in plugin settings.

### Commands (7)
- `Open learning home` / 打开学习主页
- `Continue last study` / 继续上次学习
- `Open spaced review` / 打开间隔复习
- `Start learning from current note` / 用当前笔记开始学习
- `Start learning from selection` / 用选中的内容开始学习
- `Open course share and export` / 打开课程分享与导出
- `Migrate history from DSH-Grind` / 从 DSH-Grind 迁移历史记录

## License & Attribution

- Plugin and ported source code: **MIT License** (see [LICENSE](LICENSE)).
- Bundled illustrations (`src/views/design/art/*.webp`): **CC BY-NC-SA 4.0** (non-commercial, attribution required) and third-party libraries (PDF.js Apache-2.0, KaTeX MIT, CS Self-Learning Guide MIT) — see [NOTICE](NOTICE) for full credits and terms.

---

## 中文说明

**Feiyu Grind（Obsidian 桌面版，仓库 [Fisfzy/feiyu-grind](https://github.com/Fisfzy/feiyu-grind)）** 是 [SenmuuuuW/dsh-Grind](https://github.com/SenmuuuuW/dsh-Grind) 的 Obsidian 原生移植版，已完整同步至上游 **`v0.5.2`（`e025ec17`）**。插件采用 **Obsidian 原生界面与 Vault 数据层 + ACP v1 多 Agent 后端 + 本机 loopback MCP 教学工具桥** 架构，仅产出标准三件套（`main.js`、`manifest.json`、`styles.css`），`isDesktopOnly: true`，`minAppVersion: 1.13.0`。

### 核心能力一览
- **1:1 学习主页**：快捷栏（模型 / 语音 / 关于）、今天区（40 周热力图、鼓励语气泡、鲸鱼娘立绘、DeepSeek 时间线）、首次无课输入框前置、续学卡 `...` 管理菜单、扇形回顾卡、四学法 Composer、资料托盘（本地文件 / Obsidian 笔记与目录 / B 站多 P 网课 / 教材 / 课程包导入）与学科封面书架。
- **完整课程与练习闭环**：短时间搞懂、长期自学、复习备考、读懂论文；摸底问答、路线编辑、多选小测与回看/跳过、课后过程题（`work` /「我卡在这里」）、全 21 域带图题、错题直接讲、`√x` 数学符号面板，以及从当前笔记 / 选区 / 右键菜单一键开课。
- **互动白板、460 实验、21 域 `chalk` 现场造图与模拟电路**：整条公式容错排版与朗读、21 个学科域现场动态造图与局部修订（`revise`）、化学仪器 `ware`/`pipe`、460 个物理/化学/数学/生物/计算机互动实验台、直流与模拟双通路电路工作台、圈选提问、批注保存与费曼语音复述。
- **76 种语音、桌面文档管线、离线分享与只读迁移**：76 种国内外/本地/兼容 TTS（全走 `requestUrl` 与 `SecretStorage`）、内嵌压缩 PDF 阅读器、macOS Vision OCR（需用户确认）、LibreOffice 转换、CSP `sha256` 零网络离线 HTML 与 `~/.dsh` 只读历史迁移。

### 安装到本机 Obsidian
1. 在 Vault 下创建目录：`<Vault>/.obsidian/plugins/feiyu-grind/`
2. 复制 `main.js`、`manifest.json`、`styles.css` 到该目录
3. 在 Obsidian「设置 → 第三方插件」启用 **Feiyu Grind**，在插件设置中配置已登录的 ACP Agent（`dsh` / `codex` / `claude` / 自定义命令）

### 多后端验证与交付报告
- 完整验收数据、SHA-256 校验与未验证项说明见 [交付报告](docs/release-report-v0.1.md)。
- 手动执行真实多后端闭环验收（会产生真实模型调用）：
  ```bash
  pnpm build
  OBSIDSH_GATE_C_REAL=1 OBSIDSH_GATE_C_BACKENDS=dsh,codex,claude pnpm vitest run tests/integration/gateCRealAcp.test.ts --reporter=verbose
  ```
