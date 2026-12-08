/**
 * 潮汐主题与增强插件的可视化配置数据模型。
 *
 * 用户可在插件管理页面中直接切换各项功能的启用/禁用，
 * 配置即时生效并持久化保存在 localStorage 中，无需修改配置文件或重启应用。
 */

export interface SimplifyConfig {
  /** 底部栏是否展示平铺统计指标（轮步、容量、TPS、缓存率、单轮耗时） */
  dockStats: boolean
  /** 上下文容量高占用时是否变色警戒（绿色舒适、橙色提醒、红色告急） */
  contextColorAlert: boolean
  /** 是否启用子代理协同派发图卡片 */
  delegationPanel: boolean
  /** 子代理派发图默认是否展开（默认 false 折叠，仅显示精简摘要） */
  delegationExpandedDefault: boolean
  /** 侧栏是否启用未归档/归档分页与实时筛选框 */
  sidebarTabs: boolean
  /** 侧栏是否启用工作区分组与折叠控制 */
  sidebarGrouping: boolean
  /** 隐藏侧栏顶部的筛选输入行（含工作区分组下拉），给列表让出垂直空间。 */
  hideSidebarFilter: boolean
  /** 侧栏未置顶文件夹默认可见数量上限（默认 5） */
  sidebarUnpinnedLimit: number
  /** 输入框左下方是否启用模型与思考等级控件 */
  modelControl: boolean
  /** 输入框右下方是否启用权限预设切换控件 */
  permissionControl: boolean
  /** 是否在每轮回答尾部展示该轮总耗时徽标 */
  turnDuration: boolean
  /** 是否启用潮汐主题材质（中性蓝灰表面、清晰边界与有限浮层模糊） */
  themeOverrides: boolean
  /** 是否隐藏 DSH 原生底部统计条（会话规模 / tok 用量 / 缓存命中） */
  hideNativeDock: boolean
  /** 输入框内的模型标签是否精简为「厂商前 2 字 / 模型前 2 字」 */
  shortModelName: boolean
  /** 输入框内的模型标签是否只显示模型名称（去掉厂商前缀）；与 shortModelName 互斥 */
  modelNameOnly: boolean
  /** 是否把配置同步到 Host 侧，以便跨设备 / 跨浏览器恢复 */
  serverEnabled: boolean
}

export const DEFAULT_SIMPLIFY_CONFIG: Readonly<SimplifyConfig> = Object.freeze({
  dockStats: true,
  contextColorAlert: true,
  delegationPanel: true,
  delegationExpandedDefault: false,
  sidebarTabs: true,
  sidebarGrouping: true,
  hideSidebarFilter: false,
  sidebarUnpinnedLimit: 5,
  modelControl: true,
  permissionControl: true,
  turnDuration: true,
  themeOverrides: true,
  hideNativeDock: false,
  shortModelName: false,
  modelNameOnly: false,
  serverEnabled: false
})

export const CONFIG_STORAGE_KEY = 'dsh.tide-theme.config'
export const CONFIG_CHANGE_EVENT = 'dsh-tide-theme:config-change'

function parseLimit(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.min(100, Math.round(val))
  }
  return fallback
}

/** 从 localStorage 读取当前配置，缺省项回退到默认值 */
export function loadSimplifyConfig(): SimplifyConfig {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SIMPLIFY_CONFIG }
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SIMPLIFY_CONFIG }
    const parsed = JSON.parse(raw) as Partial<SimplifyConfig>
    return {
      dockStats: typeof parsed.dockStats === 'boolean' ? parsed.dockStats : DEFAULT_SIMPLIFY_CONFIG.dockStats,
      contextColorAlert: typeof parsed.contextColorAlert === 'boolean' ? parsed.contextColorAlert : DEFAULT_SIMPLIFY_CONFIG.contextColorAlert,
      delegationPanel: typeof parsed.delegationPanel === 'boolean' ? parsed.delegationPanel : DEFAULT_SIMPLIFY_CONFIG.delegationPanel,
      delegationExpandedDefault: typeof parsed.delegationExpandedDefault === 'boolean' ? parsed.delegationExpandedDefault : DEFAULT_SIMPLIFY_CONFIG.delegationExpandedDefault,
      sidebarTabs: typeof parsed.sidebarTabs === 'boolean' ? parsed.sidebarTabs : DEFAULT_SIMPLIFY_CONFIG.sidebarTabs,
      sidebarGrouping: typeof parsed.sidebarGrouping === 'boolean' ? parsed.sidebarGrouping : DEFAULT_SIMPLIFY_CONFIG.sidebarGrouping,
      hideSidebarFilter: typeof parsed.hideSidebarFilter === 'boolean' ? parsed.hideSidebarFilter : DEFAULT_SIMPLIFY_CONFIG.hideSidebarFilter,
      sidebarUnpinnedLimit: parseLimit(parsed.sidebarUnpinnedLimit, DEFAULT_SIMPLIFY_CONFIG.sidebarUnpinnedLimit),
      modelControl: typeof parsed.modelControl === 'boolean' ? parsed.modelControl : DEFAULT_SIMPLIFY_CONFIG.modelControl,
      permissionControl: typeof parsed.permissionControl === 'boolean' ? parsed.permissionControl : DEFAULT_SIMPLIFY_CONFIG.permissionControl,
      turnDuration: typeof parsed.turnDuration === 'boolean' ? parsed.turnDuration : DEFAULT_SIMPLIFY_CONFIG.turnDuration,
      themeOverrides: typeof parsed.themeOverrides === 'boolean' ? parsed.themeOverrides : DEFAULT_SIMPLIFY_CONFIG.themeOverrides,
      hideNativeDock: typeof parsed.hideNativeDock === 'boolean' ? parsed.hideNativeDock : DEFAULT_SIMPLIFY_CONFIG.hideNativeDock,
      shortModelName: typeof parsed.shortModelName === 'boolean' ? parsed.shortModelName : DEFAULT_SIMPLIFY_CONFIG.shortModelName,
      modelNameOnly: typeof parsed.modelNameOnly === 'boolean' ? parsed.modelNameOnly : DEFAULT_SIMPLIFY_CONFIG.modelNameOnly,
      serverEnabled: typeof parsed.serverEnabled === 'boolean' ? parsed.serverEnabled : DEFAULT_SIMPLIFY_CONFIG.serverEnabled
    }
  } catch {
    return { ...DEFAULT_SIMPLIFY_CONFIG }
  }
}

/** Host 侧配置路由地址 */
export const SERVER_CONFIG_URL = '/api/dsh-tide-theme/config'
export const SERVER_ENABLED_KEY = 'dsh.tide-theme.server-enabled'

/** 服务端同步是否启用（独立于配置本体，避免拉取失败把自己锁死） */
export function isServerConfigEnabled(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(SERVER_ENABLED_KEY) === '1'
  } catch {
    return false
  }
}

/** 从 Host 侧读取配置；任何失败都返回 null，不影响本地配置可用性 */
export async function fetchServerConfig(): Promise<Partial<SimplifyConfig> | null> {
  if (typeof fetch !== 'function') return null
  try {
    const res = await fetch(SERVER_CONFIG_URL, { method: 'GET', cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json() as { ok?: boolean; configured?: boolean; config?: unknown }
    if (!data || data.ok === false || !data.configured) return null
    if (typeof data.config !== 'object' || data.config === null) return null
    return data.config as Partial<SimplifyConfig>
  } catch {
    return null
  }
}

/** 把配置写回 Host 侧；返回是否成功 */
export async function pushServerConfig(config: SimplifyConfig): Promise<boolean> {
  if (typeof fetch !== 'function') return false
  try {
    const res = await fetch(SERVER_CONFIG_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ config })
    })
    if (!res.ok) return false
    const data = await res.json() as { ok?: boolean }
    return Boolean(data && data.ok !== false)
  } catch {
    return false
  }
}

/** 用服务端配置覆盖本地（逐键做类型校验，脏数据不会污染默认值） */
export function normalizeServerConfig(config: Partial<SimplifyConfig> | null): SimplifyConfig {
  const merged: SimplifyConfig = { ...DEFAULT_SIMPLIFY_CONFIG }
  if (!config || typeof config !== 'object') return merged
  for (const key of Object.keys(DEFAULT_SIMPLIFY_CONFIG) as Array<keyof SimplifyConfig>) {
    const def = DEFAULT_SIMPLIFY_CONFIG[key]
    const val = config[key]
    if (typeof val === typeof def) {
      (merged as unknown as Record<string, unknown>)[key] = val
    }
  }
  // 与服务端语义一致：能从服务端恢复，说明该能力正在使用中
  merged.serverEnabled = true
  // 服务端可能存着两个互斥项同时为 true 的脏配置，恢复时收敛为精简模式
  if (merged.shortModelName && merged.modelNameOnly) merged.modelNameOnly = false
  return merged
}

/** 启动时拉取服务端配置并落地到本地；失败静默回退本地值 */
export async function bootstrapServerConfig(): Promise<void> {
  if (!isServerConfigEnabled()) return
  const remote = await fetchServerConfig()
  if (!remote) return
  const next = normalizeServerConfig(remote)
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next))
    } catch {
      return
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CONFIG_CHANGE_EVENT, { detail: next }))
  }
}

/** 保存部分或全部配置更新，并向全局广播变更事件；存储失败显式抛错，不伪装假成功 */
export function saveSimplifyConfig(patch: Partial<SimplifyConfig>): SimplifyConfig {
  const current = loadSimplifyConfig()
  const next: SimplifyConfig = { ...current, ...patch }
  // 「精简模型名称」与「只显示模型名称」互斥：以本次 patch 中显式开启的那个为准，
  // 另一个自动关闭；两者都未显式开启时（如从服务端恢复脏配置）保留信息更多的精简模式。
  if (next.shortModelName && next.modelNameOnly) {
    if (patch.modelNameOnly === true) next.shortModelName = false
    else next.modelNameOnly = false
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next))
    } catch (e) {
      console.error('[dsh-tide-theme] 无法保存配置到 localStorage:', e)
      throw e
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      if (next.serverEnabled) localStorage.setItem(SERVER_ENABLED_KEY, '1')
      else localStorage.removeItem(SERVER_ENABLED_KEY)
    } catch {
      // 服务端开关写入失败不应阻断本地保存
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CONFIG_CHANGE_EVENT, { detail: next }))
  }
  if (isServerConfigEnabled()) void pushServerConfig(next)
  return next
}

/** 重置所有配置项为默认值 */
export function resetSimplifyConfig(): SimplifyConfig {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(CONFIG_STORAGE_KEY)
    } catch (e) {
      console.error('[dsh-tide-theme] 无法清除 localStorage 配置:', e)
      throw e
    }
  }
  const next = { ...DEFAULT_SIMPLIFY_CONFIG }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CONFIG_CHANGE_EVENT, { detail: next }))
  }
  return next
}

/** 监听配置变更事件，返回取消订阅函数 */
export function onSimplifyConfigChange(listener: (config: SimplifyConfig) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<SimplifyConfig>
    listener(custom.detail ?? loadSimplifyConfig())
  }
  window.addEventListener(CONFIG_CHANGE_EVENT, handler)
  return () => window.removeEventListener(CONFIG_CHANGE_EVENT, handler)
}

/** React Hook：在组件中响应式读写当前插件配置 */
export function useSimplifyConfig(hooks: {
  useState: <T>(init: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void]
  useEffect: (effect: () => void | (() => void), deps?: unknown[]) => void
}): [SimplifyConfig, (patch: Partial<SimplifyConfig>) => void] {
  const [config, setConfig] = hooks.useState<SimplifyConfig>(() => loadSimplifyConfig())
  hooks.useEffect(() => {
    return onSimplifyConfigChange((next) => {
      setConfig(next)
    })
  }, [])
  return [config, saveSimplifyConfig]
}
