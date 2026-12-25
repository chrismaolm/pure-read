# Arcane · pure-read
<img width="2539" height="896" alt="cacc3721-ccda-4535-9217-cc5f38c5298b" src="https://github.com/user-attachments/assets/1b65ae1c-8f46-4ca0-adac-c48828521a08" />

> 粘贴即净读，落笔即成文。

一个前后端分离、接入大模型的**文本净读与写作辅助应用**：把从公众号、网页、聊天记录里复制来的杂乱文本，一键去掉链接与多余符号、智能分段、优化断句与表达，再放进安静的沉浸式编辑器里继续修改与批注。

界面以深色禅意风格呈现：左侧为 `Arcane` 草稿栏（支持搜索与历史管理），主区顶部为手写体标题「向死而生」，中央是净读粘贴框，进入编辑后右侧为 `Marginalia` 批注栏。

## 核心功能

| 功能 | 说明 | 实现 |
|---|---|---|
| 一键净读排版 | 粘贴原文后移除超链接（保留链接文字）、清理多余/杂乱符号、按语义智能分段（空行分隔），只输出干净正文 | `POST /api/generate-draft` |
| 选中改写 | 选中一段文字并给出指令，结合全文上下文重写，输出可直接替换的片段 | `POST /api/rewrite` |
| 主动润色建议 | 静默审校全文（≥ 50 字触发），返回 1–2 条精准的「原文引用 + 修改理由 + 替换文本」结构化建议 | `POST /api/suggestions` |
| 边读边批注 | 选中文本添加高亮标记，批注集中在右侧 Marginalia 栏，支持编辑与删除 | Tiptap 自定义 `AnnotationMark` |
| 本地草稿管理 | 标题、正文、批注实时保存到浏览器 `localStorage`，侧栏支持标题/正文/批注搜索与删除 | `lumea_history` |
| 附件输入 | 净读接口支持随文本提交 base64 内联文件（图片等） | `inlineData` parts |
| 沉浸阅读体验 | 暗色渐变背景、衬线正文（Noto Serif SC / Source Serif 4）、手写标题、轻量动效 | Tailwind CSS v4 + motion |

## 技术栈

**前端**
- React 19 + TypeScript 5.8 + Vite 6
- Tailwind CSS 4（自定义深色主题变量）
- Tiptap 3（StarterKit、Placeholder、BubbleMenu + 自定义 Annotation 标记）
- motion 12、lucide-react

**后端**
- Express 4 + Node.js（开发用 `tsx` 运行 TypeScript）
- `@google/genai` 3.9 调用 Gemini 大模型，密钥仅保存在服务端，不暴露到浏览器
- `dotenv` 读取环境变量；请求体上限 10mb

**存储与模型**
- 无服务端数据库、无账号体系，草稿存于浏览器本地
- 当前服务端模型常量 `MODEL_NAME = "gemini-4-hydrogen"`（AI Studio 环境模型标识）；依赖中已预置 `openai` SDK，但当前实际链路使用 Gemini

### 接口一览

| 路径 | 入参 | 返回 |
|---|---|---|
| `POST /api/generate-draft` | `prompt`、`files?`（`{ data, mimeType }[]`） | `{ text }` 净读后的正文 |
| `POST /api/rewrite` | `selectedText`、`instruction`、`fullContext?` | `{ text }` 替换片段 |
| `POST /api/suggestions` | `documentText` | `{ suggestions: [{ quote, suggestion, rewrite }] }` |

## 快速开始

需要 Node.js 20+ 与一个 Gemini API Key。

```bash
git clone https://github.com/chrismaolm/pure-read.git
cd pure-read
npm install
cp .env.example .env
# 编辑 .env，填入 GEMINI_API_KEY="你的密钥"
npm run dev
```

打开 <http://localhost:3000>。开发模式下 Express 以中间件方式挂载 Vite（支持 HMR），前后端共用同一端口。

| 环境变量 | 必填 | 说明 |
|---|---|---|
| `GEMINI_API_KEY` | 是 | Gemini API 密钥，服务端调用模型时使用；未配置会直接报错 |
| `APP_URL` | 否 | 应用托管地址，用于自引用链接与回调（AI Studio 自动注入，本地可留空） |

> 服务端口在 `server.ts` 中固定为 `3000`，监听 `0.0.0.0`，如需修改请更改 `PORT` 常量。

## 生产部署

```bash
npm run build
NODE_ENV=production npm start
```

Windows CMD 可用 `set NODE_ENV=production && npm start`；Git Bash / PowerShell 使用上方命令或单独设置环境变量。生产模式下由 Express 托管 `dist/` 静态资源，并对非 `/api` 路由回退 `index.html`（SPA）。

部署到 Google AI Studio 时，可直接利用仓库中的 `metadata.json`（声明 `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`）与 `.env.example`：密钥通过 Secrets 面板注入，托管地址自动写入 `APP_URL`。

若使用 Nginx 反向代理，将站点根路径代理到 `http://127.0.0.1:3000` 即可，**不要把 `GEMINI_API_KEY` 放进前端环境变量**。

## 费用与授权

- **应用本身**：仓库内没有支付、订阅、计费或账号逻辑，当前为自用/学习版本，运行本程序不产生软件授权费；仓库也尚未附带 `LICENSE` 文件，如需开源分发请先补充许可证。
- **模型调用费用**：需自备 Gemini API Key，按所选模型实际消耗的输入/输出 token 计费（免费额度与单价以 Google AI 官方定价为准），本应用不改变上游计费方式。
- **服务器费用**：可部署在任意 Node.js 环境；本地运行只需承担模型 API 费用。

## 注意事项

- 模型名 `gemini-4-hydrogen` 来自 AI Studio 环境；若部署在自有服务器后该模型不可用，请修改 `server.ts` 中的 `MODEL_NAME` 为可用的 Gemini 模型。
- 草稿仅保存在**当前浏览器**的 `localStorage`，清理浏览器数据会导致丢失，暂无云端同步。
- `/api/suggestions` 对少于 50 字的正文直接返回空数组；`/api/generate-draft` 请求体上限 10mb。
- `npm run clean` 使用 `rm -rf dist`，Windows 原生 CMD 下请改用 Git Bash / WSL，或手动删除 `dist` 目录。
- `Arcane`（界面）、`Lumea Scribe`（`metadata.json` / `index.html`）、`react-example`（`package.json`）为不同位置的名称，其中后两者源自初始模板，不影响功能。

## 目录结构

```text
.
├── server.ts                       # Express 服务端与 Gemini API 代理
├── index.html                      # HTML 入口
├── metadata.json                   # AI Studio 应用元数据
├── .env.example                    # 环境变量示例
├── vite.config.ts / tsconfig.json
└── src/
    ├── App.tsx                     # 草稿历史、侧栏与全局状态
    ├── main.tsx / index.css        # 入口与深色主题样式
    ├── components/
    │   ├── InitialPrompt.tsx       # 粘贴净读入口
    │   └── EditorComponent.tsx     # Tiptap 编辑器与 Marginalia 批注
    └── lib/
        ├── gemini.ts               # 前端 API 封装
        ├── editor-extensions.ts
        └── utils.ts
```
