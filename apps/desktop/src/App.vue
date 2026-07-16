<script setup lang="ts">
import {
  createWorkbenchProjectConfig,
  parseWorkbenchProjectConfig,
  stringifyWorkbenchProjectConfig,
  type WorkbenchEnvironment,
  type WorkbenchProjectConfig
} from '@h5-test-workbench/config-core'
import { computed, onMounted, ref, watch } from 'vue'

type AccentTone = 'teal' | 'amber' | 'slate'

interface RouteDraft {
  id: string
  path: string
  rewrite: string
  enabled: boolean
}

interface EnvironmentDraft {
  id: string
  name: string
  proxyTarget: string
  previewUrl: string
  readonly: boolean
  accent: AccentTone
}

interface WorkbenchDraft {
  projectName: string
  staticDir: string
  port: number
  host: string
  historyApiFallback: boolean
  activeEnvironmentId: string
  notes: string
  routes: RouteDraft[]
  environments: EnvironmentDraft[]
}

const STORAGE_KEY = 'h5tw.desktop.project-config.v2'
const FEEDBACK_DURATION = 1600
const ACCENT_CYCLE: AccentTone[] = ['teal', 'amber', 'slate']

const workspaces = [
  {
    title: 'Preview Server',
    desc: '本地静态资源预览、多环境代理切换、统一启动入口。',
    tone: 'teal'
  },
  {
    title: 'Login Kit',
    desc: '测试账号模板、表单自动填充、token 与本地存储注入。',
    tone: 'amber'
  },
  {
    title: 'Device Lab',
    desc: '移动端视口、UA 切换、触摸与签名调试。',
    tone: 'slate'
  }
] as const

const milestones = [
  '先完成 Preview Server 的本地预览与代理能力',
  '接入桌面端工作台与设备预览区',
  '再补登录助手与测试身份切换',
  '最后强化触摸、签名与 WebView 调试体验'
]

const draft = ref<WorkbenchDraft>(createDefaultDraft())
const feedbackMessage = ref('')
const importedFileName = ref('')
const configInputRef = ref<HTMLInputElement | null>(null)

function createId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
}

function createRoute(path: string, rewrite = '', enabled = true): RouteDraft {
  return {
    id: createId(),
    path,
    rewrite,
    enabled
  }
}

function createEnvironmentDraft(environment: Partial<WorkbenchEnvironment>, index: number): EnvironmentDraft {
  return {
    id: createId(),
    name: environment.name ?? `Environment ${index + 1}`,
    proxyTarget: environment.proxyTarget ?? '',
    previewUrl: environment.previewUrl ?? '',
    readonly: environment.readonly ?? false,
    accent: ACCENT_CYCLE[index % ACCENT_CYCLE.length]
  }
}

function createDraftFromConfig(config: WorkbenchProjectConfig): WorkbenchDraft {
  const environments = (config.environments.length > 0
    ? config.environments
    : [{ name: 'Local Dist', proxyTarget: '' }]
  ).map((environment, index) => createEnvironmentDraft(environment, index))

  const activeEnvironmentId =
    environments.find((environment) => environment.name === config.activeEnvironment)?.id ?? environments[0].id

  return {
    projectName: config.projectName,
    staticDir: config.staticDir,
    port: config.preview.port,
    host: config.preview.host,
    historyApiFallback: config.preview.historyApiFallback,
    activeEnvironmentId,
    notes: config.notes ?? '',
    routes: config.proxyRoutes.map((route) => createRoute(route.path, route.rewrite ?? '', route.enabled ?? true)),
    environments
  }
}

function createDefaultDraft(): WorkbenchDraft {
  return createDraftFromConfig(
    createWorkbenchProjectConfig({
      notes: '先接 Preview Server，再把 Device Lab 的真实预览接进来。'
    })
  )
}

const enabledRoutes = computed(() => draft.value.routes.filter((route) => route.enabled && route.path.trim().length > 0))

const previewUrl = computed(() => `http://${draft.value.host}:${draft.value.port}`)

const currentEnvironment = computed(() => {
  return (
    draft.value.environments.find((environment) => environment.id === draft.value.activeEnvironmentId) ??
    draft.value.environments[0]
  )
})

const activeProxyTarget = computed(() => currentEnvironment.value?.proxyTarget.trim() ?? '')

const currentConfig = computed(() =>
  createWorkbenchProjectConfig({
    projectName: draft.value.projectName,
    staticDir: draft.value.staticDir,
    preview: {
      port: draft.value.port,
      host: draft.value.host,
      historyApiFallback: draft.value.historyApiFallback,
      enableCors: true
    },
    proxyRoutes: draft.value.routes.map((route) => ({
      path: route.path,
      rewrite: route.rewrite || undefined,
      enabled: route.enabled
    })),
    environments: draft.value.environments.map((environment) => ({
      name: environment.name.trim() || 'Unnamed Environment',
      proxyTarget: environment.proxyTarget.trim(),
      previewUrl: environment.previewUrl.trim() || undefined,
      readonly: environment.readonly || undefined
    })),
    activeEnvironment: currentEnvironment.value?.name ?? 'Local Dist',
    notes: draft.value.notes.trim() || undefined
  })
)

const configPreview = computed(() => stringifyWorkbenchProjectConfig(currentConfig.value))

const runtimeFacts = computed(() => [
  { label: 'Active Env', value: currentEnvironment.value?.name ?? '未设置' },
  { label: 'Preview URL', value: previewUrl.value },
  { label: 'Env Slots', value: `${draft.value.environments.length}` }
])

const importedConfigLabel = computed(() => importedFileName.value || '本地草稿')

const validationIssues = computed(() => {
  const issues: string[] = []

  if (!draft.value.staticDir.trim()) {
    issues.push('还没有填写静态资源目录，当前命令只能作为草稿。')
  }

  if (!Number.isInteger(draft.value.port) || draft.value.port <= 0) {
    issues.push('端口需要是一个合法的正整数。')
  }

  if (enabledRoutes.value.length === 0) {
    issues.push('当前没有启用任何代理路径。')
  }

  if (draft.value.environments.length === 0) {
    issues.push('至少保留一个环境槽位。')
  }

  if (enabledRoutes.value.length > 0 && !activeProxyTarget.value) {
    issues.push('当前环境还没有代理目标，命令里不会带上 --target。')
  }

  return issues
})

const startupCommand = computed(() => {
  const args = [
    'pnpm --filter @h5-test-workbench/preview-server dev --',
    `--dir "${draft.value.staticDir || './dist'}"`,
    `--port ${draft.value.port}`,
    `--host ${draft.value.host}`
  ]

  if (activeProxyTarget.value) {
    args.push(`--target "${activeProxyTarget.value}"`)
  }

  if (enabledRoutes.value.length > 0) {
    args.push(`--routes "${enabledRoutes.value.map((route) => route.path.trim()).join(',')}"`)
  }

  return args.join(' ')
})

function hydrateDraft(raw: string | null): void {
  if (!raw) {
    return
  }

  try {
    draft.value = createDraftFromConfig(parseWorkbenchProjectConfig(raw))
  } catch (error) {
    console.error('[DesktopShell] failed to restore local draft', error)
  }
}

function addRoute(): void {
  draft.value.routes.push(createRoute('/api'))
}

function removeRoute(routeId: string): void {
  draft.value.routes = draft.value.routes.filter((route) => route.id !== routeId)
}

function addEnvironment(): void {
  draft.value.environments.push(
    createEnvironmentDraft(
      {
        name: `Custom Env ${draft.value.environments.length + 1}`,
        proxyTarget: ''
      },
      draft.value.environments.length
    )
  )
}

function removeEnvironment(environmentId: string): void {
  if (draft.value.environments.length <= 1) {
    setFeedback('至少保留一个环境槽位')
    return
  }

  const nextEnvironments = draft.value.environments.filter((environment) => environment.id !== environmentId)
  draft.value.environments = nextEnvironments.map((environment, index) => ({
    ...environment,
    accent: ACCENT_CYCLE[index % ACCENT_CYCLE.length]
  }))

  if (!draft.value.environments.some((environment) => environment.id === draft.value.activeEnvironmentId)) {
    draft.value.activeEnvironmentId = draft.value.environments[0]?.id ?? ''
  }
}

function applyEnvironment(environmentId: string): void {
  draft.value.activeEnvironmentId = environmentId
}

function toggleEnvironmentReadonly(environment: EnvironmentDraft): void {
  environment.readonly = !environment.readonly
}

function setFeedback(message: string): void {
  feedbackMessage.value = message
  window.setTimeout(() => {
    if (feedbackMessage.value === message) {
      feedbackMessage.value = ''
    }
  }, FEEDBACK_DURATION)
}

async function copyCommand(): Promise<void> {
  try {
    await navigator.clipboard.writeText(startupCommand.value)
    setFeedback('已复制 Preview 命令')
  } catch (error) {
    console.error('[DesktopShell] failed to copy command', error)
  }
}

async function copyConfig(): Promise<void> {
  try {
    await navigator.clipboard.writeText(configPreview.value)
    setFeedback('已复制项目配置 JSON')
  } catch (error) {
    console.error('[DesktopShell] failed to copy config', error)
  }
}

function openConfigImport(): void {
  configInputRef.value?.click()
}

async function handleConfigImport(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) {
    return
  }

  try {
    const content = await file.text()
    draft.value = createDraftFromConfig(parseWorkbenchProjectConfig(content))
    importedFileName.value = file.name
    setFeedback(`已载入 ${file.name}`)
  } catch (error) {
    console.error('[DesktopShell] failed to import config', error)
    setFeedback('配置文件读取失败')
  } finally {
    input.value = ''
  }
}

function downloadConfig(): void {
  const blob = new Blob([configPreview.value], { type: 'application/json;charset=utf-8' })
  const objectUrl = window.URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  const normalizedName =
    draft.value.projectName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'h5-test-workbench'

  anchor.href = objectUrl
  anchor.download = `${normalizedName}.json`
  anchor.click()
  window.URL.revokeObjectURL(objectUrl)
  setFeedback('已下载项目配置文件')
}

function resetDraft(): void {
  draft.value = createDefaultDraft()
  importedFileName.value = ''
  setFeedback('已恢复默认草稿')
}

onMounted(() => {
  hydrateDraft(window.localStorage.getItem(STORAGE_KEY))
})

watch(
  draft,
  () => {
    // 这里先把配置草稿持久化成公开配置格式，后面桌面端和 CLI 可以直接共享。
    window.localStorage.setItem(STORAGE_KEY, configPreview.value)
  },
  { deep: true }
)
</script>

<template>
  <div class="desktop-shell">
    <div class="ambient ambient-left"></div>
    <div class="ambient ambient-right"></div>

    <aside class="side-rail reveal-1">
      <div class="brand-block">
        <div class="brand-mark">H5</div>
        <div>
          <p class="eyebrow">Workbench</p>
          <h1>H5 Test Workbench</h1>
        </div>
      </div>

      <nav class="rail-nav">
        <button class="rail-item active">
          <span class="rail-dot"></span>
          <span>Control Tower</span>
        </button>
        <button class="rail-item">
          <span class="rail-dot"></span>
          <span>Preview Server</span>
        </button>
        <button class="rail-item">
          <span class="rail-dot"></span>
          <span>Login Kit</span>
        </button>
        <button class="rail-item">
          <span class="rail-dot"></span>
          <span>Device Lab</span>
        </button>
      </nav>

      <section class="side-note">
        <p class="eyebrow">Build Direction</p>
        <p>
          桌面壳已切到更轻量的 Tauri 路线，后续优先追求启动快、内存轻、交互顺。
        </p>
      </section>
    </aside>

    <main class="main-stage">
      <section class="hero reveal-2">
        <div class="hero-copy">
          <p class="eyebrow">Session Studio</p>
          <h2>把预览、代理和设备调试放进一个真正可配置的控制台。</h2>
          <p class="hero-text">
            这不是一个“又一个预览器”，而是一块把静态资源、代理路径、环境槽位和调试动作串起来的桌面工作台。
          </p>

          <div class="hero-facts">
            <div v-for="fact in runtimeFacts" :key="fact.label" class="fact-chip">
              <span>{{ fact.label }}</span>
              <strong>{{ fact.value }}</strong>
            </div>
          </div>

          <div class="hero-actions">
            <button class="primary-action" @click="copyCommand">
              复制 Preview 启动命令
            </button>
            <button class="ghost-action" @click="openConfigImport">导入项目配置</button>
            <button class="ghost-action" @click="downloadConfig">下载项目配置</button>
            <button class="ghost-action" @click="resetDraft">恢复默认草稿</button>
          </div>

          <p v-if="feedbackMessage" class="action-feedback">{{ feedbackMessage }}</p>
        </div>

        <div class="command-card">
          <div class="command-head">
            <div>
              <p class="eyebrow">Preview Command</p>
              <h3>本地启动命令草稿</h3>
            </div>
            <span class="status-badge">Draft</span>
          </div>

          <pre class="command-box">{{ startupCommand }}</pre>

          <div class="preview-meta">
            <div class="meta-row">
              <span>Config Source</span>
              <strong>{{ importedConfigLabel }}</strong>
            </div>
            <div class="meta-row">
              <span>Proxy Target</span>
              <strong>{{ activeProxyTarget || '未设置' }}</strong>
            </div>
          </div>

          <ul v-if="validationIssues.length > 0" class="issue-list">
            <li v-for="issue in validationIssues" :key="issue">{{ issue }}</li>
          </ul>

          <div class="preview-meta">
            <div class="meta-row">
              <span>Preview URL</span>
              <strong>{{ previewUrl }}</strong>
            </div>
            <div class="meta-row">
              <span>Enabled Routes</span>
              <strong>{{ enabledRoutes.length }}</strong>
            </div>
          </div>
        </div>
      </section>

      <section class="control-grid reveal-3">
        <article class="control-card">
          <div class="section-head">
            <div>
              <p class="eyebrow">Project Draft</p>
              <h3>工作台基础配置</h3>
            </div>
          </div>

          <div class="field-grid">
            <label class="field">
              <span>项目名称</span>
              <input v-model="draft.projectName" type="text" placeholder="例如：Citizen H5 Workspace" />
            </label>

            <label class="field field-wide">
              <span>静态资源目录</span>
              <input v-model="draft.staticDir" type="text" placeholder="/path/to/dist" />
            </label>

            <label class="field">
              <span>Host</span>
              <input v-model="draft.host" type="text" placeholder="127.0.0.1" />
            </label>

            <label class="field">
              <span>Port</span>
              <input v-model.number="draft.port" type="number" min="1" step="1" />
            </label>

            <label class="field field-toggle">
              <span>History Fallback</span>
              <button
                class="toggle-chip"
                :class="{ active: draft.historyApiFallback }"
                type="button"
                @click="draft.historyApiFallback = !draft.historyApiFallback"
              >
                {{ draft.historyApiFallback ? '已开启' : '已关闭' }}
              </button>
            </label>
          </div>

          <label class="field field-note">
            <span>当前备注</span>
            <textarea v-model="draft.notes" rows="4" placeholder="记录当前调试重点与待接入事项"></textarea>
          </label>
        </article>

        <article class="control-card">
          <div class="section-head">
            <div>
              <p class="eyebrow">Route Matrix</p>
              <h3>代理路径与重写规则</h3>
            </div>

            <button class="mini-action" type="button" @click="addRoute">新增路径</button>
          </div>

          <div class="route-list">
            <div v-for="route in draft.routes" :key="route.id" class="route-row">
              <button
                class="route-switch"
                :class="{ active: route.enabled }"
                type="button"
                @click="route.enabled = !route.enabled"
              >
                {{ route.enabled ? 'ON' : 'OFF' }}
              </button>

              <input v-model="route.path" type="text" placeholder="/api" />
              <input v-model="route.rewrite" type="text" placeholder="可选重写，例如 /" />
              <button class="route-delete" type="button" @click="removeRoute(route.id)">删除</button>
            </div>
          </div>
        </article>

        <article class="control-card">
          <div class="section-head">
            <div>
              <p class="eyebrow">Config Export</p>
              <h3>项目配置 JSON 草稿</h3>
            </div>
          </div>

          <pre class="config-box">{{ configPreview }}</pre>
        </article>
      </section>

      <section class="workspace-grid reveal-4">
        <article
          v-for="item in workspaces"
          :key="item.title"
          class="workspace-card"
          :data-tone="item.tone"
        >
          <p class="eyebrow">{{ item.title }}</p>
          <h3>{{ item.title }}</h3>
          <p>{{ item.desc }}</p>
        </article>
      </section>
    </main>

    <aside class="right-panel reveal-5">
      <section class="panel-card">
        <div class="panel-head">
          <p class="eyebrow">Runtime Slots</p>
          <button class="mini-action" type="button" @click="addEnvironment">新增环境</button>
        </div>

        <div class="env-editor-list">
          <div
            v-for="environment in draft.environments"
            :key="environment.id"
            class="env-editor"
            :data-accent="environment.accent"
          >
            <div class="env-topline">
              <strong>{{ environment.name || '未命名环境' }}</strong>

              <div class="env-actions">
                <button class="env-apply" type="button" @click="applyEnvironment(environment.id)">
                  {{ draft.activeEnvironmentId === environment.id ? '当前环境' : '设为当前' }}
                </button>
                <button class="route-delete env-delete" type="button" @click="removeEnvironment(environment.id)">
                  删除
                </button>
              </div>
            </div>

            <div class="env-fields">
              <input v-model="environment.name" type="text" placeholder="环境名称，例如 QA Gateway" />
              <input v-model="environment.proxyTarget" type="text" placeholder="https://qa.example.com" />
              <input v-model="environment.previewUrl" type="text" placeholder="可选预览地址，例如 http://127.0.0.1:5174" />
            </div>

            <div class="env-footer">
              <button
                class="toggle-chip env-toggle"
                :class="{ active: environment.readonly }"
                type="button"
                @click="toggleEnvironmentReadonly(environment)"
              >
                {{ environment.readonly ? '只读环境' : '可写环境' }}
              </button>
              <span class="env-hint">
                {{ draft.activeEnvironmentId === environment.id ? '当前命令将使用这个环境' : '可切换到这个环境生成命令' }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section class="panel-card">
        <p class="eyebrow">Current Draft</p>
        <dl class="summary-list">
          <div>
            <dt>Project</dt>
            <dd>{{ draft.projectName }}</dd>
          </div>
          <div>
            <dt>Environment</dt>
            <dd>{{ currentEnvironment?.name ?? '未设置' }}</dd>
          </div>
          <div>
            <dt>Proxy Target</dt>
            <dd>{{ activeProxyTarget || '未设置' }}</dd>
          </div>
          <div>
            <dt>Routes</dt>
            <dd>{{ enabledRoutes.length }} enabled</dd>
          </div>
          <div>
            <dt>Fallback</dt>
            <dd>{{ draft.historyApiFallback ? 'On' : 'Off' }}</dd>
          </div>
        </dl>
      </section>

      <section class="panel-card">
        <p class="eyebrow">Roadmap Focus</p>
        <ol class="milestone-list">
          <li v-for="item in milestones" :key="item">{{ item }}</li>
        </ol>
      </section>
    </aside>

    <input
      ref="configInputRef"
      class="hidden-input"
      type="file"
      accept=".json,application/json"
      @change="handleConfigImport"
    />
  </div>
</template>
