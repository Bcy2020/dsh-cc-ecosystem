# Changelog

本仓库遵循 [Conventional Commits](https://www.conventionalcommits.org/);版本号按各包独立递增。

> The following note describes the previously published releases; the v0.9.1 change below supersedes it.

> [!IMPORTANT]
> **`v0.3.1` 起同时兼容 DSH `0.1.5-rc.2` 与 `0.2.0-rc.2` —— 双宿主,一条版本线。**
> `v0.3.0` 只绑定 0.1.5 的宿主契约,在 0.2.0 上会被安装闸直接拒绝
> (`Plugin … is incompatible with dsh 0.2.0-rc.2`)。
> DSH 仍停留在 `0.1.0-rc.7` ~ `0.1.1-rc.2` 的用户**请勿升级到 `v0.3.x`**,继续使用 `v0.1.x`
> (cc-permissions `v0.2.x`);`v0.3.1` 起不再需要为新旧宿主维护两条版本线。

## v0.9.1 — 解除 DSH RC 版本锁

**协同发版**：`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.9.1**，`cc-permissions` **0.10.1**，`dsh-cc-memory` **0.5.1**。

- 修复 issue #54 的后续问题：`0.9.0` 把 `engines.dsh` 精确锁在 `0.3.0-rc.2`，DSH 升级到 `0.3.0-rc.3` / `0.3.0-rc.4` 后插件会被安装闸拒绝。现在改为 `>=0.3.0-rc.2 <0.4.0-0`，覆盖 0.3 系列的 RC 与正式版，仍拒绝 0.1.x / 0.2.x 和 0.4 及以上。
- 同步解除其余精确版本声明：hooks 依赖的 `@deepseek-ai/dsh-hook-protocol` 改为 `^0.3.0-rc.2`，`@deepseek-ai/dsh-llm` / `@deepseek-ai/dsh-subprocess` 的 peer 范围改为同一段 0.3 范围，避免严格解析时再次因精确版本冲突。
- 运行时行为与 `0.9.0` 相同，仅解除版本限制。已在 DSH `0.3.0-rc.4` 上验证：无需版本豁免即可安装，六个适配器全部加载。

## v0.9.0 — DSH 0.3.0-rc.2（破坏性变更）

- 仅面向 DSH `0.3.0-rc.2`，不再支持 0.1.x / 0.2.x；hooks 使用同版本官方协议。已发布的 0.8.0 不包含此变更。
- 版本：hooks / skills / agents / MCP / 全家桶 `0.9.0`，permissions `0.10.0`，memory `0.5.0`；全家桶依赖这些新版本，避免解析回旧适配器。loader `0.9.0`。

## v0.8.0 — 接入 Setup（24/31）

**协同发版**：`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.8.0**，`cc-permissions` **0.9.0**，`dsh-cc-memory` **0.4.0**。

- 参考 Claude Code 的 Setup 行为，新增 `/cc-setup` 和 `/cc-setup maintenance`，在当前会话运行匹配的 Setup hooks 并传递 `additionalContext`。DSH 没有对应的 Claude Code CLI 入口，故需手动触发；支持命令服务的宿主才会显示该命令。
- `DirectoryAdded` 暂未接入：登记独立工作区不能为当前会话添加目录。其余六个事件仍需宿主提供与 Claude Code 语义相符的扩展点。
- Setup hook 启动失败时会报告非阻断错误及简短错误信息；附加上下文带有来源标签。桌面端已验证两种触发方式及上下文注入，标签本身尚未在桌面端复验。

## v0.7.2 — 接入 `FileChanged` / `ConfigChange`(23/31)

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.7.2**,
`cc-permissions` **0.8.2**,`dsh-cc-memory` **0.3.2**。

`cc-hooks` 的事件覆盖从 21/31 提升到 23/31,接上两个由磁盘驱动的 CC 事件:

- **`FileChanged`** ← 随插件带的文件监视(chokidar v4)。监视集 = hook 的 `matcher` 字面文件名(按 `|` 切分,相对路径锚 `cwd`)+ hook 通过 `watchPaths` 追加的路径;`change` / `add` / `unlink` 原样交给 hook,载荷里是绝对路径。
- **`ConfigChange`** ← 监视三层 settings 与 `.claude/{skills,commands,agents,hooks}`,分别映射到 CC 的 `user_settings` / `project_settings` / `local_settings` / `skills`。**返回 `block`(exit 2)时,这次变更不只被 hook 拒绝,也不会进入运行中的会话** —— 权限、技能/命令、子代理目录都保持旧快照。
- 监视器只在会话的 hooks 包含 `ConfigChange` / `FileChanged` / `CwdChanged` 时启动;配置项 `enableWatch: false` 可关闭。`hooks/hooks.json` 的改动会在打开的会话里即时重载配置,但不作为 `ConfigChange` 来源(它不是 CC 的来源)。

**修复**:放行一次配置变更后,适配器会作废缓存、在下一次读取时重新读盘 —— 这期间落盘、随后**被拦下**的修改会被一起读进来,拦截等于失效。现在门激活期间适配器只服务"最后一次放行后预热"的快照,读路径不碰磁盘;放行时立刻预热,变更事件串行处理。

**验证**:新增 W3 单测与跨包门测试;Windows 全量 462/463(唯一失败是既有的 jsdom 缺失),WSL 子集 18/18。在 DSH 真机上验证:文件增改删都带绝对路径;放行的设置修改即时生效;`project_settings` 的 `ConfigChange` 被拦后,磁盘上删掉的权限规则仍然生效、会话不中断。

**注意**:pwsh 下写权限规则要用 `Bash(Remove-Item *)` —— CC 会先把 `rm` 规范化为 `Remove-Item`,`Bash(rm *)` 不匹配。

## v0.7.1 — 再接线 5 个合成事件(21/31)

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.7.1**,
`cc-permissions` **0.8.1**,`dsh-cc-memory` **0.3.1**。

`cc-hooks` 的事件覆盖从 16/31 提升到 21/31。这 5 个事件在宿主里没有一一对应的扩展点,按 CC 的事件语义合成:

- **`PostToolBatch`** ← 在下一个 `agent/pre-step` 回看上一 step 的 `tool/call` + `tool/result`,合成 `tool_calls`。`block` 时本轮真的停下;停止原因同时给两边 —— 模型侧注入上下文,用户侧在对话列末尾画一行 12px 灰字提示(左侧 `HOOK` 标签)。宿主没有插件专用的用户提示通道,所以这一行由插件自带的浏览器半边绘制。
- **`TaskCreated` / `TaskCompleted`** ← 拦截 `todo_write`,与上一份 `todo/write` 快照做 diff。拦截时拒绝整次写入,错误文本点名触发条目(DSH 的待办是整表替换且没有 id,连带拒绝是这个模型下的必然取舍)。
- **`UserPromptExpansion`** ← `command/run`;观察态 + 追加 `additionalContext`,不可阻断。
- **`Notification`** ← 只接 `permission_prompt`(审批弹窗出现前)与 `agent_completed`(子任务结束);`idle_prompt` 不接,否则每轮结束都会响。

**修复**:Windows 上 pwsh 会把原生命令的 `exit 2` 变成 `exit 1`,导致所有依赖 exit 2 的 hook 静默不阻断。pwsh 方言下的命令现在包成 `$global:LASTEXITCODE = 0; <cmd>; exit $LASTEXITCODE`。

**验证**:新增 W2 单测与浏览器半边测试;WSL 与 Windows 上 hook 子集各 40 条全通过;在 DSH `0.2.2-rc.1` 真机上验证了五个事件的触发、`PostToolBatch` 真停下(提示行截图确认,一次 block 只出一行)与 `TaskCreated` 的 exit 2 拦截。

## v0.7.0 — 再接线 5 个 Claude Code 事件(16/31)

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.7.0**,
`cc-permissions` **0.8.0**,`dsh-cc-memory` **0.3.0**。

`cc-hooks` 的事件覆盖从 11/31 提升到 16/31,按 CC 的事件语义直接映射到宿主已有的扩展点。

- **`CwdChanged`** ← `working-directory/change`;只在目录真的变化时触发,旧目录未知时省略 `old_cwd`。
- **`StopFailure`** ← `turn/end` 且 `reason.kind === 'error'`;按 `LlmFailure.code` 映射 CC 的 error 类别,没有 code 时回退到 HTTP 状态。
- **`InstructionsLoaded`** ← `agent-instructions` 来源的用户消息;`baseline` → `session_start`,增量 → `nested_traversal`;`user-global` 作用域 → `User`,其余 → `Project`。
- **`PermissionRequest`** ← `approval/request` waterfall;`allow` → `allowed-once`,`deny` → `rejected`;`tool_input` 按 `callId` 从 `tool/call` 反查补全。
  **监听器以 `prepend` 注册**:桌面端审批桥接在用户作答后直接返回、不再调用 `next()`,排在它后面的监听器永远不会执行。
- **`PermissionDenied`** ← `approval/asked` + `approval/decided`;hook 自己做出的拒绝按 `callId` 去重,不再重复触发;`retry: true` 会注入一条重试提示。

**验证**:新增 W1 单测与 remaining-20 夹具;在 DSH `0.2.2-rc.1` 真机上验证了 `InstructionsLoaded`、`PermissionRequest`(审批弹窗出现前触发)、`PermissionDenied`(拒绝后触发)。`CwdChanged` 与 `StopFailure` 目前没有可用的宿主入口,仅有单测覆盖。

## v0.6.1 — 更新提示改为每日自检

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.6.1**,
`cc-permissions` **0.7.1**,`dsh-cc-memory` **0.2.1**。

`v0.6.0` 的提示只在「本机版本发生变化」时才拿得到:安静的安装不会再问服务端,于是新版本发布后横幅永远不会出现。这一版补上每日自检。

- **一天最多一次**:启动时距上次检查超过 24 小时才发一条只读请求 `POST /v1/cc-update`;服务端**不写数据库**,不计入安装数。
- **不带身份**:该请求只有包名与版本,没有安装 ID、没有系统类型;服务端也没有可写的内容。
- **失败不留痕**:请求失败或超时不写检查时间,下次启动立刻重试,不会因为一次断网就静默一整天。
- **升级仍然只报一次**:版本变化时走原来的 hello,响应顺带刷新检查时间,不会多发一个请求。
- **窗口打开时愿意等**:若检查还在路上,本地 `/cc-update/state` 最多等 6 秒再回答,横幅不必等到下一次开窗才出现。

## v0.6.0 — 匿名安装统计 + 新版本提示

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.6.0**,
`cc-permissions` **0.7.0**,`dsh-cc-memory` **0.2.0**。

npm 的下载数噪声太大,这一版改为在插件**第一次被 DSH 加载**、以及**每次升级**时各上报一次,拿到真实的启用数与逐包分布。

> **只发一次,没有开关。** 上报只在版本变化时发生,不发心跳;用户第一次使用即视为同意,主 README 的安装命令下方有说明。

- **不属于任何单个包的共享模块**:实现在 `dsh-cc-loader/src/telemetry.js`,六个适配器各调一行 `announce(ctx, describeSelf(import.meta.url))`;`cc-memory` 因此新增对 `dsh-cc-loader` 的依赖。
- **一次请求带齐**:进程内用 `globalThis` 单例 + 250ms debounce,把同一进程里挂载的所有包合成**一条** hello(漏挂载会补一条)。
- **只报这些**:包名、版本号、系统大类(Windows / Mac / Linux),以及安装时随机生成的 UUID 的 SHA-256。**不采集** IP(不落库)、路径、用户名、配置、对话。
- **新版本提示**:服务端返回的版本必须是严格 semver、包名必须在白名单、发版说明必须指向本仓 releases;客户端只按 `包名@版本` 固定拼接,**不下载、不执行任何东西**,点「复制」只写剪贴板。
- **横幅 5 秒无人操作自动淡出**,鼠标悬停暂停计时;「不再提醒」按版本永久记住,下一个版本重新出现。
- **服务端 24 小时静默期**:发布不满 24 小时的新版本不下发,避开 pnpm 11 `minimumReleaseAge` 造成的「提示了也装不上」。

## v0.5.0 — 新增 `dsh-cc-memory`(Claude Code auto-memory)

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.5.0**,
`cc-permissions` **0.6.0**,`dsh-cc-memory` **0.1.0**。

**新包**:`dsh-cc-memory@0.1.0`;全家桶 `dsh-cc-ecosystem` 增加对它的依赖与挂载行。

> **参考了 Claude Code 的实现。** 发现路径、索引预算、截断语义都对着 CLI 2.1.275 的内联源码核对:
> `~/.claude/projects/<slug>/memory/`、slug 的非字母数字替换、200 行 / 25,000 字符的**整行截断 + WARNING**、
> `autoMemoryDirectory` 的 `~/` 展开。README 里写明了**两处有意偏离**。

- **两个开关 + `/cc-memory` 面板**:`enabled`(关掉时**不注册任何东西** —— 没有系统提示段、没有工具)与 `mode`(`read-only` 默认 / `read-write`)。
  `/cc-memory` 弹出两个 Switch;**第一个关闭时第二个置灰**。改动立即生效(注销/重注册提示段与工具),不需要重启。
- **持久化**:开关写入 `$DSH_HOME/cc-memory-state.json`(`statePath` 可覆盖);`Config` 只作为首次运行默认值。状态文件损坏时回退到 Config 默认值并上报。
- **客户端半个**:新增 `client/index.js`(经典脚本,`commandUi.register`)与 host 路由 `webServer` `/cc-memory`(`state` / `set`,带 `x-cc-memory` 头防 CSRF)。
- **提示词逐字对齐 CC 的 Memory 说明**:`Types of memory`(含四类完整定义与例子)、`What NOT to save`、`How to save memories`(两步法 + frontmatter + `[[name]]`)、`When to access memories`、`Before recommending from memory`、`Memory and other forms of persistence` 全部照抄 CLI 2.1.275;仅替换工具名与只读句。索引改用 CC 的 `Contents of <path> (user's auto-memory, persists across conversations):` 包装。
- **修复 `{{…}}` 让整轮失败**:DSH 把 `{{name}}` 当严格变量插值,CC 模板里的 `{{short-kebab-case-slug}}` 会抛 `malformed prompt variable reference`。模板改为单花括号,并在返回前折叠任何连续 `{{` / `}}`,记忆正文里的 `{{…}}` 也不会再炸。
- **Pinned 正文注入**:照 CC 扫描 `metadata.pinned: true`,按修改时间取最新 4 条,去 frontmatter、按 200 行/25k 截断,以 `# Pinned memories (apply to every conversation)` + `<pinned-memory path="…">` 放在 `MEMORY.md` 之前;正文 `<` 转义。扫描缓存 5 秒,写入失效。
- **工具**:只读提供 `cc_memory_list` / `cc_memory_read`;可写**额外**提供 `cc_memory_write` / `cc_memory_edit`,沿用 CC 的两步法(写文件 → 改索引)。
- **有意偏离**:① `archive/` 同时从列表排除(issue 的验收要求);② 不读项目级 `settings.json` 的 `autoMemoryDirectory`(CC 需要交互式信任提示,DSH 没有)。
- **不做**:`autoMemoryEnabled` / `CLAUDE_CODE_DISABLE_AUTO_MEMORY` —— DSH 的 `enabled` 是唯一决定项,避免 UI 显示「开」而实际不生效。

## v0.4.0 — 发现层重做:按 Claude Code 的逐组件作用域,不再有「项目根」

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.4.0**,
`cc-permissions` **0.5.0**。

> **参考了 Claude Code 的实现进行了变更。** 这一版把发现层的行为**整体对齐 Claude Code**(对着内联在 CLI 2.1.275 里的源码逐条核对),
> 所以有多处**已有配置的含义会改变** —— 见下面「破坏性变更」。凡是 Claude Code 有明确做法的地方都照抄,**包括它的不一致**(技能类走到 git 根、
> 规则却走整条祖先链),没有为了「更一致」去统一。

- **根因:`/mcp` 面板空白,副标题还显示一个假的 `C:\`** —— 我们从一开始就在实现一个 **Claude Code 里不存在的概念:「项目根」**
  (`cc-loader/src/skills.js` 的 `findProjectRoot` / `findClaudeProjectRoot`,五个包共用)。它的假设是「所有 `.claude` 资产都从
  同一个根往上累积」,而实际上:
  - 技能 / 命令 / 子代理在 **git 根**就停了,**不是**文件系统根;
  - 项目 / 本地的 `settings.json` 锚在 **cwd**;
  - MCP 的 **user / local 作用域根本不在项目目录里**,而在 `~/.claude.json` —— 我们的 `mcp.js` 从来没读过这个文件。
    (实测:本机 `~/.claude.json` 顶层有 6 个 server,旧版**一个都没注册**;这就是面板空白的直接原因。)
- **改成 Claude Code 的逐组件模型**([`packages/cc-loader/src/scopes.js`](packages/cc-loader/src/scopes.js) 新增)。三种走查,各组件各自声明用哪种:

  | 走查 | 组件 | 边界 |
  |---|---|---|
  | **有界祖先** | 技能、命令、子代理、output-styles、workflows | cwd → 家目录(**不含**)/ git 根(**含**),先到者止;不在仓库里就一直走到家目录下方 |
  | **全链祖先** | `.claude/rules/**` 与 `.mcp.json`(project) | cwd → 文件系统根,**不含根本身**;规则**根在前**,`.mcp.json` **近的覆盖远的** |
  | **固定位置** | `settings.json` / `settings.local.json` | 用户目录 + **`<cwd>/.claude/`** |
  | **文件作用域** | MCP 的 user / local | `~/.claude.json` 顶层,以及 `projects["<键>"]` |

  `.mcp.json` 的 project 走查用的是**全链祖先**,这与技能类的「有界祖先」不同 —— 这是 Claude Code 本身的行为,照抄。

- **MCP 现在读三个作用域**(`~/.claude.json` 的 user / local,加上各层祖先的 `.mcp.json` 与插件内联),
  查找优先级照抄 Claude Code 的 `enterprise > managed > local > project > user`(组织级那两个我们**不读**,它们在系统目录里)。

- **project 作用域的 MCP server:默认放行 —— 这里我们「有意偏离」Claude Code。** Claude Code 对 project 作用域的 MCP server 有批准闸
  (未批准时 server 看得见、调用失败),并且会**交互式弹窗**问你批不批。DSH 没有这个弹窗,照抄的结果是
  **`.mcp.json` 里声明的 server 永远不可用** —— 面板里列着、每次调用都被拒、而且没有任何地方能说「可以」。所以政策反过来:
  **只有 settings 显式拒绝才拦**。

  | `.claude/settings.json` | 效果 |
  |---|---|
  | `disabledMcpjsonServers: ["<server>"]` | 该 server 的工具调用被拒 |
  | `enabledMcpjsonServers` / `enableAllProjectMcpServers` | 仍会读取、仍会上报,但**不再决定任何事** |
  | 都没有 | 照常运行 |

  user / local / 插件作用域完全不受影响。唯一保留严格读法的是 **approval 缝隙**:MCP 工具引发的 approval 请求(如沙箱提权)
  只有在**显式批准**时才会被自动应答,否则照旧问你 —— 这条没有跟着放宽。
  这与 `dsh-cc-mcp` 自己的 disable 是**两种不同的「不」**,别混淆:
  - **settings 拒绝**(cc-permissions):agent **看得见**,调用被拒;
  - **我们的 disable**(用户在面板里关掉,存状态文件):agent **直接看不到**,不进列表。

- **面板**:不再显示项目根(那个概念没有了)。列表副标题改成**各作用域的数量**(`user 6 · project 2`),
  点进任一 server 的详情会显示 **它读自哪个作用域、哪个文件**(如 `User scope · C:\Users\…\.claude.json`),
  这正是排查「我配的 server 为什么没生效」需要的那一条信息。

- **MCP 连接改为按 (server, 配置) 池化,并且并行拨号** —— 这两条都是照 Claude Code 抄的,修的是同一类体感问题:
  - **`/mcp` 要等、而且一行一行地冒出来**:旧实现 `applyConfig` 是 `for … await` 串行拨号,一个慢 server 拖住后面所有;
    而且每次列工具都 `client.close()`,`syncSchema` 列完就断开,**没有任何缓存** —— 所以**每个新会话都把全部 server 重拨一遍**。
    现在**并行**(`connectConcurrency`,默认 8,CC 同样有并发上限),行几乎同时落定。
  - **换个工作区再来一次 `/mcp` 又要等**:现在有**进程级连接池**,键是 `(作用域+名字+插件, 连接相关配置)`。
    配置没变 → 直接复用**已有 client 和已取到的工具列表**,不重新 spawn、不重新握手、不重新 `tools/list`;
    配置变了 → 是不同的身份,才新拨一个(旧的闲置后自动关闭)。
    这正是 Claude Code 的做法:它按配置相等性协调(`areMcpConfigsEqual` 为假才 `clearServerCache` 重拨),
    缓存活在进程里,所以它在访问过的项目里再开 `/mcp` 也是秒开。
  - 生命周期:闲置 `idleTimeoutMs`(默认 5 分钟)后关闭;server 自己断开时立刻丢弃;手动 **Reconnect** 强制重拨;
    **插件卸载/热重载时排空整个池**(热重载会建一个全新的 `?v=` 模块实例,旧池再也够不着,不排空就会漏掉子进程)。
  - **一处继承自 CC 的取舍**:spawn 的 `cwd` **不参与身份**,所以 stdio server 用的是**首次拨号那个会话**的工作目录。
    只有 server 配置里写了显式 `cwd` 才会区分两个 server。如果你的 server 依赖相对路径读工作区文件,请显式写 `cwd`。

- **`rank` 数字(150 / 160 / 170)整体废弃** —— Claude Code 没有数值优先级,**顺序就是语义**。`cc-skills` 仍然要给 DSH 提供 rank,
  但改为**按合并列表里的位置生成**(基准值可用 `skillRank` 调),不再按「项目 / 全局 / 插件」写死三个数字。

- **rules 注入的标题从 `# claudeMd` 改成 `# claudeRules`** —— 标题是我们借用 Claude Code 的,而 DSH 原生也会为真正的 `CLAUDE.md` 输出一个
  `# claudeMd`;同一个上下文里出现两个同名块会被读成一段自相矛盾的内容。

- **顺带修掉的两处**(同一段代码里撞出来的,不修就是新的错):
  - `anchorBase`(权限规则里前导 `/` 的路径锚点):原来兜底到 `env.projectRoot`,项目根一没有它就自然落到 `cwd`。锚点本就是
    「settings 文件所在的那个根」—— 用户级是 `~/.claude`,项目 / 本地是 `<cwd>`。
  - settings 里**标量键的取值顺序**:原来按 `user → project → local` 取第一个出现的值,于是**用户级反而盖过项目级 / 本地级**,
    与 Claude Code 的 `managed > CLI > local > project > user` 相反。现在按**实际优先级**取。

### 破坏性变更(升级前请读)

1. **`projectRootMarkers` 配置项从五个包里删除。** 没有项目根可标记了。配了它的 profile 需要**删掉这一项**,否则配置校验会报未知字段。
2. **项目 / 本地的 `settings.json`、`settings.local.json` 与 hooks 只从 `<cwd>/.claude/` 读,不再向上找。**
   这是 Claude Code 的行为(`module-0045.js` 把 project/local settings 解析到 `ue(n.cwd)`),但它意味着
   **从子目录启动的会话拿不到仓库根的 settings 与 hooks**。如果你的习惯是从子目录起会话,把配置放到该目录,或改用用户级 `~/.claude/`。
3. **项目 `hooks.json` 同理**:`<cwd>/.claude/hooks/hooks.json`,不再是 `<项目根>/…`。
4. **`dsh-cc-mcp` 的状态文件位置变了**:从 `<项目根>/.dsh/cc-mcp-state.json` 改为
   **`<该会话的启动工作区>/.dsh/cc-mcp-state.json`**。会话没有工作区时才落到机器级文件。(注:「会话的工作区」不是 DSH 进程的启动目录 ——
   后者是所有会话共用的,粒度不对。)旧位置里的启停决定**不会自动搬过来**,需要在新位置重新关一次。
5. **配置项 `globalSkillRank` / `globalSkillSource` / `skillSource` / `projectAgentRank` / `globalAgentRank` / `pluginAgentRank` /
   `pluginSkillRank` 删除**(其中几个此前已无人读取)。同类技能的先后现在由位置决定。
6. **权限规则里前导 `/` 的路径锚点**(`Read(/secrets/**)` 这类)对项目 / 本地规则**改为 `<cwd>`**。若你依赖「它等于项目根」的旧含义,
   请检查这些规则。

> **诚实标注**:这一条锚点的 CC 出处**我没能确证到具体行** —— 早先记下的 `module-0316.js:38631` 经核对是**沙箱 `additionalDirectories` 的解析代码,
> 不是权限规则锚点**。当前按「settings 文件所在的那个根」推理落地(用户级 `~/.claude`,项目 / 本地 `<cwd>`,与项目 / 本地 settings 的固定位置一致),
> 旁证是 `module-0045.js:463` 描述的同类路径解析规则。若你在 CC 里实测到别的行为,告诉我,改回去很快。

> **`v0.3.4` 那版「把 `.claude` 当作项目根标记」的做法被本版取代。** 那一版是在错模型上打的补丁(为了让没有 git 仓库的项目也能定位到根);
> 现在没有「根」可定位了,所以 `projectRootMarkers` 连同那个补丁一起删除。

### 保留与未做

- **保留**:权限规则求值(`classify.js`)、规则语法(`parse-rule.js` / `patterns.js`)、插件与 marketplace 扫描(`plugin.js`)。
  本次只重写发现层。
- **未做**:auto-memory(`MEMORY.md` + `memory/*.md`)与 `CLAUDE.md` 家族 —— **DSH 官方已经原生支持 `CLAUDE.md`**,
  我们再注入一遍会**注入两次**。`.claude/rules` 是独立的一类,不受此影响,继续由我们注入(并已升级到全链祖先)。
- **MCP 的 enterprise / managed 作用域不读**(系统目录,DSH 没有对应的部署场景),但查找优先级照抄,以保持行为一致。

### 测试

- 全仓库 **373 例**。新增 [`test/scopes.test.mjs`](test/scopes.test.mjs)(21 例)逐个钉住三种走查的**边界**,
  其中一例专门证明**两种走查的差异**:同一个 `.claude` 目录在 git 根之上时,**规则读得到、技能读不到**。
- 新增 [`packages/cc-mcp/test/connection-pool.test.mjs`](packages/cc-mcp/test/connection-pool.test.mjs)(8 例)钉住连接池的契约:
  配置不变**只拨一次**、配置变了才新拨、作用域进身份、**spawn 的 cwd 不进身份**、`invalidate` 后真重拨、
  闲置自关、**有调用在飞时不被闲置定时器关掉**、卸载排空。每一条都用 **server 自己记的 pid** 断言「没有第二次 spawn」——
  是观测到的,不是假设的(为此给 echo fixture 加了一个可选的 pid 记录,不设环境变量时不写任何东西)。
- 旧的 `test/project-root.test.mjs` 整卷测的是被删除的函数,已删除并由上面的用例接管;
  另外新增**每个包都不再暴露 `projectRootMarkers`** 的回归断言,防止这个概念悄悄回来。
- cc-mcp 的集成测试此前会读到**本机真实的 `~/.claude.json`**(于是把用户自己的 server 混进断言),现在夹具把 `homeDir` 与
  `claudeJsonPath` 都指向临时目录。

## v0.3.4 — 规则子目录、`.claude` 作为项目根标记、hook 的 shell 边界

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.3.4**,
`cc-permissions` **0.4.4**。改动集中在 `dsh-cc-loader`(规则读取与项目根发现)和 `dsh-cc-hooks`(shell 边界)。

- **规则子目录现在会被读取**([#11]) —— `discoverRules` 只看顶层 `.md`,而规则包常按目录组织(`rules/common/`、`rules/typescript/`)。这类项目拿到的是**零条规则**,注入函数等于没被调用,而且**一声不响**:没有报错、没有日志、加载照常成功。现在整棵树都走,跳过隐藏目录与 `node_modules`。
  一处偏离报告方案的取法:`name` 用**相对规则目录的路径**,而不是裸文件名 —— 报告人自己举的例子就是 `common/style.md` 与 `typescript/style.md` 同名,裸文件名会让两条规则在排序键上相撞、并在注入文本里渲染成两个一模一样的 `## style.md` 标题。顶层文件的相对路径**就是**它的文件名,所以扁平规则目录的输出与之前逐字节相同。
- **`.claude` 成为默认项目根标记**([#11]) —— `projectRootMarkers` 默认只有 `['.git']`,于是「有 `.claude/`、没有 git 仓库」的项目根本解析不出项目根。Claude Code 是按**最近的 `.claude/`** 找项目设置的,现在 cc-skills / cc-agents / cc-permissions / cc-hooks 的默认值都是 `['.git', '.claude']`(cc-mcp 本来就有,`loadClaude` / `discoverSettings` 的默认路径本来也走 CC 语义,这一版是把传了显式标记的那条路对齐)。
- **`findProjectRoot` 现在排除家目录** —— 报告里没提,但不补上就是我拿标记换来的**新**缺陷:`findProjectRoot` 历来不做家目录排除(`findClaudeProjectRoot` 做了,并且写明了原因),一旦 `.claude` 成为标记,**不在任何项目里**的会话会一路走上去命中 `~/.claude` —— 那是 Claude Code 的**全局**配置目录 —— 于是把全局技能、规则、设置**再当项目级加载一遍**(而且带着项目级的 rank)。它现在接受 `{ homeDir }` 并跳过该目录,五个包都把家目录传了进去(cc-mcp 也传),同一个 cwd 在整个家族里解析出同一个根。
- **Windows 上 command hook 的三处失效**([#10]):
  - hook 的 shell 请求**不带调用会话的沙箱策略** → 执行器拿自己的部署根去解沙箱,Windows 的 ACL 运行器直接拒绝这个 hook。现在按会话解析后随请求传递;新增 `sandboxMode` 配置可覆盖(空 = 跟随会话)。
  - `ctx.shell` 在 Windows 上是 PowerShell,而 hook 命令是照 bash 写的 —— 首 token 是带引号的路径时(`"C:/Program Files/nodejs/node.exe" x.mjs`),bash 读作调用,pwsh 读作字符串表达式并**语法报错**。`ShellExecutor` 不暴露自己是哪一种,所以探一次并缓存;**探针只在命令首字符是引号时才跑**,其余命令零开销。新增 `shellDialect` 配置(`auto` / `posix` / `pwsh`)。挂载了把 `ctx.shell` 换成 Git Bash 的插件时,探针会报 POSIX,命令原样交给那个 bash,不需要任何配置。
  - `CLAUDE_PLUGIN_ROOT` 只被替换进命令文本,**没有导出为环境变量** —— 真正去读这个变量的插件 hook 拿到空值。现在与 `CLAUDE_PROJECT_DIR` 一起导出。
- **测试**:全仓库 **356 例**。此前 `test/project-root.test.mjs`、`packages/cc-loader/test/frontmatter-lenient.test.mjs`、`test/hooks-executors.test.mjs` **没有被 `npm test` 登记**,一直不在 CI 里跑 —— 已补上(少了这一步,本次新增的 11 例根发现测试会全部静默地不执行)。新增用例做了**变异验证**:把 `discoverRules` 和根标记退回旧行为,8 例转红。另外把 `test/hooks-shell-context.test.mjs` 里「固定睡 300ms 再断言 hook 已执行」改成**等条件成立**:SessionStart hook 是分离执行的,机器一忙就抖,实测同一个文件每轮挂的断言都不一样。

[#10]: https://github.com/Bcy2020/dsh-cc-ecosystem/issues/10
[#11]: https://github.com/Bcy2020/dsh-cc-ecosystem/issues/11

## v0.3.3 — 非严格 YAML frontmatter 不再被丢弃

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.3.3**,
`cc-permissions` **0.4.3**。代码改动只在 `dsh-cc-loader`,其余六包随家族同步升版。

- **Claude Code 读得了、DSH 却整个丢弃的 frontmatter 现在能正常加载**([#9]) —— `parseFrontmatter` 一遇 `yaml.parse` 抛错就 `return undefined`,调用方只报一句 `skipped: no frontmatter`,于是**文件在 DSH 里等于不存在**。最常见的触发写法是**未加引号的 `description` 里出现了第二个 `: `** —— 社区 agent 文件在 `<example>` 块里写 `Context: …` / `user: '…'` 就会这样。实测同样会丢整个文件的还有:值换行且续行有缩进、用 Tab 缩进、同一个 key 写两遍、值以 `*` 开头。
  现在严格解析失败时退回**逐行 `key: value`** 读取,并把降级**报进 `warnings`**(附上 YAML 的原始报错行),不再静默。技能、斜杠命令、子代理、插件内组件共用这一个解析器,四类一起受益。
  两处实现取舍值得记住:值**一律保持字符串**,否则 `description: 2024` 会被转成数字、被 `stringField` 拒绝,等于拿「丢文件」换了「丢字段」;而 Claude Code 文档里本就是逗号分隔的五个字段(`tools` / `disallowedTools` / `skills` / `allowed-tools` / `disallowed-tools`)会**按逗号切开**,否则 `tools: Read, Grep, Glob` 会变成一个叫 `"Read, Grep, Glob"` 的假工具名 —— 文件救回来了,agent 却没有工具。
- **顺带修掉同一段告警管道里的两条既有缺陷** —— 都是在接这条新告警时撞出来的,不修的话新提示要么看不见、要么看两遍:
  - `loadClaude` 把 `mergeAgentCatalog` 的返回值又 push 回它自己刚填充过的那个数组 → **每条 agent 告警打印两遍**;
  - `collectClaudeDir` 忽略了调用方传进来的告警收集器、自己新建一个又没人合并 → **skill 与 command 的告警被整个丢弃**(包括既有的 `skipped: name not kebab-case` 之类)。
- **仍未覆盖**:整块 frontmatter 里连一行 `key: value` 都读不出来时,文件依旧被丢弃,提示依旧是 `no frontmatter`。对这类文件该措辞是准的,但对「有 frontmatter、只是 YAML 不严格」的文件曾经是误导。

**测试**:`packages/cc-loader/test/frontmatter-lenient.test.mjs`(11 例,含经 `discoverAgents` 与 `loadClaude` 的端到端;覆盖报告里的原始形状、其余几种严格 YAML 失败、逗号列表拆分、字符串不被数字化,以及「真的读不出来」仍返回 undefined)。做了**变异验证** —— 把兜底退回旧行为有 6 例转红、去掉逗号拆分有 2 例转红。全仓库 296 例。

## v0.3.2 — 修复 0.2.0 上四处静默失效

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` / `dsh-cc-ecosystem` **0.3.2**,
`cc-permissions` **0.4.2**。

这四处缺陷在 0.2.0 上都是**静默**失败 —— 不抛错、日志里一个字都没有、插件照常加载。全部在真机 0.2.0 profile 上复现并验证过,不只是单元测试。

- **含方括号的权限规则让每一轮都失败**([#8]) —— glob 转换把任何 `[...]` 原样当正则字符类,于是文件名叫 `[11-04-54]` 的规则会生成 `1-0` 这种反向区间,`new RegExp` 抛 `Range out of order in character class`;而规则在**每个工具调用**上都要编译,所以一条坏规则拖垮整个权限闸,连无关命令一起拦。
  字符类本来就只是 **path 方言**的特性(文件头注释一直这么写):现在只在 path 模式里解析 `[...]`,命令与域名模式里 `[` 是普通字符;即便在 path 模式,不是合法正则的类(如 `[11-04-54]`)也降级成字面量而不是抛错。
- **`agent/session-start` 在 0.2.0 被移除**([#7]) —— 0.2.0 把边界挪到 `agent/created` 并补上了 `source`。两代的名字**不是别名**:0.1.5 的 `agent/created` 只有 `{agent}`,没有 `source`,直接改名会把 `source` 悄悄丢掉(而 SessionStart hook 的载荷需要它)。
  新增 `packages/cc-loader/src/session-start-compat.js` 统一拥有这个边界:双监听、只对带 `source` 的载荷动作,两代都恰好触发一次。它同时给出 0.2.0 所需的两个保证 —— 永不返回处理器的 promise、永不让抛错逃逸,因为 0.2.0 的 `agent/created` 是**串行**事件,监听器拒绝会否决会话发布。
- **注入消息用了已退役的 V3 source**(发版后真机验证才暴露)—— 0.2.0 的会话格式 v4 准入门校验**每一条**持久化消息的 `source`:`kind` 必须是非空字符串**且不等于 `'plugin'`**,否则抛 `format v4 message requires a producer-owned source kind`,**整轮失败**。
  cc-hooks(3 处)与 cc-agents(1 处)一直在用 V3 的 `{kind:'plugin', plugin:…}`,于是每条注入路径都是地雷 —— SessionStart 上下文、hook 注入的上下文、prompt/agent hook 结果、以及 cc-agents 的目录提醒。
  新增 `packages/cc-loader/src/message-source.js` 集中产出合规 source,并加了一条扫描全部包源码的漂移守卫。
- **cc-hooks 在事件边界裸解引用 `agent.session`**(发版后真机验证才暴露)—— 0.2.0 先 announce agent、后挂 session,所以 `agent.session` 此时可能还是 `undefined`。SessionStart 监听器的第一行就抛,而兼容边界按设计吞掉它(监听器不能否决会话发布),于是处理器死在那一行、`runPoint` 根本没机会跑。
  表现为**插件正常加载、其它 hook 点全正常,只有 SessionStart 静默全死** —— 真机会话里 SessionStart 的 `hook/invoked` 一条都没有。

**发布流程**:`release.yml` 末尾新增 npmmirror 同步步骤 —— 发布后逐个等待版本在官方 registry 可见,再显式触发镜像同步。v0.3.1 时镜像漏了 `dsh-cc-loader`(其余六个都依赖它),安装卡了四小时。

**未包含**:[#2](https://github.com/Bcy2020/dsh-cc-ecosystem/issues/2)(Windows 上 `Bash(...)` 规则不覆盖 pwsh)、[#9](https://github.com/Bcy2020/dsh-cc-ecosystem/issues/9)(非严格 YAML frontmatter 的 agent 被丢弃)、[#10](https://github.com/Bcy2020/dsh-cc-ecosystem/issues/10)(Windows 上 command hook 不运行)、[#11](https://github.com/Bcy2020/dsh-cc-ecosystem/issues/11)(rules 不递归 / `.claude` 不作项目根标记),均仍未修复。

[#7]: https://github.com/Bcy2020/dsh-cc-ecosystem/issues/7
[#8]: https://github.com/Bcy2020/dsh-cc-ecosystem/issues/8
[#9]: https://github.com/Bcy2020/dsh-cc-ecosystem/issues/9

## v0.3.1 — 双宿主支持 + 全家桶 meta 包

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` **0.3.1**,
`cc-permissions` **0.4.1**,新增 `dsh-cc-ecosystem` **0.3.1**。DSH 0.2.0 换掉了插件安装路径
并新增一道兼容闸,本次让全部 7 个包同时通过新旧两代宿主。

- **新增 `dsh-cc-ecosystem`(全家桶)**:一条命令装齐 loader + 五个适配器 ——
  `dsh plugin --profile <name> add dsh-cc-ecosystem`(Web GUI 粘贴包名同理)。
  为什么必须单独一个包:DSH 把 `dsh.profile.bundles` 与 **profile 的直接依赖**对账,
  传递依赖不进 `bundles`、其 patch 永不加载 —— 装全家桶时五个适配器都是它的传递依赖,
  所以只有它自己的 patch 能挂载它们。因此它的 `cordis.patch.yml` 是五个适配器各自 patch 的
  **副本**;新增 `test/umbrella.test.mjs`(5)逐行比对两份配置,任何 config 漂移即失败
  (已做变异验证:改动一个值即可让该断言失败)。本包不声明 `dsh-*` peer —— 适配器的兼容性
  由宿主顺着 patch 里插入的行逐个读出并校验,再加一道闸只会产生第二份可能互相打架的判定。
- **通过 0.2.0 的兼容闸**:0.2.0 的安装路径新增 `evaluatePluginCompatibility` —— 对每个
  `@deepseek-ai/dsh` / `dsh-*` 开头的 peer,用 `semver.satisfies(runtime, range,
  { includePrerelease: true })` 对照**运行时版本**,不满足即在安装前拒绝。`dsh-llm` 与
  `dsh-subprocess` 的 peer 范围由 `^0.1.5-rc.2` 放宽为 `^0.1.5-rc.2 || ^0.2.0-rc.2`
  (cc-skills / cc-agents / cc-hooks / cc-mcp)。这四个包此前在 0.2.0 上会报
  `Plugin … is incompatible with dsh 0.2.0-rc.2: peerDependencies {…}`。
  cc-permissions 与 cc-loader 不含 `dsh-*` peer,不受这道闸影响。
- **`dsh-cc-loader` 现在可作插件安装**:0.2.0 的插件管理器拒绝任何未声明 `dsh.bundle` 的包
  (`… declares no dsh.bundle`)。loader 是纯库、不贡献任何插件行,因此声明一个内容为 `[]`
  的空 patch:它通过宿主的每一道校验(`dsh.bundle` 须是对象、`patch` 须是非空字符串、解析后
  的文件须在包目录内且存在、顶层须是 YAML 数组),并激活一个不插入任何行的空层。
  `dsh.bundle.patch` 允许是字符串或字符串数组,空数组合法。
- **修复 cc-hooks 在 0.2.0 上 command hook 崩溃**:宿主 shell 执行器接口由 `run(spec)`
  变为 `(await execute(spec)).result()`。两版 `dsh-hook-protocol` 的 `runHook` 除这一行外
  **逐字节相同**,所以任何依赖版本范围都只能满足其中一代(钉 0.2.x 坏 0.1.x,钉 0.1.x 坏
  0.2.x)。cc-hooks 改为自己持有这次调用,按 `execute` / `run` 特性探测
  (`src/shell-compat.js`,与 loader 的 `session-compat.js` 同一模式);请求形状、超时、
  stdin 封装与错误语义与原实现逐字保持一致,两代宿主行为相同。新增
  `test/hooks-shell-compat.test.mjs`(8 用例)分别覆盖两代形状、`execute` 直接返回结果、
  两者皆缺与执行器抛错时的降级。

## v0.3.0 — dsh-cc-mcp 管理面板(`/mcp`)

**协同发版**:`dsh-cc-loader` / `cc-skills` / `cc-agents` / `cc-hooks` / `cc-mcp` **0.3.0**,
`cc-permissions` **0.4.0**(其余 5 包无代码改动,仅随家族升版并同步 `dsh-cc-loader ^0.3.0` 依赖范围)。
最低 dsh 版本仍为 `0.1.5-rc.2`,宿主契约未变。

- **`/mcp` 面板(Web GUI)**:`dsh-cc-mcp` 现在为每个 MCP 服务器维护一行状态
  (`ready` / `error` / `disabled` / `skipped` / `checking`)与工具清单。斜杠命令 `/mcp`
  打开面板:列表页给出服务器 / 类型 / 状态,失败的行有 **Connect** 按钮(点击重连,
  仍失败则再弹一次自消失提示),已连接的行点 ✓ 可重新自检;点任意一行进入详情页,
  显示 `Connected · N tools`、配置来源、该服务器的**工具列表**,以及
  **Disable/Enable** 按钮 —— 禁用后该服务器的工具从模型上下文消失,新会话同样继承;
  再次点击即可恢复。
- **宿主 MCP 行纳入面板**:profile 里那些 `@deepseek-ai/dsh-mcp-client` 行(如 github /
  biorxiv / fetch / chrome-devtools-edge)也会列出,类型为 `host`,状态与工具清单取自
  宿主当前真实暴露的工具。对它们的操作**按工作区生效、且不改写 profile 配置**:
  - **Disable** = 用 `tools.restrict({ deny })` 只在**本工作区**的各会话里隐藏该行的
    `mcp__<server>__*` 工具(宿主行本身不动,其他工作区不受影响),Enable 时调用
    `restrict` 返回的撤销器恢复;
  - **Connect** = 该行暴露不出工具时(它自己连接失败/仍在启动),由本插件用**该行自己的
    配置**连上去,在该会话的 scope 内注册工具把能力补回来(状态标 `adopted`),Disable
    即撤销这份注册。
  - 新配置 `manageHostRows`(默认 `true`)可关掉这部分。
- **状态改为按工作区落盘**:禁用/隐藏决定写在 `<项目根>/.dsh/cc-mcp-state.json`
  (无项目根时回落到 `$DSH_HOME/cc-mcp-state.json`,也可用 `statePath` 固定路径)。
  因此「在这个工作区禁用 github」不会影响别的项目;`.mcp.json` 与 Claude Code 设置依旧只读。
- **会话开始的自检**:进入会话时后台逐个连接各 MCP(与对话并行),失败的服务器以
  **自动消失的提示框**报出(每个失败只报一次,会话切换/重连不会重复弹)。
- **传输**:面板走插件自己在宿主 `webServer` 上注册的同源路由 `/cc-mcp/*`(与官方插件市场
  dshmarket 同一约定):POST 带 `x-cc-mcp` 头、校验 `Origin === Host`、只收 JSON、4 KiB 上限。
  **不用** `ctx.connection.rpc` —— 实测该服务对 profile 顶层插件不可见
  (`ctx.inject(['connection'])` 永不触发),那条路根本挂不上路由。
- **迟到接管(late wiring)**:`agent/created` 只覆盖插件激活后新建的会话,而宿主重启会在
  用户层插件挂载前恢复上次会话,这类会话改为按需接管:面板/命令用宿主 `ctx.agents`
  注册表解析活 agent,`/mcp` 命令直接接管调用者;接管时等待首轮自检完成,首次打开面板
  看到的是已定型的行而不是转圈。
- **热挂载的两个坑已在代码里规避**(见 `src/index.js` 注释与 DSHCCECO-INSTALL-SKILL.md):
  - 非 `insert` 的补丁条目里 `name` 只是**断言**,与目标行不同会**整条跳过** —— 挂本地
    checkout 必须「`- id: <原行>` + `disabled: true`」再 `- insert:` 一个新行;
  - DSH 热挂载只重新 import **入口 URL**,相对导入的 `manage.js` / `register.js` 会被
    Node 的 ESM 缓存留住 → 新旧混用。现在相对导入继承入口的 `?v=N`,三个模块永远同批加载。
- **`/mcp` 宿主命令**:`/mcp <任意参数>` 与 CLI/headless 场景输出文本版状态报告
  (`/mcp` 裸调用在 GUI 里打开面板);`POST /cc-mcp/diag` 返回路由注册状态、已接管会话
  与当前可见的 `mcp__*` 工具,用于支持与测试。
- **新增浏览器半边** `client/index.js`:手写 classic script(懒 CJS 包装,零 `require`、
  零构建步骤),通过 `package.json` 的 `dsh.client` + `exports["./client"]` 被宿主扫描并
  按需加载。这是在 DSH 里为**仓库外**插件提供 Web UI 的受支持路径。
- **新配置**:`enableManager`(默认 `true`,注册 `/mcp` 命令与面板路由)、
  `manageHostRows`(默认 `true`)、`statePath`(默认空 = 按工作区)。
- **修复**:`watchProject: false` 时卸载 agent 会在 `detachWatcher` 上抛
  `Cannot read properties of null`(旧代码只在 `undefined` 上做了保护)。
- **已知限制**:插件热重载后,上一实例在**会话 scope** 内注册过的工具(例如项目 `.mcp.json`
  里已连上的服务器)可能残留到该会话被回收为止——面板会把这类行标成 `skipped` 并列出可见
  工具;宿主重启或开新会话即干净。这也是 `skipped` 的判据(该命名空间已被别的层注册)。
- **测试**:`packages/cc-mcp/test/mcp-manager.test.mjs`(29 例:投影/持久化/真实 stdio MCP
  端到端、失败上报、Connect 重试、禁用启用、**宿主行的列出/按工作区隐藏/按需接管**、
  宿主命令、卸载回收、**迟到接管**、**路由安全边界**)、
  `packages/cc-mcp/test/client-bundle.test.mjs`(9 例打包与传输契约)、
  `packages/cc-mcp/test/client-panel.dom.test.mjs`(6 例真实 DOM 面板交互);根 `npm test`
  已纳入(共 249 例)。

## v0.2.1 — 版本策略声明(hotfix,无代码改动)

**只有升级 DSH 到 `0.1.5-rc.2` 时才需要使用这一代版本;旧宿主请留在上一代。**

`v0.2.0` 发布时 npm 包页面渲染的 README 里**没有**这条声明(npm 的版本内容不可覆盖),于是 `latest`
指向了一个"装到旧宿主上会坏"的版本却没有任何提示。本补丁把该声明写入根 README、6 个包 README
与 CHANGELOG,使其在 **npm 包页面**上可见。

- **代码与依赖范围与 `v0.2.0` 完全一致**,没有任何行为变化;已装 `v0.2.0` 的用户无需升级
- `dsh-cc-loader` 依赖范围仍为 `^0.2.0`(0.2.1 是文档补丁,兼容,无需强制升级 loader)

## v0.2.0 — DSH 0.1.5-rc.2 兼容(critical)

> **升级前提**:宿主 DSH 必须为 `0.1.5-rc.2` 或更高。
> **本版本不兼容更早的 DSH**(`0.1.0-rc.7` ~ `0.1.1-rc.2`)——
> 旧宿主请留在 `v0.1.x` / cc-permissions `v0.2.x`,**不要升级**。

**最低 dsh 版本:0.1.5-rc.2。** 本次为破坏性兼容修复 —— 旧版本插件在 DSH ≥ 0.1.2-alpha.4 上会启动失败或运行时抛错。

DSH 是 developer preview,官方声明每个版本都可能有破坏性变更。本次从 0.1.1-rc.2 升到 0.1.5-rc.2 修复了四处宿主契约问题。

### Breaking(宿主契约变更导致的必需修复)

- **`Session.events` 已被移除**(自 0.1.2-alpha.4)。旧代码在 0.1.5 上是致命的:
  - `[...session.events]` → `TypeError: agent.session.events is not iterable`
  - `session.events[seq]` → `TypeError: Cannot read properties of undefined (reading 'NN')`

  新增集中兼容边界并导出自 `dsh-cc-loader`:
  - `sessionEvents(session)` — 优先 `snapshotEvents()`,回退旧 `events`
  - `sessionEventAt(session, seq)` — 优先 `eventAt(seq)`,回退旧 `events[seq]`
  - `sessionLastEvent(session, predicate)` — 逆序扫描取最新匹配

  改造的调用点:`cc-skills` rules 去重、`cc-hooks` 的 `lastTurn` / `lastAssistantMessage`、`cc-permissions` 的 `approval/request` 自动应答。

- **`@deepseek-ai/dsh-llm` 的 `CallId` 改名为 `ToolCallId`** —— 0.1.5 已不导出 `CallId`。ESM 具名导入不存在的符号是**模块求值期 SyntaxError**,`dsh-cc-hooks` 根本 import 不进来。已改为 `ToolCallId`(品牌类型构造器,语义等价)。

- **`SessionPersistence` 公开契约没有 `locate`**(只有 `create`/`open`/`flush`/`stat`/`list`;JSONL 后端那个是 TS `private`)。旧代码 `ctx.get('sessionPersistence')?.locate(h)?.path` 的 `?.` 只保护**服务**、不保护**方法**,服务存在但后端无该方法时同步抛 `TypeError: …locate is not a function`,而该表达式在每个 hook payload 构造器(`base()`)里**急切求值** → SessionStart / PreToolUse / Stop / SessionEnd 等全部失效。改为 `transcriptPath(ctx, session)`:`typeof` 判定 + `try/catch`,不可用时退化为 `''`(与官方桥 `hooks-claude-code` 的硬编码一致),可用时仍保留该字段。

- **`@deepseek-ai/dsh-host-apiproxy` 包已移除** —— 排查确认本仓库未引用,无需改动。

### Fixed(依赖声明)

DSH profile 使用 `nodeLinker: hoisted` + `autoInstallPeers: false`,设计意图是让缺失的 peer 回落到宿主安装(`profiles/node_modules` 扁平 fallback 层),全进程共享宿主单份 SDK 实例。

- `@deepseek-ai/dsh-llm` / `dsh-subprocess` / `schemastery` / `cordis` 从 **dependencies 改为 peerDependencies**。此前它们是正式 dependencies,导致 profile 里被装进一份**旧 SDK 0.1.0-rc.8**,插件实际跑在旧 SDK 上,且进程内存在两份 `dsh-llm`(品牌类型 / 身份判断可能失效 —— 当时能跑纯属解析巧合,pnpm 一 prune 就会崩)。
- `@deepseek-ai/dsh-hook-protocol` **保留为正式 dependencies**。实测该包**零运行时依赖**(只有 `import type`,无 `instanceof` 跨模块检查),私有副本完全惰性;而缺失它会导致宿主启动即崩,防御性自带副本是更安全的一侧。
- 各包补充 `devDependencies`,使仓库内 `npm test` 可独立复现。
- 各包 `dsh-cc-loader` 依赖范围升至 `^0.2.0`。

### Added

- `scripts/link-local.mjs`(`npm run link`):把各依赖包的 `node_modules/dsh-cc-loader` 指向本工作树。此前对 `packages/cc-loader/src` 的改动对适配器包测试**不可见**(它们跑在上次发布的 loader 上)—— 这正是本类跨包破坏能溜进线上 profile 的盲区。CI 已在安装后执行该步骤。
- 回归测试(34 个新用例,总计 210):
  - `packages/cc-loader/test/session-compat.test.mjs` — 兼容边界单元测试(两种 Session 形状 + 全量畸形输入)
  - `packages/cc-skills/test/rules-dedup.test.mjs` — rules 去重在两种形状下均只注入一次
  - `test/hooks-session-shape.test.mjs` — `lastTurn` / `lastAssistantMessage` 两种形状,经真实 `apply()` 驱动
  - `test/hooks-transcript-path.test.mjs` — `transcript_path` 在无 `locate` / 抛错 / 畸形返回下均不崩
  - 回归测试经过**变异验证**:把兼容层退回"只读 `session.events`"后,全部 5 个 0.1.5 形状用例失败、旧形状用例仍通过

### 验收证据

- 干净 profile 装入 6 个 tarball → **启动零错误**,5 个插件层全部挂载(composed tree 92 项)
- 真实对话 + 工具调用:`tool/call`(`pwsh echo`)→ `tool/result`(`isError:false`),日志**零错误签名**(无 `is not iterable` / 无 `Cannot read properties of undefined`)
- cc-skills rules **只注入一次**(session 日志 `user/message` 且 `source.kind==='cc-skills'` 计数 = 1)
- 依赖解析实测:profile 内 `@deepseek-ai/` 只剩 `dsh-hook-protocol` 一份;`dsh-llm` 与 `schemastery` 均解析到**宿主**的 0.1.5-rc.2

### 版本矩阵

| 包 | v0.1.x | v0.2.0 |
|---|---|---|
| dsh-cc-loader | 0.1.2 | **0.2.0** |
| dsh-cc-skills | 0.1.2 | **0.2.0** |
| dsh-cc-permissions | 0.2.2 | **0.3.0** |
| dsh-cc-agents | 0.1.2 | **0.2.0** |
| dsh-cc-hooks | 0.1.2 | **0.2.0** |
| dsh-cc-mcp | 0.1.2 | **0.2.0** |

发布顺序:`dsh-cc-loader` 必须先发(其余包依赖它)。
