# 脉冲 AI · AI 热点雷达

[打开网站](https://impulseeee.github.io/pulse-ai/) · [订阅实时资讯](https://impulseeee.github.io/pulse-ai/feed.xml) · [订阅每日简报](https://impulseeee.github.io/pulse-ai/daily.xml)

本站由 GitHub Pages 托管。GitHub Actions 按 5 分钟间隔计划采集公开资讯，实际运行时间取决于平台调度。页面每 5 分钟检查一次更新，时间均为北京时间。允许桌面通知后，请保持页面打开。关闭页面后可用 RSS 阅读器订阅。

- 资讯来自 IT之家、爱范儿、AIbase、OpenAI、Google DeepMind 和 TechCrunch。标题及摘要归各发布方所有，详情见原文。
- 合并新结果与上一次发布的数据，保留近七天最多 650 条。去重依据原文链接及规范化标题。全部来源失败时保留上次发布。
- 热榜参考报道数量、来源数、发布时间与主题分布。每日简报 RSS 以北京时间 09:00 为界，精选过去 24 小时至多五条报道。
- 收藏和通知偏好仅保存在访问者的浏览器内。

## 本地运行

使用 Node.js 24。依次执行以下命令，浏览器访问本地服务器即可。

```sh
npm ci
npm test
npm run collect
npm run build
python3 -m http.server 8080 --directory dist
```

发布到其他仓库时请设置 PAGES_URL 为对应的站点根网址（含末尾斜线），并在仓库 Pages 设置中选用 GitHub Actions。
