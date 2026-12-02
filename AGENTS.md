# 博客部署

本仓库只部署到 Mac mini。推送 GitHub 用于同步代码，生产发布通过 SSH 在 Mac mini 上完成。

- SSH 入口为 `ssh macmini-via-ecs`。生产目录为 `~/.local/share/nextjs-blog`，由 LaunchAgent `com.objectx.nextjs-blog` 运行，端口为 `33000`。
- 提交并推送到 `origin/master` 后，将同一提交传到 Mac mini 的独立候选目录。可用 `git bundle` 经 SSH 传输，并在候选目录中快进到目标提交。核对候选目录的提交 SHA，再沿用现有生产 `.env.local` 和外部数据目录 `~/.local/share/nextjs-blog-data`。
- 在候选目录构建。使用 Mac mini 的 `~/.local/bin` 中的 Node.js 和 pnpm，执行 `pnpm dlx pnpm@8.15.9 install --frozen-lockfile` 和 `pnpm run build`。构建通过后，将当前生产目录改名保留为回滚备份，将候选目录移到原生产路径，再执行 `launchctl kickstart -k "gui/$(id -u)/com.objectx.nextjs-blog"`。
- 公网主域名为 `https://object-x.com.cn/`，由 ECS 上的 Nginx 转发到 Mac mini。确认 Mac mini 本机的 `http://127.0.0.1:33000/products` 和公网的 `https://object-x.com.cn/products` 均返回 HTTP 200。若新版本启动失败或本机健康检查失败，将新目录移出生产路径，恢复备份目录并重启同一 LaunchAgent。
