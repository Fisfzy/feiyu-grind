# obsidsh-grind

DSH-Grind 的 Obsidian macOS 桌面版插件（完整版初稿 `v0.1.0`）。

形态架构：**Obsidian 原生学习界面与 Vault 数据层 + ACP v1 多 Agent 后端 + 本机 MCP 教学工具桥接**，最终仅打包为三文件发布产物（`main.js`、`manifest.json`、`styles.css`），`isDesktopOnly: true`，`minAppVersion: 1.13.0`。

## 当前状态（已同步上游 v0.5.2，2027-01-01）

- **上游基线**：已由 `0.4.2@71d59cd` 完整核对并同步至 `SenmuuuuW/dsh-Grind` **`origin/main@e025ec17`（包版本 `0.5.2`，跨越 172 commits）**；本仓库 `obsidsh-grind` 版本 `0.1.0`。
- **完整总装已到位**：
  - **1:1 原版 DSH 学习主页**：快捷栏（模型 / 语音 / 关于）、今天区（日期、鼓励语气泡、鲸鱼娘立绘、40 周学习热力图、学习统计、DeepSeek 模型时间线）、首次无课程时输入框前置（`a182f47a`）、续学卡 `...` 课程管理菜单（`aeb8711a` / `36613b4b`）、扇形回顾卡、Composer 四学法与完整资料托盘（拖放、本地文件、Obsidian 笔记/文件夹、网课/B站多P视频课/教材、课程转移包导入、目录勾选、扫描件 OCR 确认）、学科封面书架（筛选/搜索保留/置顶/改名/归档/30 天回收站与 8 秒撤销）及试听课，全面适配 Obsidian 浅色与深色主题变量，且支持进行中课程热切换模型/思考强度/后端。
  - **课程、诊断、多选小测、课后过程题与间隔复习**：短时间搞懂、长期自学、复习备考、读懂论文；摸底问答、知识图谱、路线生成与编辑；**多选小测与回看/跳过**、**课后过程题（`work` /「我卡在这里」）**、**小测/课后题/回顾全 21 域白板配图与电路/实验配图**、错题直接讲、**`√x` 数学/物理/化学符号面板**；支持从当前笔记、编辑器选区及文件右键菜单一键开课。
  - **互动白板、460 个实验、21 域 `chalk` 现场造图与模拟电路**：讲课播放/倍速/逐步推进、**整条公式排版与修复/朗读**、**21 个学科域 `chalk` 现场动态造图与局部修订（`revise`）**、化学仪器 `ware`/`pipe`、多色几何与防压线标注、举手画面追踪、答疑结尾完课修复、圈选/划词提问、画笔/荧光笔/橡皮/文字批注与自动保存；全部 **460 个互动实验台**（新增 8 大实验家族）与**直流/模拟电路双通路工作台**均已接入白板与带图题。
  - **桌面文档管线与网络资料**：内嵌压缩 PDF reader（单文件打包进 `main.js`）、PDF/图片/扫描件、macOS Vision OCR（需用户确认）、LibreOffice Word/PPT 转换、论文拆解与图表裁切、往年试卷拆题、逐页恢复；公开网页（含 gzip/br/deflate 解压 via `requestUrl`）、**B站多P视频课与分享口令链接提取**、口语化教材主题识别与推荐。
  - **76 种多服务商语音、费曼复述、分享导出与 DSH 只读迁移**：系统语音与 **76 种国内外/本地/兼容 TTS 服务**（19 国内 + 29 海外 + 26 本地 + 2 通用，经 `requestUrl` 与超时回收 WebSocket 路由，密钥仅存 Obsidian `SecretStorage` 并在报错中脱敏）、录音与 ASR/文字降级、Vault 外外部大文件缓存隔离；课后 Markdown、考前小抄、个人白板笔记、带 CSP `sha256` 零网络依赖的单课离线 HTML、课程转移包（隐私过滤，不含私密回答与密钥）、打印及只读 DSH 历史迁移（Schema 校验、剥离密钥、隔离备份损坏记录）。
  - **Obsidian 插件命令（7 条）**：`open-home`、`continue-study`、`open-review`、`learn-from-current-note`、`learn-from-selection`、`open-share-modal`、`migrate-dsh-history`，外加文件管理器右键菜单开课入口。

## 多后端真实 ACP 验证状态

| 后端 | ACP 控制面 | 完整 Gate C 真实模型闭环 | 说明 |
|---|---|---|---|
| **DSH ACP**（`dsh --profile acp`） | 通过（`dshRealBackend.test.ts` 每次 `pnpm test` 实测） | **通过**（真实 macOS Obsidian 实机亦通过） | 使用本机已登录的 `deepseek-account`（`deepseek-flash`）；`deepseek-official` 因未配置 `DEEPSEEK_API_KEY` 跳过/失败；2027-01-01 复跑时因代理网络瞬时抖动遇到 `DeepSeek Messages transport failed`（详见交付报告） |
| **Codex ACP**（`@agentclientprotocol/codex-acp`） | 通过 | **通过**（含重启 `session/resume` 复用） | 已在 Gate C 验证完整闭环；2027-01-01 复跑通过前 3 阶段（因会话关闭中断于第 4 阶段） |
| **Claude Code ACP**（`@agentclientprotocol/claude-agent-acp`） | `initialize` 与 `session/new` 通过 | **未通过/未验证：本机缺少 Claude 登录授权** | 首个 `session/prompt` 返回 `-32000 Authentication required`（本机未安装/未登录 `claude`） |

> 完整任务交付证据、功能覆盖矩阵、实机回归结果与未验证项见 [完整版初稿交付报告](docs/release-report-v0.1.md)。

## 安装到 macOS Obsidian

### 1. 环境与外部工具要求
- **Obsidian Desktop** `>= 1.13.0`（macOS）
- **至少一个已登录的 ACP Agent CLI**：
  - `dsh`（DeepSeek Harness，需完成登录或配置 `DEEPSEEK_API_KEY`）
  - 或 `codex`（需完成 Codex CLI 登录 / `config.toml` 配置）
  - 或 `claude`（需完成 Claude Code 登录）
- **可选桌面增强工具**：
  - Word / PPT 转换：本机安装 LibreOffice（`soffice`）
  - 扫描件本机 OCR：macOS 原生 Vision（自动检测，无需额外安装）
  - 云端 TTS / ASR / 网页搜索：在语音设置或插件设置中按需配置密钥（保存在 Obsidian `SecretStorage`，不写入 Vault）

### 2. 安装三件套
1. 在 Obsidian Vault 下创建插件目录：`<Vault>/.obsidian/plugins/obsidsh-grind/`
2. 将仓库根目录的三个产物复制到该目录：
   - `main.js`
   - `manifest.json`
   - `styles.css`
3. 在 Obsidian 设置 → 第三方插件中启用 **DSH Grind**，进入插件设置页选择 Agent 后端与 Vault 数据目录（默认 `DSH-Grind`）。

## 开发与验证命令

要求 Node.js 24（`>=24 <25`）、pnpm 10.14。

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

手动运行真实多后端 Gate C 闭环验收（会产生真实模型调用）：

```bash
pnpm build
OBSIDSH_GATE_C_REAL=1 OBSIDSH_GATE_C_BACKENDS=dsh,codex,claude pnpm vitest run tests/integration/gateCRealAcp.test.ts --reporter=verbose
```

## 规划与验收文档

- [完整版初稿交付报告（v0.1.0）](docs/release-report-v0.1.md)
- [迁移基线与功能矩阵](docs/baseline-matrix.md)
- [Gate C 集成与真实验收报告](docs/gate-c-verification.md)
- [完整版 Swarm one-shot 执行规划](docs/swarm-full-version-plan.md)
- [Obsidian 原生迁移与 ACP/MCP 实施规划](docs/migration-plan.md)
- [v0.1 one-shot 实施规格](docs/one-shot-v0.1.md)
