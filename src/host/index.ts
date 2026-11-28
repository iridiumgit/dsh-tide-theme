/**
 * 潮汐主题 —— Host 侧入口。
 *
 * 主题本身是纯 Client 能力；这里额外提供一条仅用于「配置存服务端」的路由，
 * 让配置能跨设备 / 跨浏览器缓存恢复（见 CHANGES.md）。
 */

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

export const name = 'dsh-tide-theme'

const TIDE_CONFIG_PATH = path.join(os.homedir(), '.dsh', 'tide-theme', 'server-config.json')
const TIDE_API_PREFIX = '/api/dsh-tide-theme'

/** 必须声明依赖 connection，否则 apply 阶段读 ctx.connection 会抛
 *  "cannot get property connection without inject"。 */
export const inject = ['connection']

function readServerConfig(): unknown {
  try {
    return JSON.parse(fs.readFileSync(TIDE_CONFIG_PATH, 'utf8'))
  } catch {
    return null
  }
}

function writeServerConfig(value: unknown): void {
  fs.mkdirSync(path.dirname(TIDE_CONFIG_PATH), { recursive: true })
  fs.writeFileSync(TIDE_CONFIG_PATH, JSON.stringify(value, null, 2), 'utf8')
}

function jsonResponse(body: unknown, status?: number): Response {
  return new Response(JSON.stringify(body), {
    status: status ?? 200,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  })
}

interface TideRoute {
  path: string
  methods: string[]
  fetch: (req: Request) => Promise<Response>
}

const tideRoutes: TideRoute[] = [
  {
    path: TIDE_API_PREFIX + '/config',
    // 同一路径只能注册一条：宿主按「精确路径」去重，把 GET 与 POST 写成两条独立路由会抛
    // "exact Fetch route ... is already registered"（实测会让整个插件条目不激活）。
    // 因此 GET/HEAD 读取与 POST 写入合并在同一条路由里，按 method 分发。
    methods: ['GET', 'HEAD', 'POST'],
    fetch: async (req: Request) => {
      const method = String(req?.method ?? 'GET').toUpperCase()
      if (method === 'POST') {
        let body: { config?: unknown }
        try {
          body = await req.json() as { config?: unknown }
        } catch {
          return jsonResponse({ ok: false, error: 'invalid JSON body' }, 400)
        }
        if (!body || typeof body !== 'object' || typeof body.config !== 'object' || body.config === null) {
          return jsonResponse({ ok: false, error: 'missing config object' }, 400)
        }
        try {
          writeServerConfig(body.config)
        } catch (error) {
          return jsonResponse({ ok: false, error: String((error as Error)?.message ?? error) }, 500)
        }
        return jsonResponse({ ok: true, config: body.config })
      }
      const config = readServerConfig()
      return jsonResponse({ ok: true, configured: config !== null, config })
    }
  }
]

interface TideContext {
  connection?: { fetch?: { register?: (route: unknown) => () => void } }
  get?: (name: string) => unknown
  logger?: { warn?: (message: string) => void }
  effect?: (fn: () => (() => void) | void, label?: string) => void
}

function warn(ctx: TideContext, message: string): void {
  try {
    ctx?.logger?.warn?.('dsh-tide-theme: ' + message)
  } catch {
    // logger 不可用不应影响插件加载
  }
}

function resolveConnection(ctx: TideContext): { fetch?: { register?: (route: unknown) => () => void } } | null {
  try {
    if (ctx?.connection) return ctx.connection
  } catch {
    // 未声明 inject 时会抛错，继续走 ctx.get 兜底
  }
  try {
    if (typeof ctx?.get === 'function') {
      return (ctx.get('connection') as { fetch?: { register?: (route: unknown) => () => void } } | undefined) ?? null
    }
  } catch {
    // 同上
  }
  return null
}

function applyServerRoutes(ctx: TideContext): () => void {
  const connection = resolveConnection(ctx)
  const register = connection?.fetch?.register
  if (typeof register !== 'function') {
    warn(ctx, 'connection.fetch unavailable, server config disabled')
    return () => {}
  }
  const disposers: Array<() => void> = []
  for (const route of tideRoutes) {
    // 逐条兜底：任一注册失败只降级该路由并告警，绝不让异常冒泡导致整个插件条目不激活
    // （历史症状：插件卡片显示「异常」且 Loader 报 "1 entry did not activate"）。
    try {
      disposers.push(register.call(connection!.fetch, {
        path: route.path,
        methods: route.methods,
        requestBody: 'buffered',
        fetch: route.fetch
      }))
    } catch (error) {
      warn(ctx, 'register ' + route.path + ' failed: ' + String((error as Error)?.message ?? error))
    }
  }
  return () => {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {
        // 释放失败无需处理
      }
    }
  }
}

export function apply(ctx: TideContext): void {
  ctx.effect?.(() => applyServerRoutes(ctx), 'dsh-tide-theme: config routes')
}
