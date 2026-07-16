# H5 Test Workbench

一个面向 H5 联调与测试场景的桌面工作台。

## 项目简介

`H5 Test Workbench` 希望把前端在 H5/uniapp 联调时最常见的几类重复动作收拢到一个工具里：

- 本地静态资源预览
- 多环境代理切换
- 测试账号与登录辅助
- 移动端 WebView 调试
- 触摸与签名场景模拟

这个项目当前还处于 `Pre-alpha` 阶段，但已经不再只是方案仓库：

- 已完成 monorepo 基础工程
- 已落地 `config-core` 与 `preview-server` 第一版
- 已切换桌面壳方向为 `Tauri + Vue + Vite`
- 已搭好第一版桌面工作台，并支持项目配置导入、导出和环境草稿编辑

## 适用场景

- 需要频繁切换本地包、测试包、线上地址的前端开发者
- 需要在多个测试环境之间快速切换代理目标的联调人员
- 需要反复填写登录表单、注入 token 或本地存储的测试人员
- 需要在桌面端尽量贴近移动端 WebView 行为的 H5 开发者

## 计划能力

### 1. 资源预览

- 选择本地静态目录并快速启动预览
- 在线地址、本地地址统一切换
- 常见页面导航能力集成

### 2. 环境联调

- 多 API 前缀代理配置
- 测试环境、正式环境、自定义环境切换
- 本地静态资源与代理服务一体启动

### 3. 登录辅助

- 测试账号模板管理
- 登录表单自动填充
- localStorage / token / cookie 注入

### 4. 设备调试

- 移动端视口模拟
- UA 切换
- WebView 调试面板
- 触摸与签名板场景模拟

## 当前状态

- 已完成项目定位与公开文档整理
- 已完成基础目录与 workspace 搭建
- 已实现 `preview-server` 第一版代码
- 已完成第一版桌面工作台 UI 壳
- 已支持项目配置 JSON 的导入、下载与本地草稿持久化
- 正在继续接入更深的 Tauri 原生桌面能力

## 目录结构

```text
h5-test-workbench/
├── README.md
├── docs/
│   ├── getting-started.md
│   └── roadmap.md
├── apps/
│   └── desktop/
├── packages/
│   ├── config-core/
│   ├── login-kit/
│   ├── preview-server/
│   └── touch-simulator/
└── examples/
    └── demo-configs/
```

## 文档

- [开始使用](./docs/getting-started.md)
- [公开路线图](./docs/roadmap.md)

## 当前可试部分

当前最先可推进和可试用的是两块：

1. `preview-server`

```bash
pnpm install
pnpm --filter @h5-test-workbench/preview-server dev -- --config ./examples/demo-configs/citizen-workspace.json
```

如果你不想走配置文件，也可以直接传参：

```bash
pnpm --filter @h5-test-workbench/preview-server dev -- --dir "/path/to/dist" --target "https://qa.example.com"
```

2. `desktop`

```bash
pnpm dev:desktop
```

当前桌面端已可用于：

- 编辑项目基础配置
- 编辑环境槽位与代理路径
- 下载项目配置 JSON
- 导入已有项目配置 JSON
- 自动把当前草稿持久化到本地

## 开发原则

- 先解决真实联调问题，再扩展功能面
- 尽量保持工具轻量、直接、可配置
- 明确区分公开文档与内部方案文档
- 优先做可复用能力，而不是绑定某个公司的业务流程

## 参与方式

当前阶段更适合以下参与方式：

- 提 issue 反馈你在 H5 联调里的高频痛点
- 讨论你最想优先看到的模块顺序
- 等首个可运行版本出来后参与试用与反馈
