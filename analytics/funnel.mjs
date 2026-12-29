const DAY=86400000
export const channels=['direct','share','wechat','weibo','xiaohongshu','github','douyin','bilibili','threads']
export const devices=['mobile','desktop']
export function range(url,now=Date.now()){
 const p=url.searchParams
 const date=t=>new Date(t+28800000).toISOString().slice(0,10)
 const ms=d=>Date.parse(d+'T00:00:00+08:00')
 const a=p.get('from')||date(now-6*DAY),b=p.get('to')||date(now)
 const start=ms(a),end=ms(b)+DAY,channel=p.get('channel')||'',device=p.get('device')||''
 if(!Number.isFinite(start+end)||date(start)!==a||date(end-DAY)!==b||end<=start||end-start>90*DAY||b>date(now))return null
 if(channel&&!channels.includes(channel)||device&&!devices.includes(device))return null
 return [start,Math.min(now+1,end),channel,device]
}
// Keep identifiers in SQL. Count each browser once per breakdown, even across multiple creations.
export const funnelSQL=`
WITH raw AS (
 SELECT uid,ts,json_extract(payload,'$.name') AS ev,json_extract(payload,'$.creation_id') AS work,
 json_extract(payload,'$.session_id') AS session,json_extract(payload,'$.status') AS status,
 json_extract(payload,'$.method') AS method,json_extract(payload,'$.utm_source') AS src,
 json_extract(payload,'$.device_type') AS device,
 date(ts/1000,'unixepoch','+8 hours') AS day
 FROM events WHERE ts>=?1 AND ts<?2 AND json_extract(payload,'$.environment')='production' AND (coalesce(json_extract(payload,'$.surface'),'editor')='editor' OR json_extract(payload,'$.name') IN ('preset_apply','showcase_view'))
), base AS (
 SELECT * FROM raw WHERE (?3='' OR src=?3) AND (?4='' OR device=?4)
), works AS (
 SELECT uid,session,work,src,device,
 min(CASE WHEN ev='create_start' THEN day END) AS day,
 min(CASE WHEN ev='create_start' THEN ts END) AS started,
 min(CASE WHEN ev='slot_fill' THEN ts END) AS filled,
 min(CASE WHEN ev='template_complete' THEN ts END) AS completed,
 max(CASE WHEN ev='export_result' AND method<>'demo' AND status IN ('requested','copied') THEN ts END) AS exported
 FROM base WHERE work IS NOT NULL GROUP BY uid,session,work,src,device
), actions AS (
 SELECT uid,src,device,day,ev FROM base WHERE ev IN ('page_view','cover_change_open','album_pick_open','preset_apply','showcase_view','view_switch')
 OR (ev IN ('cover_change_result','album_pick_result','cover_rank_result') AND status='ok')
 UNION ALL SELECT uid,src,device,day,j.value FROM works
 JOIN json_each(json_array(
  CASE WHEN started IS NOT NULL THEN 'start' END,
  CASE WHEN filled>=started THEN 'fill' END,
  CASE WHEN completed>=filled AND filled>=started THEN 'complete' END,
  CASE WHEN exported>=completed AND completed>=filled AND filled>=started THEN 'export' END,
  CASE WHEN exported>=started THEN 'any_export' END
 )) j ON j.value IS NOT NULL
), dims AS (
 SELECT uid,ev,j.value AS dim,CASE j.value WHEN 'total' THEN '' WHEN 'day' THEN day WHEN 'channel' THEN src ELSE device END AS label
 FROM actions CROSS JOIN json_each('["total","day","channel","device"]') j
)
SELECT dim,label,count(CASE WHEN ev='page_view' THEN 1 END) AS pv,
${['page_view','start','fill','complete','export','any_export','cover_change_open','cover_change_result','album_pick_open','album_pick_result','view_switch','cover_rank_result','preset_apply','showcase_view'].map(k=>"count(DISTINCT CASE WHEN ev='"+k+"' THEN uid END) AS "+k).join(',')}
FROM dims GROUP BY dim,label ORDER BY dim,label DESC`
