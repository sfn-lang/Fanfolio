# Fanfolio · 我的2026年度听歌大赏

在浏览器制作九宫格或十二宫格音乐海报。点击格子或「开始制作」，搜索艺人、专辑或歌曲，也可填文字、粘贴或批量选择图片。刷新前保存高清 PNG。同款链接只包含模板设置，不含填表人和答卷。

[在线制作](https://sfn-lang.github.io/Fanfolio/) · [产品需求](docs/PRD.md) · [指标](docs/METRICS.md) · [隐私和运维](docs/TRACKING.md) · [实验设计](docs/EXPERIMENTS.md)

[浏览年度榜单样例](https://sfn-lang.github.io/Fanfolio/?showcase=pf25) · [用榜单预填](https://sfn-lang.github.io/Fanfolio/?preset=pf25) · [查看媒体原榜](https://pitchfork.com/features/lists-and-guides/best-albums-2025/)

默认列表，可一键切换封面画廊。浏览器只记住视图选择。选入后会按需查询官方发行正面图，优先全球数字版。手动换封面始终优先。

## 运行 0.5.0

直接打开 index.html 即可编辑。使用 Node.js 24 和 Chrome 进行开发，在仓库根目录执行以下命令。

- npm ci 安装锁定的测试依赖。
- npm test 在 Chrome 中模拟桌面及移动视口，验证搜索重试、封面降级、PNG、投票和撤回。使用内存数据库，更新本地 preview 图片。
- npm run live 使用真实服务验证 ENHYPEN 专辑、封面及导出。环境变量 FANFOLIO_QUERY 可换成 Radiohead 等关键词，FANFOLIO_URL 可指定已部署页面。
- npm run build 仅发布 index.html 和 analytics.js 到 public，发现其他文件会停止。
- npm start 启动本机统计演示，打开 http://127.0.0.1:4367 。

## 搜索和隐私

全球搜索会把关键词发送给 MusicBrainz。专辑按发行组查询，歌曲按录音查询。支持部分多语言别名和「艺人 - 作品」组合。精确艺人命中时优先按艺人 ID 浏览发行组。服务繁忙时最多重试三次，候选结果归并后最多显示 12 条。失败时回到内置选集。

筛选内置条目也可能请求 Cover Art Archive 和 Internet Archive。封面优先使用 500 像素缩略图，失败后尝试 250 像素，仍失败则保留原创字卡。选中后等封面出现在海报再导出。点击已填格，再选「换封面」，可浏览其他正面图或使用相册图片。切换到「追星瞬间」能批量选图、点格换图或写短文字。照片在本机处理，请自行核实图片使用许可。仓库不附第三方封面。

## 本机统计

在普通窗口和隐私窗口中各提交至少三道共同题目来测试匹配。30 天 Cookie 标识浏览器，SQLite 按标识与类别保留最新答卷，撤回删除该标识的两类答卷。数据不会随 Cookie 到期自动删除。清除 Cookie 后无法用原标识撤回。榜单按每题有效答卷计数，同名作品可能合并。匹配要求至少一道相同，按相同数除以共同题数加二排序。小样本可能暴露个人选择，仅用测试数据。请勿公开 server.cjs 服务或上传数据库。

## GitHub Pages 发布

1. 项目代码采用 [MIT 许可证](LICENSE)。第三方封面不在授权范围内。部署前检查暂存清单，排除数据库、截图、环境变量及个人文件。
2. 在仓库 Settings → Pages 中选择 GitHub Actions。推送 main 和拉取请求会运行离线测试和构建。仅在 Actions 中从 main 手动运行 Verify and deploy Fanfolio 才会发布 public 目录。
3. 设置 FANFOLIO_URL 后运行 npm run live，复测同款链接和 iOS、Android 真机图片分享。公开页面隐藏本机统计。

## 研究与复盘

- [决策](docs/DECISIONS.md) · [反馈](docs/FEEDBACK.md) · [周复盘](docs/WEEKLY_REVIEW.md)
- [变更日志](docs/CHANGELOG.md) · [故障记录](docs/INCIDENTS.md)
- npm run benchmark 为模拟评测，npm run benchmark -- --live 访问真实音乐服务。评测文件和私有看板保存在忽略的 private 目录。数据与用户原始事件不得上传至公开仓库。

## 私有看板与编辑器预览

管理看板使用 Worker 的 /admin，登录后前台每 5 分钟从 D1 刷新聚合数据。具体权限、埋点与配置见 [采集手册](docs/TRACKING.md)。不影响公开制作页免登录使用。

在仓库根目录运行 node design/previews.cjs 生成 private/A-list.html 和 private/B-gallery.html，可直接打开。运行 node design/check.cjs 验证选曲、换格和 PNG。预览不会上传分析数据。
