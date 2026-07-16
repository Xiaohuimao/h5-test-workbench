export interface ProxyRouteRule {
  path: string
  rewrite?: string
  enabled?: boolean
}

export interface PreviewServerOptions {
  staticDir: string
  port: number
  host: string
  proxyTarget?: string
  proxyRoutes: ProxyRouteRule[]
  enableCors: boolean
  historyApiFallback: boolean
}

export interface WorkbenchEnvironment {
  name: string
  proxyTarget: string
  previewUrl?: string
  readonly?: boolean
}

export interface WorkbenchProjectConfig {
  projectName: string
  staticDir: string
  preview: Pick<PreviewServerOptions, 'port' | 'host' | 'historyApiFallback' | 'enableCors'>
  proxyRoutes: ProxyRouteRule[]
  environments: WorkbenchEnvironment[]
  activeEnvironment: string
  notes?: string
}

export const DEFAULT_PROXY_ROUTES: ProxyRouteRule[] = [
  { path: '/fcmis' },
  { path: '/nfgl' },
  { path: '/cas' },
  { path: '/ccs' },
  { path: '/file' }
]

export const DEFAULT_ENVIRONMENTS: WorkbenchEnvironment[] = [
  {
    name: 'Local Dist',
    proxyTarget: 'http://127.0.0.1:5174',
    previewUrl: 'http://127.0.0.1:5174'
  },
  {
    name: 'QA Gateway',
    proxyTarget: 'https://qa.example.com'
  },
  {
    name: 'Prod Mirror',
    proxyTarget: 'https://prod.example.com',
    readonly: true
  }
]

export function createPreviewServerOptions(
  overrides: Partial<PreviewServerOptions> = {}
): PreviewServerOptions {
  return {
    staticDir: overrides.staticDir ?? '',
    port: overrides.port ?? 5174,
    host: overrides.host ?? '127.0.0.1',
    proxyTarget: overrides.proxyTarget,
    proxyRoutes: overrides.proxyRoutes ?? DEFAULT_PROXY_ROUTES,
    enableCors: overrides.enableCors ?? true,
    historyApiFallback: overrides.historyApiFallback ?? true
  }
}

export function createWorkbenchProjectConfig(
  overrides: Partial<WorkbenchProjectConfig> = {}
): WorkbenchProjectConfig {
  return {
    projectName: overrides.projectName ?? 'Citizen H5 Workspace',
    staticDir: overrides.staticDir ?? '',
    preview: {
      port: overrides.preview?.port ?? 5174,
      host: overrides.preview?.host ?? '127.0.0.1',
      historyApiFallback: overrides.preview?.historyApiFallback ?? true,
      enableCors: overrides.preview?.enableCors ?? true
    },
    proxyRoutes: overrides.proxyRoutes ?? DEFAULT_PROXY_ROUTES,
    environments: overrides.environments ?? DEFAULT_ENVIRONMENTS,
    activeEnvironment: overrides.activeEnvironment ?? 'QA Gateway',
    notes: overrides.notes
  }
}

export function normalizeProxyRoutes(routes: ProxyRouteRule[]): ProxyRouteRule[] {
  return routes
    .filter((route) => route.enabled !== false && route.path.trim().length > 0)
    .map((route) => {
      const normalizedPath = route.path.startsWith('/') ? route.path : `/${route.path}`

      return {
        path: normalizedPath,
        rewrite: route.rewrite,
        enabled: route.enabled ?? true
      }
    })
}

export function stringifyWorkbenchProjectConfig(config: WorkbenchProjectConfig): string {
  return JSON.stringify(
    {
      ...config,
      proxyRoutes: normalizeProxyRoutes(config.proxyRoutes)
    },
    null,
    2
  )
}

export function parseWorkbenchProjectConfig(content: string): WorkbenchProjectConfig {
  const parsed = JSON.parse(content) as Partial<WorkbenchProjectConfig>

  // 这里统一回填默认值，避免旧配置缺字段时直接把桌面端或 CLI 拉崩。
  return createWorkbenchProjectConfig({
    ...parsed,
    proxyRoutes: parsed.proxyRoutes ? normalizeProxyRoutes(parsed.proxyRoutes) : undefined
  })
}
