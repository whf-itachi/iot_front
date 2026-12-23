# IoT Frontend — 叶片加工监控平台前端

基于 **Vue 3 + Vite** 的 IoT 叶片加工监控系统前端，面向风电叶片加工产线，提供设备管理、加工日志、平面度数据、统计图表、报表中心、告警查询与系统管理（用户 / 租户 / 操作日志）等页面。数据全部来自本地 FastAPI 后端，不直接访问 JetLinks。

## 技术栈

| 技术 | 版本 | 用途 |
| --- | --- | --- |
| Vue | ^3.5.13 | 前端框架 |
| Vite | ^6.2.0 | 构建工具与开发服务器 |
| Pinia | ^2.3.0 | 状态管理（登录态 / 角色） |
| Vue Router | ^4.5.0 | 路由与登录/管理员守卫 |
| ECharts | ^6.1.0 | 统计与报表图表（按需动态加载） |
| Axios | ^1.7.9 | HTTP 请求与 401 自动刷新 Token |
| jsPDF + html2canvas | ^4.2.1 / ^1.4.1 | 页面打印与 PDF 导出（按需动态加载） |

> 历史遗留的 `ExcelJS` 依赖与未挂载路由的 `Profile.vue` 已移除；Excel 仍由后端生成并流式下载。

## 项目结构

```
iot_front/
├── src/
│   ├── main.js                     # 应用入口（Pinia + Router + 全局样式）
│   ├── App.vue                     # 根组件（router-view + 全局 AppToast）
│   ├── config.js                   # 环境变量统一出口（API/超时/默认分页/基础路径）
│   ├── api/
│   │   └── index.js                # Axios 实例、超时配置、Token 请求头、401 自动刷新与并发排队、会话同步回调
│   ├── router/
│   │   └── index.js                # 路由配置、基于 import.meta.env.BASE_URL 的 history、登录/管理员守卫
│   ├── stores/
│   │   └── auth.js                 # 认证状态（token / user / role / ready Promise、登录、登出、会话更新）
│   ├── composables/
│   │   ├── useEChart.js            # ECharts 初始化 / 主题注入 / ResizeObserver / 卸载释放
│   │   └── useDeviceBlades.js      # 设备列表 → 叶片列表 → 分页/错误/重试的共用逻辑
│   ├── utils/
│   │   ├── password.js             # 密码强度校验（与后端规则一致）
│   │   ├── format.js               # 统一时间戳（秒/毫秒）与数值格式化
│   │   ├── error.js                # getErrorMessage 统一错误文案提取
│   │   ├── download.js             # blob 下载、JSON 错误识别、批量下载文件名
│   │   ├── toast.js                # 全局 toast（替代原生 alert）
│   │   ├── chartTheme.js           # 从 CSS 变量读取 ECharts 主题（含离屏 PDF 浅色主题）
│   │   └── reportExport.js         # 打印窗口与分节截图 PDF 导出公共能力
│   ├── components/
│   │   ├── Pagination.vue          # 通用分页（首页/末页、范围显示、每页条数）
│   │   ├── BladeExplorer.vue       # 加工日志/平面度共用的设备栏→叶片列表→详情布局
│   │   ├── BatchDownloadDialog.vue # 批量 ZIP 下载弹窗
│   │   └── AppToast.vue            # 全局轻提示
│   ├── assets/
│   │   └── style.css               # 全局主题变量 + 公共基础样式（页面骨架/筛选栏/表格/弹窗/状态/报表文档）
│   └── views/
│       ├── Login.vue               # 登录页
│       ├── Layout.vue              # 侧边栏布局 + 个人信息弹窗 + 退出
│       ├── Dashboard.vue           # 首页：设备/合格率/加工量/时长 KPI、趋势图、近 2 天告警
│       ├── DeviceList.vue          # 设备列表（服务端分页）
│       ├── DeviceDetail.vue        # 设备加工详情与统计
│       ├── Statistics.vue          # 统计信息：加工前后对比、铣磨深度与总时长图
│       ├── Reports.vue             # 报表中心：加工/OEE/型号/告警报表、Excel/PDF/打印导出
│       ├── BladeProcessLog.vue     # 叶片加工日志：筛选、分页、详情、单条/批量下载、打印/PDF
│       ├── FlatnessData.vue        # 平面度测量数据：筛选、详情与孔位曲线、导出
│       ├── Alarms.vue              # 告警信息：日期/设备/关键词/叶片筛选与分页
│       ├── UserManagement.vue      # 用户管理：CRUD、重置密码、组织树、设备绑定、租户分配
│       ├── TenantManagement.vue    # 租户管理：CRUD、设备统计、分配设备、触发同步
│       └── OperationLogs.vue       # 操作日志：按账号/类型/时间分页查询
├── public/                         # 静态资源（favicon、登录背景图、Logo、宣传视频）
├── index.html                      # HTML 入口（favicon 使用 %BASE_URL%）
├── vite.config.js                  # Vite 配置（读取 VITE_BASE、开发代理、分包）
├── package.json
├── .env.development                # 开发环境变量（根路径部署）
├── .env.production                 # 生产环境变量（/iot/ 子路径部署）
└── .gitignore
```

## 快速开始

### 环境要求

- Node.js 18+

### 1. 安装依赖

```bash
npm install
```

### 2. 环境变量

| 变量 | 开发 (`.env.development`) | 生产 (`.env.production`) | 说明 |
| --- | --- | --- | --- |
| `VITE_BASE` | `/` | `/iot/` | 应用基础路径，决定静态资源与路由前缀 |
| `VITE_API_BASE_URL` | `/api` | `/iot/api` | Axios `baseURL` |
| `VITE_API_TIMEOUT` | `30000` | `30000` | 请求超时（ms），Refresh 请求上限 10000ms |
| `VITE_DEFAULT_PAGE_SIZE` | `20` | `20` | 列表默认每页条数 |
| `VITE_ENABLE_DEV_LOGIN` | `false` | `false` | 预留开关，当前未启用免登录 |

以上配置统一经 `src/config.js` 读取并导出；`VITE_BASE` 同时驱动 `vite.config.js` 的 `base` 与路由 `createWebHistory(import.meta.env.BASE_URL)`。

### 3. 开发启动

```bash
npm run dev
```

访问 http://localhost:3000 。开发服务器将 `/api` 代理到 `http://localhost:8080`，并在转发时去掉 `/api` 前缀（后端路由本身无 `/api` 前缀）。

### 4. 构建生产版本

```bash
npm run build
```

默认读取 `.env.production`，以 `base: '/iot/'` 构建到 `dist/`。构建产物中 JS/CSS/图片等资源引用、路由前缀均为 `/iot/...`，可直接配合 `h.conf` 的 `/iot/` 子路径部署。`npm run preview` 可在本地预览构建结果（请访问 `http://localhost:4173/iot/`）。

## 页面路由

路由使用 `createWebHistory(import.meta.env.BASE_URL)`：开发环境为根路径，生产环境自动带 `/iot/` 前缀。`/` 重定向到 `/dashboard`；未登录访问业务页会跳转登录页，非管理员访问 `meta.requireAdmin` 页面会跳转 `/dashboard`。

| 路径（相对 base） | 页面组件 | 说明 |
| --- | --- | --- |
| `/login` | Login.vue | 登录页（免登录访问） |
| `/dashboard` | Dashboard.vue | 首页 |
| `/devices` | DeviceList.vue | 设备列表 |
| `/devices/:id` | DeviceDetail.vue | 设备加工详情 |
| `/statistics` | Statistics.vue | 统计信息 |
| `/reports` | Reports.vue | 报表中心 |
| `/process-logs` | BladeProcessLog.vue | 叶片加工日志 |
| `/flatness` | FlatnessData.vue | 平面度测量数据 |
| `/alarms` | Alarms.vue | 告警信息 |
| `/admin/users` | UserManagement.vue | 用户管理（管理员可见） |
| `/admin/tenants` | TenantManagement.vue | 租户管理（仅超管菜单可见） |
| `/admin/logs` | OperationLogs.vue | 操作日志（仅超管菜单可见） |

## 登录与会话

- 登录成功后后端返回 `token`（Access Token）、`refreshToken` 与 `userInfo`，保存在 `localStorage`，后续请求通过 `X-Access-Token` 携带。
- 登录有效期 **24 小时**：Access Token 过期时，Axios 响应拦截器自动用 `refreshToken` 调用 `/sys/token/refresh` 换新（并发 401 会排队等待同一次刷新）；刷新成功后会同步更新 Pinia 中的 `token` / `user` / `role`，刷新失败则清理本地登录态并跳转登录页。超过 24 小时后 Refresh Token 失效，需要重新输入密码登录。
- 角色优先取登录 / 刷新响应中的 `userInfo.role`，仅在本地缓存缺失时用 JWT payload 或 `role` 缓存兜底；路由守卫会 `await auth.ready`，避免管理员本地缓存缺失时被误判为无权限。页面不再轮询 `roleLoaded`，也不再调用管理端扩展接口回填角色。
- 个人资料修改弹窗（位于 `Layout.vue`）支持改账号名与改密码，密码强度规则：长度 ≥ 5，且包含大写字母/小写字母/数字/特殊字符中至少 3 种。

## Nginx 部署示例（`/iot/` 子路径）

生产构建默认 `base: '/iot/'`、接口前缀 `/iot/api`，与仓库根目录 `h.conf` 中的配置对应：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 访问 /iot 时补全斜杠，保证相对资源与路由正确
    location = /iot {
        return 301 /iot/;
    }

    # 前端静态资源（dist 构建产物）
    location ^~ /iot/ {
        alias /usr/local/haitch/code/iot/iot_front/dist/;
        index index.html;
        try_files $uri $uri/ /iot/index.html;
    }

    # 后端接口：/iot/api/xxx -> http://127.0.0.1:8080/xxx（末尾斜杠去掉 /iot/api 前缀）
    location ^~ /iot/api/ {
        proxy_redirect off;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_pass http://127.0.0.1:8080/;
        client_max_body_size 50M;
    }
}
```

> 静态资源路径说明：`favicon.svg`、`login.jpg`、`haitch.png`、`haitch_advertise.mp4` 均放在 `public/`，代码中统一通过 `BASE_URL`（或 `%BASE_URL%`）拼接，因此部署到 `/iot/` 后会请求 `/iot/...`，不会出现根路径 404。若需改回根路径部署，将 `.env.production` 的 `VITE_BASE` 改为 `/`、`VITE_API_BASE_URL` 改为 `/api` 并重新构建即可。
