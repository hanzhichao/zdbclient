# ZDB Client

A lightweight, cross-platform database client built with Tauri + Next.js. Supports MySQL, PostgreSQL, SQLite, Redis, and more.

![](snapshot.png)
---

## Features

- **Multi-database support** — MySQL, PostgreSQL, SQLite, Redis (MongoDB coming soon)
- **Connection manager** — Save and manage multiple connections with credentials stored locally
- **Database browser** — Navigate connections → databases → tables in a resizable sidebar tree
- **Table viewer** — Paginated data grid with row counts and execution time
- **Query editor** — Run raw SQL with ⌘↵ shortcut, see results inline
- **Redis browser** — Browse keys, inspect values (string, hash, list, set, zset)
- **Light mode** — Clean, professional UI built with shadcn components

---

## Tech Stack

| Layer | Technology |
|---|---|
| Shell | [Tauri 2](https://tauri.app) |
| Frontend | [Next.js 15](https://nextjs.org) + React 19 |
| Styling | [Tailwind CSS 4](https://tailwindcss.com) + shadcn/ui |
| Icons | [Lucide React](https://lucide.dev) |
| State | [Zustand](https://zustand-demo.pmnd.rs) |
| SQL | [sqlx](https://github.com/launchbadge/sqlx) (MySQL / PostgreSQL / SQLite) |
| Redis | [redis-rs](https://github.com/redis-rs/redis-rs) |

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) 20+
- [pnpm](https://pnpm.io) 9+
- [Rust](https://rustup.rs) (latest stable)
- Platform build tools:
  - **macOS**: Xcode Command Line Tools
  - **Linux**: `libwebkit2gtk-4.1-dev`, `build-essential`, `curl`, `wget`, `libssl-dev`
  - **Windows**: Microsoft C++ Build Tools, WebView2

### Development

```bash
# Install dependencies
pnpm install

# Start Tauri dev mode (compiles Rust + starts Next.js)
pnpm tauri dev
```

> First run will compile all Rust dependencies which may take 3–5 minutes.

### Build

```bash
pnpm tauri build
```

Output artifacts are in `src-tauri/target/release/bundle/`.

---

## Usage

### Add a Connection

1. Click **+** in the toolbar or **New Connection** on the welcome screen
2. Fill in connection details (host, port, username, password)
3. Click **Test Connection** to verify, then **Add Connection** to save

### Browse Tables

1. Click a connection in the sidebar to connect
2. Expand a database to see its tables and views
3. Click a table to open the data viewer

### Run a Query

1. Right-click a connection → **New Query**, or click the **📄** toolbar button
2. Type SQL in the editor
3. Press **⌘↵** (Mac) / **Ctrl↵** (Windows/Linux) to execute

---

## Project Structure

```
zdbclient/
├── src/                    # Next.js frontend
│   ├── app/                # App router pages
│   ├── components/
│   │   ├── ui/             # shadcn UI primitives
│   │   ├── sidebar/        # Connection tree
│   │   ├── toolbar/        # Top toolbar
│   │   ├── content/        # Table list, viewer, query editor
│   │   └── dialogs/        # Connection dialog
│   ├── stores/             # Zustand state (connections, session)
│   └── lib/                # Types, utils, Tauri command wrappers
├── src-tauri/              # Rust backend
│   ├── src/lib.rs          # Tauri commands (connect, query, etc.)
│   └── Cargo.toml
└── public/                 # Static assets (logo)
```

---

## License

MIT

---

# ZDB Client（中文说明）

一款轻量级跨平台数据库客户端，基于 Tauri + Next.js 构建，支持 MySQL、PostgreSQL、SQLite、Redis 等主流数据库。

---

## 功能特性

- **多数据库支持** — MySQL、PostgreSQL、SQLite、Redis（MongoDB 即将支持）
- **连接管理** — 保存多个数据库连接，凭证本地存储
- **数据库浏览器** — 可拖拽调整宽度的侧边栏，连接→数据库→数据表分层展开
- **数据表查看器** — 分页展示数据，显示行数与执行耗时
- **查询编辑器** — 支持原生 SQL，⌘↵ 快捷键执行，结果内联展示
- **Redis 浏览器** — 浏览键列表，查看字符串、哈希、列表、集合等值类型
- **浅色主题** — 基于 shadcn 组件打造的简洁专业界面

---

## 技术栈

| 层次 | 技术 |
|---|---|
| 桌面外壳 | Tauri 2 |
| 前端框架 | Next.js 15 + React 19 |
| 样式 | Tailwind CSS 4 + shadcn/ui |
| 图标 | Lucide React |
| 状态管理 | Zustand |
| SQL 驱动 | sqlx（MySQL / PostgreSQL / SQLite） |
| Redis 驱动 | redis-rs |

---

## 快速开始

### 环境要求

- Node.js 20+
- pnpm 9+
- Rust（最新稳定版）
- 平台构建工具：
  - **macOS**：Xcode Command Line Tools
  - **Linux**：`libwebkit2gtk-4.1-dev`、`build-essential` 等
  - **Windows**：Microsoft C++ Build Tools、WebView2

### 开发模式

```bash
# 安装依赖
pnpm install

# 启动 Tauri 开发模式（自动编译 Rust + 启动 Next.js）
pnpm tauri dev
```

> 首次运行需编译 Rust 依赖，约需 3–5 分钟。

### 构建发布包

```bash
pnpm tauri build
```

产物位于 `src-tauri/target/release/bundle/`。

---

## 使用说明

### 添加连接

1. 点击工具栏 **+** 按钮或欢迎页面的 **New Connection**
2. 填写连接信息（主机、端口、用户名、密码）
3. 点击 **Test Connection** 验证连通性，再点 **Add Connection** 保存

### 浏览数据表

1. 点击侧边栏中的连接项即可建立连接
2. 展开数据库节点查看数据表和视图
3. 点击数据表名打开数据查看器

### 执行查询

1. 右键连接 → **New Query**，或点击工具栏 📄 按钮
2. 在编辑器中输入 SQL
3. 按 **⌘↵**（Mac）/ **Ctrl↵**（Windows/Linux）执行

---

## 许可证

MIT
