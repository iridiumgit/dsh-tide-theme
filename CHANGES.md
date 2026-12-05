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

### 5. 修复：智能团队开关被主题覆盖

新版 DSH 把「启用智能团队」放进模型配置弹窗，原主题替换了整个弹窗导致按钮消失。
改为在合并弹窗内提供独立开关。

## 涉及文件

| 文件 | 改动 |
|---|---|
| `src/host/index.ts` | 新增 Host 侧配置路由 |
| `src/client/plugin-config.ts` | 新增 4 个配置键 + 服务端同步函数 + 互斥约束 |
| `src/client/plugin-settings.ts` | 新增 4 个设置项 |
| `src/client/model-control.ts` | 模型标签三种口径（完整／精简／仅模型名） |
| `src/client/index.ts` | 启动时拉取服务端配置；body 门控属性 |
| `src/client/styles.ts` | 原生底条隐藏门控；弹窗 2 列与宽度 |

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
