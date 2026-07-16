import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import fs from 'fs'
import { type Server } from 'http'
import { createProxyMiddleware, type RequestHandler } from 'http-proxy-middleware'
import path from 'path'
import {
  createPreviewServerOptions,
  normalizeProxyRoutes,
  type PreviewServerOptions,
  type ProxyRouteRule
} from '@h5-test-workbench/config-core'

export class PreviewServer {
  private app: express.Express | null = null
  private server: Server | null = null
  private options: PreviewServerOptions

  constructor(options: Partial<PreviewServerOptions> = {}) {
    this.options = createPreviewServerOptions(options)
  }

  async start(): Promise<string> {
    if (this.server) {
      return this.getBaseUrl()
    }

    this.ensureStaticEntry()

    this.app = express()

    if (this.options.enableCors) {
      this.app.use(cors())
    }

    this.mountProxy()
    this.mountStaticFiles()

    await new Promise<void>((resolve, reject) => {
      this.server = this.app!.listen(this.options.port, this.options.host, () => resolve())
      this.server.on('error', (error) => reject(error))
    })

    return this.getBaseUrl()
  }

  async stop(): Promise<void> {
    if (!this.server) {
      return
    }

    await new Promise<void>((resolve, reject) => {
      this.server!.close((error) => {
        if (error) {
          reject(error)
          return
        }

        resolve()
      })
    })

    this.server = null
    this.app = null
  }

  updateProxyTarget(proxyTarget?: string): void {
    this.options = {
      ...this.options,
      proxyTarget
    }
  }

  updateProxyRoutes(proxyRoutes: ProxyRouteRule[]): void {
    this.options = {
      ...this.options,
      proxyRoutes
    }
  }

  getOptions(): PreviewServerOptions {
    return {
      ...this.options,
      proxyRoutes: [...this.options.proxyRoutes]
    }
  }

  private ensureStaticEntry(): void {
    const indexPath = path.join(this.options.staticDir, 'index.html')

    if (!this.options.staticDir || !fs.existsSync(indexPath)) {
      throw new Error(`静态目录中缺少 index.html：${indexPath}`)
    }
  }

  private mountProxy(): void {
    if (!this.app || !this.options.proxyTarget) {
      return
    }

    const routes = normalizeProxyRoutes(this.options.proxyRoutes)

    for (const route of routes) {
      this.app.use(route.path, this.createProxyHandler(route))
    }
  }

  private mountStaticFiles(): void {
    if (!this.app) {
      return
    }

    this.app.use(express.static(this.options.staticDir))

    if (!this.options.historyApiFallback) {
      return
    }

    // 这里统一把非接口请求回退到 index.html，方便 H5 路由调试
    this.app.get(/.*/, (req: Request, res: Response, next: NextFunction) => {
      const hasFileExtension = path.extname(req.path).length > 0

      if (hasFileExtension || req.path.startsWith('/api')) {
        next()
        return
      }

      res.sendFile(path.join(this.options.staticDir, 'index.html'))
    })
  }

  private createProxyHandler(route: ProxyRouteRule): RequestHandler {
    if (!this.options.proxyTarget) {
      return ((_req: Request, _res: Response, next: NextFunction) => next()) as RequestHandler
    }

    return createProxyMiddleware({
      target: this.options.proxyTarget,
      changeOrigin: true,
      pathRewrite: route.rewrite
        ? {
            [`^${route.path}`]: route.rewrite
          }
        : undefined,
      on: {
        proxyReq: (proxyReq, req) => {
          console.log(`[PreviewServer] ${req.method} ${req.url} -> ${this.options.proxyTarget}${proxyReq.path}`)
        },
        error: (error, req) => {
          console.error(`[PreviewServer] proxy error: ${req.method} ${req.url} - ${error.message}`)
        }
      }
    }) as RequestHandler
  }

  private getBaseUrl(): string {
    return `http://${this.options.host}:${this.options.port}`
  }
}
