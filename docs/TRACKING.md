# 采集协议与运行手册

页面加载 analytics.js，构建将仓库变量 FF_ENDPOINT 写入静态脚本，值为公开 HTTPS Worker 地址。未配置时关闭上传。业务页面只调用统一模块；Worker 仅允许 Pages 来源的 POST，校验字段、枚举、时间、版本、请求与制作 ID，D1 使用绑定参数。Origin 可伪造，不能防恶意客户端。无公开读接口。密钥只保存在部署工具的用户目录。

## 权限与隐私

默认关闭。在「匿名分析与反馈」允许后才生成持久随机 anonymous_id，记录当前页面，之前的行为不回填。照片、署名、联系方式、作品、搜索词、完整 URL、答卷与 IP 不进事件库。搜索词会发送给 MusicBrainz，封面请求发往 CAA 和 Internet Archive。托管方处理连接信息。Cloudflare D1 建库区域 WNAM，UTC 16:15 每日清除超过 90 日的事件。退出立即停采并 POST /delete，删除当前浏览器数据，保留两天随机 ID 防迟到重放。失败需在原浏览器重试。清除存储后无法关联旧 ID。私有导出用后删除，有删除请求时清除旧副本并重新导出。

仅 sfn-lang.github.io/Fanfolio/ 生产路径可上报。开发者首次打开 [专用入口](https://sfn-lang.github.io/Fanfolio/?developer=1)，在该浏览器持久排除。换设备、隐私窗口需重开。自动化 navigator.webdriver 标为 test，本机为 development，均只保留内存调试事件。无法自动识别未标记的开发者或伪造客户端。

## 字段与事件

通用字段包括 name、anonymous_id、session_id（每页实例）、event_id（UUID）、creation_id（清空、导入、切换类型后重新建立）、request_id（动作关联）、timestamp（客户端 Unix 毫秒）、environment、app_version、experiment_group、device_type（宽度 760）、language（两位）、template（类别、格数、版式）、utm_source、utm_campaign。非关联 ID 为 null。

|事件|触发及附加字段|
|---|---|
|page_view / template_view|同意后的页面或初次访问，模板重置另记模板展示|
|create_start|退出示例、选格、正式搜索或首次填入，每次制作一次|
|search_submit / search_result|一次逻辑查询，含重试，method、status、count、ms|
|cover_load|一次缩略图需求，network 或 cache，最终状态和耗时|
|asset_select / slot_fill / slot_replace|实际选入，来源及关联查询，新增或覆盖|
|template_complete|首次填满当前格数，示例不算|
|export_click / export_result|下载、复制、回退或示例，requested、copied、error|
|share_start / share_result|系统或同款链接，resolved、abort、copied、manual、error|
|referral_visit|白名单 share 落地|
|vote_submit / match_result|仅本机投票成功与是否匹配，不含选择|
|feedback_submit|自愿分类，不接收自由文本|
|experiment_exposure|实际执行启用的变体，每页每项一次|

来源允许 share、wechat、weibo、xiaohongshu、github、douyin、bilibili，活动允许 template、launch、beta、portfolio，其他统一 direct。示例 ?utm_source=weibo&utm_campaign=launch。

## 验收与运维

每批最多 15 条，每页队列最多 300，失败指数退避，连续 6 次后等待新事件、联网或重载。24 小时外不重发，400 整批丢弃。D1 以 event_id 去重。重复点击是独立动作，转化按用户去重。离线关闭、跨标签、限额或时钟误差会漏记。每日检查无结果回报请求、异常峰值、字段拒绝和跨日偏差。禁止把未回报判定为失败。

使用 Node 24、Chrome 和 Wrangler 4。部署配置保留在本机忽略的 wrangler.jsonc，入口 analytics/worker.mjs，绑定 DB，建表 analytics/schema.sql，每日 cron 15 16 * * *。更新后执行 wrangler deploy，Pages 通过 main 手动部署。新增版本需先调整服务端版本白名单。

在私有电脑建立 private 目录，执行 wrangler d1 export fanfolio-events --remote --output private/export.sql，再执行 npm run report -- private/export.sql 2026-12-26。可追加组号 A0 或 A1，只看该组首次曝光之后事件。输出 dashboard.html、metrics.csv、events.ndjson。只读取本人从 D1 导出的可信 SQL。勿分享原始数据和临时导出链接。故障时清空 FF_ENDPOINT 并重新部署，保留删除接口。

复用配置时将 analytics/wrangler.example.json 复制到项目根目录的 wrangler.jsonc，替换自有 D1 ID。部署到其他域名需同步修改来源白名单、前端环境判断和构建地址校验。npm test 含隔离的模拟生产验收，检查未授权不发事件、重试保持 ID、删除、开发者排除和报表样本。测试不写入线上 D1。

## 2026-12-27 · 正式站隔离验收

先完成验收再迭代产品。仅自动化浏览器在正式路径带 acceptance=1 时使用 qa 环境与独立 ffQA. 存储。其余自动化仍只记录内存调试事件。授权后通过 /qa/events、/qa/delete 走同一 Worker 和同一 D1 的 qa_events、qa_erased 表。生产接口拒绝 qa，验收接口拒绝 production。生产日报只读 events 并再次过滤环境，--qa 单独生成 private/qa 看板。验收事件最长保留约一天，删除防重放记录保留约两天。

设置环境变量 WRANGLER_JS 为已授权 wrangler.js 路径，执行 node analytics/acceptance.cjs。脚本以 390×844 Chrome 触屏模式打开正式页面，不改写页面代码、不拦截接口。授权前请求 0，授权后 204，验收表收到 6 条。PV、UV、同款落地、制作、首格各 1。退出 204，重新查询验收事件为 0，重建看板五项归零。测试 ID 在生产表内始终为 0。属于合成验收，不是自然用户转化。正式看板仍需私有导出后运行报表，未安排持续同步。

## 0.4.3 · 在线看板与操作事件

公开制作页无需登录。私有 Worker 的 /admin 仅对持有项目所有者随机密码的访问者展示汇总。首次登录用 POST，密钥保存在 Cloudflare Secret ADMIN_KEY 与所有者电脑的 Windows 用户加密存储。Cookie 为 Secure、HttpOnly、SameSite=Strict，有效 12 小时。退出从该浏览器移除 Cookie；若设备遗失或凭据泄露需更换 Worker Secret 和本机副本，使旧会话全部失效。不得把管理密钥、Cookie、D1 导出或管理凭据帮助文件放入仓库。禁用 URL 传密码。看板使用 HTTPS 与同源请求，不提供公网原始事件下载。保管好本机账户、密码管理器和剪贴板。生产公开只写接口的来源限制不能替代身份验证。

打开看板、重新切回前台及前台每 5 分钟重新查询 D1，不依赖本地导出，无数据时显示空状态。渠道、设备和起止日期可组合筛选，最长 90 天。历史离线分析仍可用 npm run report。若从头部署，先以 wrangler secret put ADMIN_KEY 设置超过 40 个字符的高熵随机密钥，再部署 Worker，未配置时管理路由返回 404。

|事件|触发及字段|
|---|---|
|cover_change_open|换封面弹窗打开，method=picker|
|cover_change_result|应用 local、group 或 edition，或关闭未选时记 abort|
|album_pick_open|发起相册操作，memory、batch、slot、cover 区分入口|
|album_pick_result|ok 表示读入至少 1 张，count 最多 12；全部读取失败记 error；浏览器提供 cancel 时记 abort|

每对操作保留同一 request_id。相册换封面会产生两类事件，不能相加当成两位用户。粘贴不是打开相册。未回报取消的浏览器可能只有打开事件。分析模块不读取照片、文件名和作品详情。开发者使用 ?developer=1，其他标签也会停发。各浏览器首次体验需单独标记，未标记且主动同意的个人访问无法自动识别。普通自动化不发送；专用验收使用独立表。

## 0.5.0 · 浏览与封面

新增 surface（editor、showcase、preset）与 view_mode（list、gallery）。view_switch 只在用户实际切换时记录；载入已记住的模式不计切换。浏览器存储键 fanfolio.view 与自愿分析分离。受限存储环境退回本次页面内切换。cover_rank_result 表示选中后的发行版优化返回 ok、unchanged 或 error，不含发行 ID、艺人名或关键词。showcase_view 与 preset_apply 对应只读样例和预填页面，不是用户亲手完成。使用 utm_campaign=showcase 及既有渠道白名单。样例页仅对已经同意的浏览器记录事件，不追补历史操作。

验收脚本增加视图切换验证。新旧事件由服务端版本白名单校验，QA 路径与 production 分离。

## Threads 内测
https://sfn-lang.github.io/Fanfolio/?utm_source=threads&utm_campaign=beta

通过分析授权后，事件记录 threads 渠道与 beta 活动。私有看板渠道选 Threads，支持日期和设备筛选。推广访问计入 page_view，不重复算同款分享 referral_visit。旧版已归入 direct 的记录无法追溯。链接参数被移除时也无法独立归因。
