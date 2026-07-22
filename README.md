# CodeForge AI — 项目说明文档

## 一、项目概述

CodeForge AI 是一个模仿 Atoms 平台的 AI 代码生成 Web 应用 Demo。用户可以通过自然语言对话描述需求，AI 实时生成 HTML/CSS/JS 代码，并在 iframe 沙箱中即时预览效果。

---

## 二、实现思路与关键取舍

### 核心架构选择

| 决策 | 选择 | 取舍考量 |
|------|------|----------|
| 代码编辑器 | CodeMirror 6 | 比 Monaco 轻量得多（~200KB vs ~2MB），TypeScript 支持好，扩展性强；牺牲了部分 IDE 级功能（如 IntelliSense） |
| 代码预览 | iframe + Blob URL | 安全沙箱隔离，无需额外服务器；但无法跨域通信，复杂项目预览受限 |
| AI 集成 | SiliconFlow API (deepseek-ai/DeepSeek-V3) | 通过后端代理调用 SiliconFlow 平台，成本更低；SSE 流式输出；需配置 SILICONFLOW_API_KEY |
| 后端方案 | Atoms Cloud (@metagptx/web-sdk) | 零运维，Auth/DB/AI 一站式；从 Supabase 迁移过来以统一技术栈 |
| 状态管理 | React Context + Hooks | 轻量、无额外依赖；对于当前规模足够，大规模时可能需要 Zustand/Redux |
| UI 框架 | Tailwind CSS + shadcn/ui | 快速开发，组件一致性好；深色主题（slate-950）配合 indigo/purple 渐变 |

### 关键技术决策

1. **从 Supabase 迁移到 Atoms Cloud** — 统一使用平台 SDK，减少外部依赖，Auth/DB 一站式
2. **AI 调用切换到 SiliconFlow** — 从 Atoms Cloud 内置 AI 切换到 SiliconFlow 平台（`deepseek-ai/DeepSeek-V3`），通过后端代理转发请求，成本更低、模型可控
3. **后端 AI 代理架构** — 前端从 localStorage 读取 JWT token，通过 `Authorization: Bearer` 头传递给后端；后端验证用户身份后代理请求到 SiliconFlow API，避免前端暴露 API Key
4. **流式输出** — AI 生成代码时使用 SSE（Server-Sent Events）流式返回，用户可实时看到代码逐字生成，体验更流畅
5. **CodeMirror 延迟初始化** — 仅在有代码内容时才创建编辑器实例，避免空状态下的渲染问题
6. **Safe Proxy 模式** — SDK 客户端可能为 null 时，使用 Proxy 对象安全降级，避免运行时崩溃
7. **localStorage 降级存储** — 当后端 Entities API 不可用时，项目数据自动降级到本地存储

---

## 三、当前完成程度

### ✅ 已完成

| 模块 | 功能 | 状态 |
|------|------|------|
| 用户认证 | OAuth 登录/登出、会话管理、Token 持久化 | ✅ 完成 |
| 项目管理 | 创建/列表/删除项目、localStorage 持久化 | ✅ 完成 |
| AI 对话 | 自然语言输入、流式 AI 代码生成、消息历史 | ✅ 完成 |
| 代码编辑 | CodeMirror 6 + One Dark 主题、语法高亮 | ✅ 完成 |
| 实时预览 | iframe 沙箱、Blob URL 渲染生成代码 | ✅ 完成 |
| 版本历史 | 版本列表 UI、回滚功能 | ✅ 完成 |
| 布局系统 | 可调整大小的分栏面板（左：项目/对话，右：代码/预览） | ✅ 完成 |
| 流式输出 | 打字机效果、实时代码预览、生成中指示器 | ✅ 完成 |
| 错误处理 | 认证失败提示、网络错误降级、Demo 模式 | ✅ 完成 |

### ⚠️ 部分完成 / 有限制

| 功能 | 现状 | 限制 |
|------|------|------|
| 后端数据持久化 | 使用 localStorage | Entities API 曾返回 405，已降级为本地存储 |
| AI 代码生成质量 | 依赖 deepseek-ai/DeepSeek-V3 (SiliconFlow) | 仅生成单文件 HTML/CSS/JS，不支持多文件项目 |
| 代码编辑 | 只读展示为主 | 用户编辑后不会触发重新预览（需手动） |
| 流式代码可视化 | 已实现流式生成和实时预览更新 | 代码编辑器中尚未实现逐行动画效果，目前是整体替换 |

### ❌ 未实现

- 多文件项目支持（目前仅单 HTML 文件）
- 代码导出/下载功能
- 协作编辑（多人实时协作）
- 部署发布功能（一键部署生成的代码）
- 对话上下文记忆（跨会话的项目理解）
- 移动端适配
- 单元测试 / E2E 测试

---

## 四、扩展方向与优先级

如果继续投入时间，建议按以下优先级推进：

### P0 — 核心体验提升（1-2 天）

1. **多文件项目支持** — 让 AI 生成包含 HTML + CSS + JS 分离文件的项目，文件树导航
2. **代码编辑即时预览** — 用户修改代码后自动刷新 iframe 预览
3. **后端数据持久化恢复** — 排查 Entities API 405 问题，实现云端项目存储
4. **代码生成可视化** — 在代码编辑器（Code 标签页）中流式输出生成的代码，让用户实时看到代码逐行出现，增强生成过程的可视化体验

### P1 — 功能完善（3-5 天）

4. **对话上下文增强** — 将已生成代码作为上下文传给 AI，支持迭代修改（"把按钮改成蓝色"）
5. **代码导出** — 支持下载为 ZIP 包或一键复制
6. **版本对比** — Diff 视图展示版本间的代码变化
7. **Prompt 模板库** — 预设常用项目模板（Landing Page、Dashboard、Form 等）

### P2 — 产品化（1-2 周）

8. **移动端响应式** — 适配平板和手机端布局
9. **部署集成** — 一键发布到 Atoms Cloud 或静态托管
10. **协作功能** — 分享项目链接、评论
11. **使用量统计** — Token 消耗、生成次数统计面板

### P3 — 质量保障

12. **测试覆盖** — 核心 Hooks 单元测试、关键流程 E2E 测试
13. **性能优化** — 大文件编辑性能、虚拟滚动
14. **无障碍** — 键盘导航、屏幕阅读器支持

---

## 五、AI 服务配置

### 环境变量

| 变量名 | 说明 | 获取方式 |
|--------|------|----------|
| `SILICONFLOW_API_KEY` | SiliconFlow 平台 API Key | [SiliconFlow 控制台](https://cloud.siliconflow.cn/account/ak) |

### 调用流程

```
用户输入 → 前端 (useConversation.ts)
         → fetch POST /api/v1/deepseek/chat (Bearer Token)
         → 后端 (routers/deepseek.py) 验证用户身份
         → 后端 (services/deepseek_service.py) 代理请求到 SiliconFlow API
         → SSE 流式返回 → 前端实时渲染
```

### 模型配置

- **当前模型**: `deepseek-ai/DeepSeek-V3`
- **API 地址**: `https://api.siliconflow.cn/v1/chat/completions`
- **协议**: OpenAI 兼容格式，支持 SSE 流式输出
- **修改模型**: 编辑 `frontend/src/lib/config.ts` 中的 `aiModel` 字段，可切换为 SiliconFlow 上其他可用模型（如 `Qwen/Qwen2.5-72B-Instruct`）

---

## 六、开发过程中的主要挑战

整个开发过程中，最大的挑战集中在 **Atoms Cloud SDK 集成** 和 **认证链路调通**：

1. **Nginx 路径映射冲突** — 平台 nginx 配置拦截了 `/api/v1` 请求并剥离前缀，导致后端收到错误路径（405 错误），通过移除冲突的 path mapping 解决
2. **认证 Token 传递** — SDK 的 axios 拦截器自动注入 JWT，但手动 fetch 调用绕过了这一机制；最终方案：前端从 localStorage 读取 SDK 存储的 token，手动添加 Bearer 头
3. **AI 平台切换** — 从 Atoms Cloud 内置 AI → DeepSeek API → SiliconFlow，逐步优化成本和可控性
4. **CodeMirror 渲染时机** — CSS visibility 策略导致编辑器初始化时计算错误的视口尺寸，最终采用 display 切换 + 延迟初始化方案

---

## 七、技术栈总览

```
Frontend: React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui
Editor:   CodeMirror 6 (One Dark theme)
Backend:  Atoms Cloud (@metagptx/web-sdk) + FastAPI (自定义路由)
AI:       deepseek-ai/DeepSeek-V3 via SiliconFlow API (SSE streaming)
Auth:     Atoms Cloud OAuth + JWT (localStorage)
Preview:  iframe sandbox + Blob URL
Layout:   react-resizable-panels
```

### 后端关键文件

| 文件 | 职责 |
|------|------|
| `backend/routers/deepseek.py` | AI 聊天 API 路由，验证用户身份，代理请求 |
| `backend/services/deepseek_service.py` | SiliconFlow API 调用逻辑，SSE 流解析 |
| `backend/dependencies/auth.py` | HTTPBearer 认证依赖注入 |
| `frontend/src/hooks/useConversation.ts` | 前端 AI 对话状态管理，流式接收 |
| `frontend/src/lib/config.ts` | AI 模型配置 |