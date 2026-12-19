# AyuBlogs

基于 **Node.js 22 + VuePress 2 + Vue 3 + Vite** 的静态博客系统。

## 本地开发

```bash
npm install
npm run docs:dev
```

默认开发地址：<http://localhost:8080/AyuBlogs/>

## 构建

```bash
npm run docs:build
```

构建产物位于 `docs/.vuepress/dist`。

## 自动部署

源码统一维护在 `dev` 分支，推送后分别触发两套流水线。

### GitHub Pages

工作流：`.github/workflows/deploy-github.yml`

1. 在 GitHub 仓库 Settings → Pages 中，将 Source 设置为 **GitHub Actions**。
2. 向 `dev` 分支推送代码，或在 Actions 页面手动运行工作流。
3. 项目站点地址通常为 <https://ayu-6666.github.io/AyuBlogs/>。

### Gitee

工作流：`.gitee/workflows/deploy-gitee.yml`

在 Gitee 工作流的 Secrets 中配置：

| Secret | 说明 |
| --- | --- |
| `GITEE_USERNAME` | Gitee 登录用户名 |
| `GITEE_TOKEN` | 有目标仓库写入权限的 Gitee 私人令牌 |
| `GITEE_REPO` | Gitee 目标仓库，格式为 `用户名/仓库名` |

流水线会把构建产物推送到目标 Gitee 仓库的 `pages` 分支。该分支只是静态文件发布产物，不代表 Gitee Pages 网站已上线。

**重要：Gitee 官方帮助中心目前将 Gitee Pages 和 Gitee Pages Pro 标记为已下线。** 因此本工作流可以构建并推送静态文件到 Gitee，但无法保证通过 Gitee Pages 提供公网网站访问。若需要国内公网访问，需要另行选择仍可用的静态托管服务。

## 新增文章

在 `docs` 目录下创建 Markdown 文件。导航配置位于 `docs/.vuepress/config.js`。
