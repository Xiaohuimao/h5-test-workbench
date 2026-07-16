#!/usr/bin/env node

import fs from 'fs'
import path from 'path'
import { parseArgs } from 'node:util'
import {
  DEFAULT_PROXY_ROUTES,
  parseWorkbenchProjectConfig,
  type ProxyRouteRule
} from '@h5-test-workbench/config-core'
import { PreviewServer } from './server'

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      config: {
        type: 'string',
        short: 'c'
      },
      dir: {
        type: 'string',
        short: 'd'
      },
      port: {
        type: 'string',
        short: 'p'
      },
      host: {
        type: 'string'
      },
      target: {
        type: 'string',
        short: 't'
      },
      routes: {
        type: 'string',
        short: 'r'
      }
    }
  })

  const configFromFile = values.config ? loadConfig(values.config) : null

  const staticDir = values.dir ?? configFromFile?.staticDir ?? ''

  if (!staticDir) {
    throw new Error('请使用 --dir 指定包含 index.html 的静态目录，或通过 --config 传入项目配置')
  }

  const customRoutes: ProxyRouteRule[] = values.routes
    ? values.routes
        .split(',')
        .map((route) => route.trim())
        .filter(Boolean)
        .map((route) => ({ path: route }))
    : (configFromFile?.proxyRoutes ?? DEFAULT_PROXY_ROUTES)

  const activeEnvironment = configFromFile?.environments.find(
    (environment) => environment.name === configFromFile.activeEnvironment
  )

  const server = new PreviewServer({
    staticDir,
    port: values.port ? Number(values.port) : (configFromFile?.preview.port ?? 5174),
    host: values.host ?? configFromFile?.preview.host ?? '127.0.0.1',
    proxyTarget: values.target ?? activeEnvironment?.proxyTarget,
    proxyRoutes: customRoutes
  })

  const baseUrl = await server.start()
  console.log(`[PreviewServer] started at ${baseUrl}`)
}

function loadConfig(configPath: string) {
  const resolvedPath = path.resolve(configPath)

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`配置文件不存在：${resolvedPath}`)
  }

  const content = fs.readFileSync(resolvedPath, 'utf-8')
  return parseWorkbenchProjectConfig(content)
}

main().catch((error) => {
  console.error(`[PreviewServer] start failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
