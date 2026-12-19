// A local demo desk. No framework, database, cloud API, raw message logging or file upload.
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {looksSensitive} from './web/privacy.mjs';

const types={html:'text/html',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',json:'application/json',jpg:'image/jpeg',png:'image/png'};
const site=new Map([['/','index.html'],['/desk','desk.html'],['/desk/','desk.html']]);
for(const name of ['style.css','guest.mjs','desk.mjs','privacy.mjs','engine.mjs','common.mjs','guest32.json','corner.jpg','year.jpg','sky.png','visit.mjs','location.svg','arrival-card.svg','place.css','mark.svg']) site.set('/'+name,name);
const cats=new Set(['general','room','arrival','breakfast','luggage','transport','access','booking','visit','network']);
const fail=(status,code)=>{throw Object.assign(new Error(code),{status})};
const token=()=>randomBytes(32).toString('hex');
const checkKeys=(object,fields)=>{
  if(!object||typeof object!=='object'||Array.isArray(object)||Object.keys(object).length!==fields.length||!fields.every(k=>Object.hasOwn(object,k))) fail(400,'payload');
};
function checkBodyType(req) {
  if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type']||'')) fail(415,'json');
  if(Number(req.headers['content-length'])>3072)fail(413,'oversize');
}
async function body(req){
  checkBodyType(req);
  let result='',size=0;
  req.setEncoding('utf8');
  for await(const chunk of req){
    size+=Buffer.byteLength(chunk); if(size>3072) fail(413,'oversize');
    result+=chunk;
  }
  try{return JSON.parse(result)}catch{fail(400,'payload')}
}
const headers={
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; connect-src 'self'; img-src 'self'; script-src 'self'; style-src 'self'",
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};
function send(res,status,data,type='application/json') {
  const out=type==='application/json'&&!Buffer.isBuffer(data)?JSON.stringify(data):data;
  res.writeHead(status,{...headers,'Content-Type':['image/jpeg','image/png'].includes(type)?type:type+'; charset=utf-8'}); res.end(out);
}

export function createGuide(){
  const pin=randomBytes(5).toString('hex').toUpperCase();
  const tickets=new Map(), owners=new Map(), staff=new Map();
  let failed=[];
  function remove(id){tickets.delete(id); for(const [k,v] of owners) if(v===id) owners.delete(k)}
  const expire=()=>{
    const before=Date.now()-2*3600000;
    for(const [k,v] of tickets)if(v.updated<before) remove(k);
    for(const [k,v] of staff)if(v<before)staff.delete(k);
  };
  async function api(req) {
    const path=req.url;
    expire();
    if(path==='/api/login'){
      const data=await body(req);checkKeys(data,['pin']);
      const now=Date.now();
      failed=failed.filter(t=>now-t<60_000);
      if(failed.length>=8)fail(429,'wait');
      const entry=String(data.pin).trim().toUpperCase();
      if(!/^[A-F0-9]{10}$/.test(entry)||!timingSafeEqual(Buffer.from(entry),Buffer.from(pin))){
        failed.push(now);fail(403,'pin');
      }
      const key='d_'+token(); staff.set(key,now); return {key};
    }
    const auth=req.headers.authorization?.match(/^Bearer ([dg]_[a-f0-9]{64})$/)?.[1];
    if(!auth)fail(401,'auth');
    if(['/api/request','/api/status','/api/end'].includes(path)){
      if(!auth.startsWith('g_')) fail(403,'role');
      const data=await body(req);
      const current=tickets.get(owners.get(auth));
      if(path==='/api/request'){
        checkKeys(data,['category','lang']);
        if(!cats.has(data.category)||!['zh','en'].includes(data.lang))fail(400,'category');
        if(current)return {ticket:current};
        if(tickets.size>=250)fail(429,'capacity');
        let id;
        do{id='BG-'+randomBytes(4).toString('hex').toUpperCase()}while(tickets.has(id));
        const now=Date.now();
        const ticket={id,category:data.category,lang:data.lang,state:'waiting',created:now,updated:now};
        tickets.set(id,ticket);owners.set(auth,id);
        return {ticket};
      }
      checkKeys(data,[]);
      if(path==='/api/end'){
        if(current)remove(current.id);return {ended:true};
      }
      return {ticket:current??null};
    }
    if(!staff.has(auth))fail(403,'role');
    const data=await body(req);
    if(path==='/api/logout'){checkKeys(data,[]);staff.delete(auth);return {done:true}}
    if(path==='/api/list'){
      checkKeys(data,[]);return {tickets:[...tickets.values()].sort((a,b)=>b.created-a.created)};
    }
    if(path==='/api/reset'){
      checkKeys(data,['confirm']); if(data.confirm!=='reset-demo')fail(400,'confirm');
      tickets.clear();owners.clear();return {reset:true};
    }
    if(!['/api/reply','/api/claim'].includes(path))fail(404,'route');
    checkKeys(data,path==='/api/reply'?['id','text']:['id']);
    const ticket=tickets.get(data.id);
    if(!ticket)fail(404,'gone');
    if(path==='/api/claim'){
      if(ticket.state==='replied')fail(409,'replied');
      if(ticket.state==='waiting'){
        ticket.state='accepted';ticket.accepted=ticket.updated=Date.now();
      }
      return {ticket};
    }
    if(ticket.state==='waiting')fail(409,'claim');
    if(typeof data.text!=='string')fail(400,'payload');
    const reply=data.text.trim();
    if(!reply || reply.length>420 || /[\u0000-\u0008\u000B-\u001F\u007F]/u.test(reply))fail(400,'payload');
    if(looksSensitive(reply))fail(422,'sensitive');
    if(ticket.state==='replied'){
      if(ticket.reply===reply)return {ticket};
      fail(409,'replied');
    }
    ticket.reply=reply;ticket.state='replied';ticket.updated=Date.now();return {ticket};
  }
  const server=http.createServer({requestTimeout:6000,headersTimeout:6000},async(req,res)=>{
    try{
      const port=server.address()?.port;
      if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) fail(403,'host');
      if(req.method==='GET' && site.has(req.url)){
        const name=site.get(req.url);
        return send(res,200,readFileSync(new URL('./web/'+name,import.meta.url)),types[name.split('.').pop()]);
      }
      if(req.method==='POST' && req.url.startsWith('/api/')){
        if(req.headers.origin!=='http://'+req.headers.host)fail(403,'origin');
        return send(res,200,await api(req));
      }
      fail(404,'route');
    }catch(e){
      if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:'internal'});
    }
  });
  server.on('clientError',(_,socket)=>socket.destroy());
  const timer=setInterval(expire,60_000);timer.unref();server.on('close',()=>clearInterval(timer));
  return {server,pin};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  let port=Number(args.includes('--port')?args[args.indexOf('--port')+1]:process.env.PORT||8032);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
  const {server,pin}=createGuide();
  // Match the standalone Windows launcher's reserved fallback ports.
  const fallback=port===8032?[9032,9132,9232]:[];
  server.on('error',e=>{
    if(e.code==='EADDRINUSE'&&fallback.length){
      console.warn('Port '+port+' is busy. Trying another guest guide port.');
      port=fallback.shift();
      server.listen(port,'127.0.0.1');
      return;
    }
    console.error(e.code==='EADDRINUSE'?'Port '+port+' is busy. Run node server.mjs --port <free port>.':'Start failed: '+e.code);
    process.exitCode=1;
  });
  server.once('listening',()=>{
    const url='http://127.0.0.1:'+port;
    console.log('\n  BAGONG HOUSE   /   32   ·   本地演示\n\n  住客 Guest   '+url+'/\n  前台 Desk    '+url+'/desk\n  本次前台口令 Desk PIN   '+pin+'\n\n  口令仅交给前台操作者。按 Ctrl+C 结束并清空工单。\n');
    if(args.includes('--open')&&process.platform==='win32'){
      for(const path of ['/desk','/']) {
        const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url+path],{windowsHide:true,detached:true,stdio:'ignore'});
        child.on('error',()=>console.log('请手动打开上方网址'));child.unref();
      }
    }
  });
  server.listen(port,'127.0.0.1');
}
