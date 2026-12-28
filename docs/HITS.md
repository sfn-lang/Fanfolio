# 手机候选曲库

人工精选，非排名。12 首歌曲共享 10 张发行封面（WebP 共 262284 字节）。年份为发行年，热度参考 [Spotify 台湾年度回顾](https://www.gvm.com.tw/article/135100) 及公开榜单，往年发行的年度热门曲与新作分开记录。发行封面源自下列 Apple Music 条目的专辑元数据，非独立单曲原图承诺。版权归原权利人，未取得独立商业授权，不适用项目 MIT 许可。

| 文件 | 曲目及封面来源 | 发行年 |
|---|---|---|
| hits/0.webp | [周杰伦《太阳之子》《女儿殿下》](https://music.apple.com/us/album/%E5%A4%AA%E9%99%BD%E4%B9%8B%E5%AD%90/1887230874) | 2026 |
| hits/1.webp | [A-Lin《幸福在歌唱》](https://music.apple.com/us/album/happiness-is-singing-movie-sunshine-womens-choir-theme/1861431707) | 2025 |
| hits/2.webp | [BTS《SWIM》](https://music.apple.com/us/album/arirang/1868481904) | 2026 |
| hits/3.webp | [IVE《BANG BANG》《BLACKHOLE》](https://music.apple.com/us/album/revive/1873882195) | 2026 |
| hits/4.webp | [BLACKPINK《GO》](https://music.apple.com/us/album/deadline-ep/1870046940) | 2026 |
| hits/5.webp | [ENHYPEN《XO》](https://music.apple.com/us/album/romance-untold/1752178854) | 2024 |
| hits/6.webp | [aespa《Supernova》](https://music.apple.com/us/album/armageddon-the-1st-album/1773694541) | 2024 |
| hits/7.webp | [卢广仲《太阳与地球》](https://music.apple.com/us/album/heartbreakfast-%E5%82%B7%E5%BF%83%E6%97%A9%E9%A4%90%E5%BA%97/1839368226) | 2025 |
| hits/8.webp | [周深《热烈盛开》](https://music.apple.com/us/album/%E7%83%AD%E7%83%88%E7%9B%9B%E5%BC%80-single/1893228045) | 2026 |
| hits/9.webp | [IVE《HEYA》](https://music.apple.com/us/album/ive-switch-ep/1741070979) | 2024 |

## 验收

- 访问普通编辑页，输入 BTS - SWIM、周杰倫、周深、블랙핑크，直接点选。全球搜索仍可查更多版本。
- pf25 / pf26 的展示页保留真实名次，预填只带作品，不将名次写进个人题目。切换类型保存各自的会话内状态，刷新不保留。
- node design/mobile-speed.cjs 在正式站模拟 390×844 触屏，4 Mbps、100 ms 延迟，每轮新建浏览器上下文并刷新一次。冷、热启动从导航到第一张候选封面可用。SWIM 等待从输入完成并检查本地列表后计时，本地未命中才点击全球搜索。该项在刷新后测量，包含已加载的首屏图片复用，不能视为 API 加速。每组 3 次，不推断总体分布。

## 2026-12-28 正式站对照

单位毫秒，按三轮顺序列出。旧版 faa9c85，新版 71ea640。浏览器模拟，非实体手机，非用户数据。

| 测量 | 旧版 | 新版 | 中位数变化 |
|---|---|---|---|
| 首次导航到首张候选图 | 2964 / 6162 / 4083 | 4638 / 4848 / 4403 | 4083 → 4638 |
| 刷新到首张候选图 | 2261 / 1037 / 1529 | 2550 / 1058 / 592 | 1529 → 1058 |
| BTS - SWIM 输入后等待 | 11429 / 16736 / 12813 | 5 / 6 / 6 | 12813 → 6 |

目标曲本地命中 3/3。旧版首图是 Autosmile，新版是 SWIM，因此对比的是用户看到首个候选的体验。冷启动中位数增加 555 ms，样本不足以判断稳定趋势。下一轮优先测首屏图片优先级及非首屏延迟加载。不得将输入后等待表述为首次打开耗时或 MusicBrainz 性能。
独立的正式站 live.cjs 全球搜索（BTS - SWIM）返回 2104 ms，首张可用封面 8629 ms，PNG 通过。发布前联网测试曾分别达到 13877 和 28576 ms，远端网络有波动。正式站 design/check.cjs 通过，跨刷新缓存使用模拟 CAA 响应验证。
## 2026-12-28 · Chains 检索复查

- 新增 [ALPHA DRIVE ONE — Chains](https://music.apple.com/us/song/1863635345)，使用 [EUPHORIA](https://music.apple.com/us/album/euphoria-ep/1863635181) 发行封面 hits/10.webp。收录至本地的精选现共 13 首，11 张发行封面。别名支持 ALD1、알파드라이브원。
- [MusicBrainz 录音](https://musicbrainz.org/recording/83b290c3-5061-4abd-9848-132022d56ab5) 的艺人及曲名组合实测首次 HTTP 503，随后 200，精确命中 1 条。其他查询多次收到繁忙响应，不能据此认定用户当时的结果顺序或某版本未被收录。
- 移除歌名检索的强制曲风和发行状态条件。首次查最多 40 条录音，超时后可降为 20。去重后每批显示 12 条，可继续展开本次返回的其他结果，不等于全库。艺人限定会重新检索。匹配到的本地版本不会被其他同名结果替换。
- node analytics/search.cjs 使用模拟网络验证忙碌恢复、持续失败、更多结果、按艺人查、同版本去重、本地图片导出与文字兜底。远端命中与本地命中需分开统计。
