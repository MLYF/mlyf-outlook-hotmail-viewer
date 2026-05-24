# Cloudflare Hotmail Viewer

一个可部署到 Cloudflare Pages 的 Outlook/Hotmail 邮件查看器。前端负责输入和展示，同域 Pages Function `/api/messages` 负责刷新 Microsoft access token 并读取邮箱。

## 功能

- 支持 `INBOX` 和 `Junk` 邮箱读取
- 支持 Microsoft Graph，失败后自动尝试 Outlook REST
- 自动提取邮件中的 6 位验证码
- 支持 HTML 邮件展开预览
- 不在浏览器或 Worker 里持久化 refresh token

## 输入格式

支持两种账号卡密格式：

```text
邮箱|密码|refreshToken|clientId
```

```text
邮箱----密码----clientId----refreshToken
```

密码字段只用于兼容卡密格式，API 请求 Microsoft 时不使用密码。

## 本地运行

```bash
npm install
npm run dev
```

Wrangler 会启动 Cloudflare Pages 本地开发服务，打开终端显示的本地地址即可。

## 测试

```bash
npm test -- --run
```

测试覆盖：

- 账号卡密解析
- 请求验证
- 邮件规范化
- 验证码提取
- Microsoft token fallback
- Pages Function 响应
- 前端列表渲染 helper

## 部署到 Cloudflare Pages

命令行部署：

```bash
npm run deploy
```

Cloudflare 控制台部署时：

- Framework preset: `None`
- Build command: 留空
- Build output directory: `public`
- Functions directory: `functions`

## API

`POST /api/messages`

请求：

```json
{
  "email": "name@hotmail.com",
  "password": "optional",
  "clientId": "client-id",
  "refreshToken": "refresh-token",
  "count": 20,
  "mailboxes": ["INBOX", "Junk"]
}
```

响应：

```json
{
  "success": true,
  "messages": [],
  "count": 0,
  "transport": "graph",
  "tokenStrategy": "entra-common-delegated",
  "nextRefreshToken": "",
  "logs": []
}
```

## 安全说明

Refresh token 是敏感信息。这个项目默认不把 refresh token 写入 Cloudflare KV、D1、日志或浏览器 localStorage。Microsoft 如果返回新的 `nextRefreshToken`，页面会提示复制，用户需要自行替换原卡密。
