import net from 'node:net'
import http from 'node:http'
import dns from 'node:dns/promises'
import ip from 'ipaddr.js'
import {chromium} from 'playwright'
export function normalize(raw){
 const u=new URL(/^https?:\/\//i.test(raw.trim())?raw.trim():'https://'+raw.trim())
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||!u.hostname.includes('.')||u.hostname.endsWith('.local')||u.hostname.endsWith('.localhost')||net.isIP(u.hostname)&&ip.parse(u.hostname).range()!='unicast')throw Error('Invalid public URL')
 return u.href
}
async function address(host){
 normalize('https://'+host)
 const a=await dns.lookup(host,{family:4})
 if(ip.parse(a.address).range()!=='unicast')throw Error('Restricted address')
 return a.address
}
// Pin each connection to the validated IP, including redirects and page assets.
function proxy(){
 const s=http.createServer(async(req,res)=>{
 try{
 const u=new URL(normalize(req.url))
 const r=http.request({host:await address(u.hostname),path:u.pathname+u.search,headers:{...req.headers,host:u.hostname},method:req.method,agent:false},out=>{res.writeHead(out.statusCode,out.headers);out.pipe(res)})
 r.on('error',()=>res.destroy());req.pipe(r)
 }catch{res.writeHead(403).end()}
 })
 s.on('connect',async(req,c,head)=>{
 c.on('error',()=>c.destroy())
 try{
 if(!/^[\w.-]+:443$/.test(req.url))throw Error()
 const t=net.connect(443,await address(req.url.split(':')[0]),()=>{c.write('HTTP/1.1 200 OK\r\n\r\n');t.write(head);t.pipe(c);c.pipe(t)})
 t.on('error',()=>c.destroy());c.on('close',()=>t.destroy())
 }catch{c.destroy()}
 })
 return s
}
let busy=false
export async function capture(url){
 if(busy)throw Error('Capture in progress')
 busy=true
 let b;const s=proxy()
 try{
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
 b=await chromium.launch({executablePath:process.env.CHROME_PATH,proxy:{server:'http://127.0.0.1:'+s.address().port,bypass:'<-loopback>'},args:['--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp']})
 const p=await b.newPage({viewport:{width:1440,height:900},serviceWorkers:'block',acceptDownloads:false})
 p.setDefaultTimeout(10000)
 await p.route('**/*',r=>{try{normalize(r.request().url());return r.continue()}catch{return r.abort()}})
 const r=await p.goto(normalize(url),{waitUntil:'domcontentloaded',timeout:20000})
 if(!r?.ok())throw Error()
 await p.waitForTimeout(1800)
 const data=await p.evaluate(()=>{const meta=q=>document.querySelector(q)?.content||''
 return {title:document.title,description:meta('meta[name=description]')||meta('meta[property="og:description"]'),og:meta('meta[property="og:image"]'),icon:document.querySelector('link[rel~=icon]')?.href||location.origin+'/favicon.ico',tags:[window.__NEXT_DATA__&&'Next.js',window.React&&'React',document.querySelector('canvas')&&'Canvas',meta('meta[name=generator]')].filter(Boolean).join(', ')}})
 const shot=async()=>'data:image/jpeg;base64,'+(await p.screenshot({type:'jpeg',quality:83})).toString('base64')
 const image=await shot()
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(650)
 return {...data,image,mobile:await shot(),embed:!r.headers()['x-frame-options']&&!/frame-ancestors/i.test(r.headers()['content-security-policy']),category:/shop|product|store/i.test(data.description)?'Product Marketing':data.tags.includes('Canvas')?'Creative Experiences':'Web Applications'}
 }finally{busy=false;s.close();await b?.close()}
}
export async function health(url){
 try{
 let u=new URL(normalize(url)),host=await address(u.hostname)
 let mod=await import('node:'+u.protocol.slice(0,-1))
 return await new Promise(resolve=>{
 const r=mod.get(u,{agent:false,family:4,lookup:(_,opts,cb)=>cb(null,host,4),signal:AbortSignal.timeout(9000)},res=>{resolve(res.statusCode<400?'Online':res.statusCode===503?'Waking up':'Unreachable');res.destroy()})
 r.on('error',e=>resolve(e.name==='AbortError'?'Unknown':'Unreachable'))
 })
 }catch{return 'Unknown'}
}
