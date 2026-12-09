# AGENTS.md

CET（四六级）备考系统的项目约定。以下规则为硬约束，任何改动都必须遵守。

## 技术栈（不可更改）

- **原生 HTML + CSS + JavaScript（ES Modules）**，浏览器直接运行。
- **禁止任何框架和库**：Vue、React、Angular、Svelte、jQuery、Tailwind、Bootstrap、Axios、Chart.js、dayjs 等一律不用。
- **禁止任何构建工具与预处理器**：Vite、Webpack、Rollup、Babel、TypeScript、Sass/Less、PostCSS 等一律不用。
- **禁止 npm 依赖和 `package.json`**。所有能力用浏览器原生 API 实现。
- ES Module 写法：用 `import` / `export`，`<script type="module">` 加载，不使用 IIFE 拼接或全局命名空间。

## 路由

- 仅使用 **hash 路由**（`#/vocab` 形式），不引入 History API 路由，不需要服务端配合。
- 路由表集中在 [js/router.js](js/router.js)，新增页面时在此登记，并同步 `index.html` 导航链接。

## 数据

- 所有持久化数据用 **localStorage**，不得请求后端接口、不得引入 IndexedDB 之外的外部存储依赖。
- **铁律：所有模块严禁直接使用 `localStorage`**，必须且只能通过 [js/store.js](js/store.js) 暴露的方法（`getState`、`setState`、`update`、`subscribe`）读写数据。
- 读写 localStorage 的封装放在 `js/` 下的独立模块中，key 统一加 `cet:` 前缀（如 `cet:vocab:progress`）。
- `data/` 目录只存放静态初始数据（如内置词库、题库），以 `.json` 或 `.js` 模块形式被动态 `import`。

## 目录结构

```
/
├── AGENTS.md
├── index.html          # 唯一入口页面
├── css/
│   └── style.css       # 全局样式
├── js/
│   ├── app.js          # 应用入口，初始化路由
│   ├── router.js       # hash 路由
│   ├── store.js        # 全局状态（localStorage）唯一出入口
│   ├── utils/          # 公共组件，禁止重写
│   │   ├── timer.js    # 标准倒计时类
│   │   └── ui.js       # 标准答题卡 DOM
│   └── modules/        # 各功能模块（懒加载）
│       ├── home.js
│       ├── vocab.js
│       ├── reading.js
│       ├── listening.js
│       ├── writing.js
│       ├── wrongbook.js
│       └── stats.js
├── data/               # 静态数据
│   ├── mock_vocab.json
│   ├── mock_reading.json
│   ├── mock_listening.json
│   └── mock_writing.json
└── audio/              # 占位音频（静音文件，替换成真题音频即可）
    └── mock-listening-001.wav
```

## 公共组件

- 倒计时统一用 `js/utils/timer.js` 的 `CountdownTimer`，答题卡统一用 `js/utils/ui.js` 的 `createAnswerCard` / `readAnswerCard`。
- 需要这些能力时直接 `import`，**严禁在各模块里重写**。
- 这两个组件的样式统一由 `css/style.css` 维护（`.answer-card` / `.answer-option*` 等类名），模块里不要再写一遍。

## 模块约定

每个模块文件统一导出：

- `meta`：`{ title, path }`，用于浏览器标题与路由校验。
- `render(container)`：把模块内容渲染进传入的容器元素。
- `destroy()`：可选，离开页面时清理定时器等资源。

并行开发补充约定：

- `render(container)` 只操作传入的 `container`，**禁止用 `document.querySelector` 获取模块外部元素**。
- 模块私有样式写进模块自身注入的 `<style>` 标签，类名必须以模块名为前缀（如 `.reading-*`），**严禁改 `css/style.css`**。
- 数据只写自己模块的顶层 key，跨模块数据只读（如阅读模块追加错题统一走 `update('wrongQuestions', ...)`）。
- mock 数据用 `fetch('./data/mock_xxx.json')`，路径相对入口页，不要写成 `../data`。

模块间通过 `import` 复用公共代码，禁止在 `window` 上挂自定义全局变量。

## 运行

ES Modules 不能通过 `file://` 打开，需起一个静态服务器：

```bash
python -m http.server 5173
# 然后访问 http://localhost:5173/
```
