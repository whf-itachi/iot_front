# IoT Frontend — 叶片加工监控平台前端

基于 **Vue 3 + Vite** 的 IoT 叶片加工监控系统前端，面向风电叶片加工产线，提供设备管理、加工日志、平面度数据、统计图表、报表中心、告警查询与系统管理（用户 / 租户 / 操作日志）等页面。数据全部来自本地 FastAPI 后端，不直接访问 JetLinks。

## 技术栈

| 技术 | 版本 | 用途 |
| --- | --- | --- |
| Vue | ^3.5.13 | 前端框架 |
| Vite | ^6.2.0 | 构建工具与开发服务器 |
| Pinia | ^2.3.0 | 状态管理（登录态 / 角色） |
| Vue Router | ^4.5.0 | 路由与登录/管理员守卫 |
| ECharts | ^6.1.0 | 统计与报表图表 |
| Axios | ^1.7.9 | HTTP 请求与 401 自动刷新 Token |
| jsPDF + html2canvas | ^4.2.1 / ^1.4.1 | 页面打印与 PDF 导出 |
| ExcelJS | ^4.4.0 | 仅在 `vite.config.js` 分包配置中列出；实际 Excel 由后端生成并流式下载 |

## 项目结构

```
iot_front/
├── src/
│   ├── main.js                 # 应用入口（Pinia + Router）
│   ├── App.vue                 # 根组件
│   ├── api/
│   │   └── index.js            # Axios 实例、Token 请求头、401 自动刷新与并发排队
│   ├── router/
│   │   └── index.js            # 路由配置与登录/管理员守卫
│   ├── stores/
│   │   └── auth.js             # 认证状态（token / user / role、登录、登出、会话更新）
│   ├── utils/
│   │   └── password.js         # 密码强度校验（与后端规则一致）
│   ├── components/
│   │   └── Pagination.vue      # 通用分页组件
│   ├── assets/
│   │   └── style.css           # 全局样式
│   └── views/
│       ├── Login.vue           # 登录页
│       ├── Layout.vue          # 侧边栏布局 + 个人信息弹窗（改账号名/改密码）+ 退出
│       ├── Dashboard.vue       # 首页：设备/合格率/加工量/时长 KPI、趋势图、近 2 天告警
│       ├── DeviceList.vue      # 设备列表
│       ├── DeviceDetail.vue    # 设备加工详情与统计
│       ├── Statistics.vue      # 统计信息：加工前后对比、铣磨深度与总时长图
│       ├── Reports.vue         # 报表中心：加工/OEE/型号/告警报表、Excel/PDF/打印导出
│       ├── BladeProcessLog.vue # 叶片加工日志：筛选、分页、详情、单条/批量下载、打印/PDF
│       ├── FlatnessData.vue    # 平面度测量数据：筛选、详情与孔位曲线、导出
│       ├── Alarms.vue          # 告警信息：日期/设备/关键词/叶片筛选与分页
│       ├── UserManagement.vue  # 用户管理：CRUD、重置密码、组织树、设备绑定、租户分配
│       ├── TenantManagement.vue# 租户管理：CRUD、设备统计、分配设备、触发同步
│       ├── OperationLogs.vue   # 操作日志：按账号/类型/时间分页查询
│       └── Profile.vue         # 个人资料页组件（当前路由未挂载，个人信息弹窗位于 Layout.vue）
├── public/                     # 静态资源（favicon、登录背景图、Logo、宣传视频）
├── index.html                  # HTML 入口
├── vite.config.js              # Vite 配置（base: '/'、/api 开发代理、分包）
├── package.json                # 依赖与脚本
├── .env.development            # 开发环境变量
├── .env.production             # 生产环境变量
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

`.env.development` 与 `.env.production` 当前内容一致：

```env
VITE_API_BASE_URL=/api
VITE_API_TIMEOUT=30000
VITE_DEFAULT_PAGE_SIZE=20
VITE_ENABLE_DEV_LOGIN=false
```

说明：当前代码中实际读取的是 `VITE_API_BASE_URL`（Axios `baseURL`，同时支持 `import.meta.env.BASE_URL` 用于登录跳转）；`VITE_API_TIMEOUT`、`VITE_DEFAULT_PAGE_SIZE`、`VITE_ENABLE_DEV_LOGIN` 为预留配置，尚未在源码中使用（请求超时目前固定为 30000ms）。

### 3. 开发启动

```bash
npm run dev
```

访问 http://localhost:3000 。开发服务器在 `vite.config.js` 中把 `/api` 代理到 `http://localhost:8080`，并在转发时去掉 `/api` 前缀（后端路由本身无 `/api` 前缀）。

### 4. 构建生产版本

```bash
npm run build
```

构建产物在 `dist/` 目录。`npm run preview` 可在本地预览构建结果。

## 页面路由

路由使用 `createWebHistory('/')`，`/` 重定向到 `/dashboard`；未登录访问任意业务页会跳转 `/login`，非管理员访问 `meta.requireAdmin` 页面会跳转 `/dashboard`。

| 路径 | 页面组件 | 说明 |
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
| `/admin/users` | UserManagement.vue | 用户管理（路由要求管理员；管理员/超管菜单可见） |
| `/admin/tenants` | TenantManagement.vue | 租户管理（路由要求管理员，菜单仅超管可见） |
| `/admin/logs` | OperationLogs.vue | 操作日志（路由要求管理员，菜单仅超管可见） |

## 登录与会话

- 登录成功后后端返回 `token`（Access Token）、`refreshToken` 与 `userInfo`，保存在 `localStorage`，后续请求通过 `X-Access-Token` 携带。
- 登录有效期 **24 小时**：Access Token 过期时，Axios 响应拦截器自动用 `refreshToken` 调用 `/sys/token/refresh` 换新（并发 401 会排队等待同一次刷新）；刷新失败则清理本地登录态并跳转 `/login`。超过 24 小时后 Refresh Token 失效，需要重新输入密码登录。
- 系统不再强制密码过期修改，登录页仅保留常规账号密码登录；个人资料修改弹窗支持改账号名与改密码（新密码强度规则：长度 ≥ 5，且包含大写字母/小写字母/数字/特殊字符中至少 3 种）。
- 角色与菜单：`pinia` 的 `stores/auth.js` 维护 `role`，管理员可见用户管理，超管额外可见租户管理与操作日志；刷新页面时会调用用户扩展接口回填最新角色。

## Nginx 部署示例

前端默认部署在站点根路径（`vite.config.js` 中 `base: '/'`），接口前缀为 `/api`，后端反代时需去掉 `/api` 前缀（`proxy_pass` 末尾带 `/`）：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    root /path/to/iot_front/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

> 若需要像线上 `h.conf` 那样部署在 `/iot/` 子路径下，需同时修改：`vite.config.js` 的 `base` 为 `/iot/`、`router/index.js` 的 `createWebHistory('/iot/')`、`.env.production` 的 `VITE_API_BASE_URL=/iot/api`，并保证 Nginx 的 `/iot/api/` 反代末尾带 `/` 去掉前缀；同时代码中 `/login.jpg`、`/haitch.png`、`/haitch_advertise.mp4`、`/favicon.svg` 为根路径绝对引用，也需同步调整。当前仓库默认配置与上述三项仍为根路径 `/` 与 `/api`。
