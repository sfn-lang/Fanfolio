import {dashboard,login} from './dashboard.mjs'
import {funnelSQL,range} from './funnel.mjs'
const encode=s=>new TextEncoder().encode(s)
const key=secret=>crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
const sign=async(k,text)=>new Uint8Array(await crypto.subtle.sign('HMAC',k,encode(text)))
const ttl=12*3600
const cookie=(value,maxAge)=>'__Host-ffadmin='+value+'; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Strict; Path=/'
async function authenticated(req,k){
 const match=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-ffadmin=(\d{13})\.([0-9a-f]{64})(?:;|$)/)
 if(!match||Number(match[1])<=Date.now())return false
 const bytes=Uint8Array.from(match[2].match(/../g),v=>parseInt(v,16))
 return crypto.subtle.verify('HMAC',k,bytes,encode('session:'+match[1]))
}
export async function admin(req,env){
 const url=new URL(req.url),path=url.pathname,nonce=crypto.randomUUID().replaceAll('-','')
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow',
 'Content-Security-Policy':"default-src 'none'; style-src 'nonce-"+nonce+"'; script-src 'nonce-"+nonce+"'; form-action 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}
 const send=(body,status=200,type='text/plain')=>new Response(body,{status,headers:{...headers,'Content-Type':type+'; charset=utf-8'}})
 const redirect=value=>new Response(null,{status:303,headers:{...headers,'Set-Cookie':value,Location:'/admin'}})
 if(!env.ADMIN_KEY||env.ADMIN_KEY.length<40||url.protocol!=='https:')return send(null,404)
 const k=await key(env.ADMIN_KEY)
 if(req.method==='POST'){
  if(req.headers.get('Origin')!==url.origin)return send(null,403)
  if(path==='/admin/logout')return redirect(cookie('',0))
  if(path!=='/admin/login'||!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')||Number(req.headers.get('Content-Length')||Infinity)>512)return send(null,400)
  const value=new URLSearchParams(await req.text()).get('password')||''
  if(value.length!==env.ADMIN_KEY.length||!await crypto.subtle.verify('HMAC',k,await sign(await key(value),'login'),encode('login')))return send(login(nonce,true),401,'text/html')
  const expires=Date.now()+ttl*1000
  const mac=await sign(k,'session:'+expires)
  const token=Array.from(mac,v=>v.toString(16).padStart(2,'0')).join('')
  return redirect(cookie(expires+'.'+token,ttl))
 }
 if(req.method!=='GET')return send(null,405)
 const owner=await authenticated(req,k)
 if(path==='/admin'||path==='/admin/')return send(owner?dashboard(nonce):login(nonce),200,'text/html')
 if(!owner)return send(null,401)
 if(path!=='/admin/data')return send(null,404)
 const args=range(url)
 if(!args)return send(null,400)
 const {results}=await env.DB.prepare(funnelSQL).bind(...args).all()
 return send(JSON.stringify(results),200,'application/json')
}
