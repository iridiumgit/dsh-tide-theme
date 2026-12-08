## 0.9.1

- 智能团队开关不再依赖 agentTeam 投影存在才渲染：只要宿主能提供写入器（`remote.agentTeams`）就显示该行，读不到投影时用乐观本地状态兜住反馈，宿主回 `ok:false` 则回滚。
- 启动诊断：`<html data-dsh-tide-team="pending|available|unavailable">` 与一条 console.info，用于区分「宿主没提供团队服务」与「主题没装对」。
- 修复：先前若宿主未暴露 `agentTeam` 投影，整个开关行会静默消失。

## 0.9.2

- 注册失败不再只进 console：失败的那一步会写进 `<html data-dsh-tide-fail="步骤名">`，用户不必开 devtools 就能报出「哪一步挂了」。
- 起因：排查「另一台机器看不到团队开关」时，本地只有 console.error，页面侧完全无迹可查。

## 0.9.3

- **修复：模型弹窗拿不到会话投影。** `createModelSeat` 没有把 `useProjection` 传给模型控件，导致：
  - 「启用智能体团队协作」开关在任何机器上都不会出现（`teamMode` 恒为 undefined）；
  - 「会话看板」tab 能点开但内容为空（看板拿不到 `sessionStats` 投影直接返回 null）。
- 本机实测（0.9.3）：底栏开 → 弹窗无 tab 栏、团队开关在且可切换；底栏关 → 两个 tab、看板正文 361 字/高 420px。

## 0.9.4

- 新增配置「隐藏侧栏筛选区」（`hideSidebarFilter`，默认关）：开启后整行收掉侧栏顶部的实时筛选输入框与工作区下拉，只保留「未归档 / 已归档」分页。
- 实现走 body 属性门控（`data-dsh-tide-hide-filter` + CSS `display:none`），配置改动即时生效，不拆已插入 DOM 的宿主（避免丢焦点与输入状态）。

# 本地定制说明（基于上游 v0.8.0）

本仓库是 [dsh-tide-theme](https://github.com/zdt3476/dsh-tide-theme) 的**个人定制分支**
（GitHub fork），在 v0.8.0 基础上新增了以下能力。
原始版权归 zdt3476 所有，遵循 MIT 许可（见 `LICENSE`）。

## 与上游的差异

### 1. 配置跨设备持久化

**原问题**：配置存在浏览器 `localStorage`，换设备或清缓存后需要重新配置。

**实现**：
- **Host 侧**（`src/host/index.ts`）：注册 `/api/dsh-tide-theme/config` 路由，
  读写 `~/.dsh/tide-theme/server-config.json`。
  - GET/HEAD 与 POST **合并在同一条路由**里按 `req.method` 分发。宿主按**精确路径**去重，
    拆成两条独立路由会抛 `exact Fetch route ... is already registered`，
    且异常冒泡会导致整个插件条目不激活（插件卡片显示「异常」）。
  - 逐条 `try/catch` 注册：单条路由失败只降级该路由并告警，不拖垮插件。
  - 声明 `inject = ['connection']`，否则 `apply` 阶段读 `ctx.connection` 会抛
    `cannot get property connection without inject`。
- **Client 侧**（`src/client/plugin-config.ts`）：新增 `isServerConfigEnabled`、
  `fetchServerConfig`、`pushServerConfig`、`normalizeServerConfig`、`bootstrapServerConfig`。
  启动时拉取服务端配置覆盖本地；保存时按 `serverEnabled` 开关回写。
  服务端开关单独存 `dsh.tide-theme.server-enabled`，避免拉取失败把自己锁死。

### 2. 新增配置项：隐藏原生底部统计条（`hideNativeDock`）

隐藏 DSH 原生底部统计胶囊。由于本插件的平铺 HUD 与原生胶囊**共用同一个**
`[data-composer-dock]` 容器，按「HUD 是否启用」分两种口径：

| HUD（dockStats） | hideNativeDock | 结果 |
|---|---|---|
| 开 | 开 | 只隐藏原生胶囊，HUD 保留（两个底条不叠加） |
| 开 | 关 | 原生胶囊被 HUD 接管（原有行为） |
| 关 | 开 | 整个容器隐藏（底条彻底消失，不留空白） |
| 关 | 关 | 原生底条正常显示 |

通过新增的 `body[data-dsh-tide-dock-stats]` 属性（`syncGate` 同步）门控。

### 3. 模型标签显示方式：精简模型名称（`shortModelName`）／只显示模型名称（`modelNameOnly`）

模型全名（如 `Model Router / DeepSeek-V4.1-Flash`）过长会把输入框撑变形。
提供三种口径，后两种**互斥**：

| 模式 | 开关 | 标签效果 |
|---|---|---|
| 完整 | 两个都关 | `厂商 / 模型` |
| 精简 | `shortModelName` | `厂前2 / 模前2`（如 `Mo / De`） |
| 仅模型名 | `modelNameOnly` | `模型`（去掉厂商前缀） |

两种精简模式下，完整名称都在鼠标悬停时显示。

**互斥实现落在配置层而非界面层**，因此任何写入路径都受约束：

- `saveSimplifyConfig()`：合并 patch 后若两者同时为 `true`，以本次 patch 中**显式开启**的那个为准，
  另一个自动置 `false`；两者都未显式开启时（脏配置）保留信息更多的精简模式。
- `normalizeServerConfig()`：从服务端恢复时同样收敛，防止远端脏配置让两个开关同时亮起。
- 标签计算处另有 `!nameOnly` 兜底，即便配置被外部改脏也不会同时生效。

用 `[...value].slice(0, 2)` 而非 `slice(0, 2)`，避免截断代理对（emoji / 生僻字）。

### 4. 《会话用量与性能看板》与《选择模型》合并为单弹窗

原为两个独立弹窗，宽度差异大。合并后统一约 400px 宽，用 tab 切换「模型 / 会话看板」；
供应商由 4 列改为 **2 列**网格，使两个 tab 的窗体宽度接近，减少切换时的尺寸跳变。

看板组件新增 **内嵌模式**（`DockStatsProps.embedded`），供弹窗 tab 复用：

- 跳过全部浮层定位计算（`if (embedded) return`），并跳过 resize 收起逻辑；
- 强制常驻展开（`effectiveOpen = embedded || open`），浮层样式改为 `style: undefined`；
- **不 createPortal**：portal 会把节点挂到 `document.body`，在弹窗里就变成游离浮层；
- 外层包 `[data-dsh-tide-stats-embedded]`，用 CSS 抹掉浮层的定位 / 阴影 / 背景。

**底部栏开启时不提供该 tab**：`dockStats` 为真时看板已常驻底栏，
弹窗里再放一份是重复信息，还会挤掉模型列表的高度。实现为

```ts
const statsTabAvailable = config.dockStats !== true && typeof StatsEmbedded === 'function'
const activeTab = statsTabAvailable ? popupTab : 'model'
```

tab 栏整条按 `statsTabAvailable` 条件渲染；渲染体一律用 `activeTab` 而非 `popupTab`，
这样用户正停在看板 tab 时把底栏打开，会自动回落到模型 tab，不会停在已不存在的面板上。

> 宿主注入的 `StatsEmbedded` 必须在 `createModelControl` 顶部取成局部常量
> （`const StatsEmbedded = props.StatsEmbedded`）。直接引用 `props.StatsEmbedded`
> 会拿到 `undefined`，tab 面板静默空白而不报错。

### 5. 修复：智能团队开关被主题覆盖

新版 DSH 把「启用智能团队」放进模型配置弹窗，原主题替换了整个弹窗导致按钮消失。
改为在合并弹窗内提供独立开关（自绘胶囊，复用已有的 `.dsh-tide-switch` 样式）。

- **服务获取**：必须走 `ctx.inject(['remote', 'remote.agentTeams'], ...)`。
  该服务在 `apply` 之后的依赖解析轮次才可用，直接读 `ctx.remote.agentTeams` 恒为
  `undefined`，表现为开关点下去毫无反应。
- **状态来源**：`useProjection('agentTeam')`。拿不到投影就**不渲染该行**，
  而不是渲染一颗永远点不动的开关。
- **写入**：`setEnabled(sessionId, enabled)`，调用期间置 `pending` 并 `disabled`，
  避免连点造成状态回跳。
- **降级**：服务未就绪时 `setTeamEnabled` 返回 `{ ok: false, error }` 而非抛错，
  开关表现为「点不动」，便于定位，而不是静默吞掉。

## 涉及文件

| 文件 | 改动 |
|---|---|
| `src/host/index.ts` | 新增 Host 侧配置路由 |
| `src/client/plugin-config.ts` | 新增 4 个配置键 + 服务端同步函数 + 互斥约束 |
| `src/client/plugin-settings.ts` | 新增 4 个设置项 |
| `src/client/model-control.ts` | 模型标签三种口径；弹窗 tab 栏与看板 tab；智能团队开关 |
| `src/client/dock-stats.ts` | 内嵌模式（不定位 / 不 portal / 常驻展开） |
| `src/client/dock-control.ts` | 透传 `setTeamEnabled`、`StatsEmbedded` |
| `src/client/index.ts` | 启动时拉取服务端配置；body 门控属性；agentTeams 注入；看板实例 |
| `src/client/styles.ts` | 原生底条隐藏门控；弹窗 2 列与宽度；tab 栏与内嵌看板样式 |

## 构建与验证

```bash
pnpm install
pnpm exec tsc --noEmit -p tsconfig.json   # 类型检查
pnpm exec vitest run                       # 183 个用例
pnpm exec tsdown                           # 产出 lib/
```

## 安装

```bash
dsh plugin --profile web add git+https://github.com/iridiumgit/dsh-tide-theme.git
```

> `lib/` 是构建产物且被 `.gitignore` 忽略，安装时需要本地构建，
> 或直接使用 npm 上的上游版本再手工打补丁。
