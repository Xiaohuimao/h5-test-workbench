# 开始使用

## 当前阶段说明

这个仓库目前还没有发布可直接运行的正式版本，当前阶段的重点是：

- 明确产品边界
- 整理对外文档
- 搭建项目骨架
- 逐步迁移通用能力
- 确定桌面壳与工作台交互模型

如果你现在刚看到这个项目，最重要的信息是：它还在早期建设阶段，但方向已经收紧，不再是泛化的“预览小工具”，而是一个围绕 H5 联调与测试效率设计的工作台。

当前已经落地的内容：

- `packages/config-core`
- `packages/preview-server`
- `apps/desktop` 第一版 Tauri + Vue 工作台壳
- 项目配置 JSON 的导入、导出与本地草稿持久化

## 想解决什么问题

日常 H5 联调里，开发和测试经常会反复做这些动作：

- 本地包、测试包、线上地址来回切换
- 修改代理目标和接口前缀
- 反复录入测试账号和验证码
- 手动注入 token、cookie、localStorage
- 在桌面浏览器里勉强模拟移动端 WebView 行为

`H5 Test Workbench` 的目标就是把这些动作收拢成一套连续工作流。

## 预计模块

### preview-server

- 本地静态资源托管
- 代理规则管理
- 环境快速切换

### config-core

- 项目配置模型
- 环境配置模型
- 登录注入与账号模板配置

### login-kit

- 测试账号模板
- 表单自动填充规则
- token / cookie / localStorage 注入

### desktop

- 桌面端预览壳
- WebView 容器
- 调试面板与设备模拟能力

### touch-simulator

- 鼠标到触摸事件的桥接
- 签名板和触摸交互场景支持

## 仓库现在适合谁

- 对 H5 联调工具感兴趣，愿意跟进项目演进的开发者
- 有类似痛点，愿意提供需求和反馈的前端或测试同学
- 想关注桌面工具、WebView 调试和登录注入能力拆分过程的开发者

## 现在怎么参与

当前最适合的参与方式不是直接下载使用，而是：

1. 关注仓库后续更新
2. 提出你最关心的联调场景
3. 等首个可运行模块完成后再参与试用

## 当前怎么本地试运行

### 1. 安装依赖

```bash
pnpm install
```

### 2. 运行 preview-server

使用示例配置启动：

```bash
pnpm --filter @h5-test-workbench/preview-server dev -- --config ./examples/demo-configs/citizen-workspace.json
```

如果你已经有自己的静态产物目录，也可以直接传参：

```bash
pnpm --filter @h5-test-workbench/preview-server dev -- --dir "/path/to/dist" --target "https://qa.example.com"
```

注意：

- `--dir` 对应的目录里必须包含 `index.html`
- 示例配置里的路径和域名只是占位值，需要替换成你自己的项目值

### 3. 运行 desktop 工作台

```bash
pnpm dev:desktop
```

当前桌面端已经可以：

- 编辑项目名称、静态目录、端口和代理路径
- 编辑多个环境槽位并切换当前环境
- 下载当前项目配置 JSON
- 导入已有项目配置 JSON
- 自动保存当前草稿到本地

当前还没有接完的部分：

- 原生目录选择
- 内嵌 WebView 预览容器
- 登录辅助与注入能力
- 更深入的 Tauri 原生桌面能力

## 后续会优先推进什么

第一优先级：

- `preview-server`
- `desktop` 最小壳能力

第二优先级：

- `login-kit`
- `config-core`

第三优先级：

- `touch-simulator`
- 更贴近真实移动端场景的调试体验
