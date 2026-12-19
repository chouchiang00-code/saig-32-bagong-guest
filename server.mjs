// Local anonymous tickets only. Guest questions, PINs and access tokens never enter SQLite.
import http from 'node:http';
import {mkdirSync,readFileSync} from 'node:fs';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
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

function openTickets(filename){
  if(filename!==':memory:')mkdirSync(dirname(filename),{recursive:true,mode:0o700});
  const db=new DatabaseSync(filename);
  db.exec(`
    PRAGMA busy_timeout=4000;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS tickets(
      id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL UNIQUE, category TEXT NOT NULL,
      lang TEXT NOT NULL CHECK(lang IN ('zh','en')),
      state TEXT NOT NULL CHECK(state IN ('waiting','accepted','replied')),
      created INTEGER NOT NULL, updated INTEGER NOT NULL, accepted INTEGER, reply TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS by_updated ON tickets(updated);
  `);
  const select='SELECT id,category,lang,state,created,updated,accepted,reply FROM tickets';
  const byOwner=db.prepare(select+' WHERE owner_hash=?');
  const byId=db.prepare(select+' WHERE id=?');
  const list=db.prepare(select+' ORDER BY created DESC');
  const insert=db.prepare(`INSERT INTO tickets(id,owner_hash,category,lang,state,created,updated)
      SELECT ?,?,?,?,'waiting',?,? WHERE (SELECT count(*) FROM tickets)<250
      ON CONFLICT DO NOTHING`);
  const claim=db.prepare("UPDATE tickets SET state='accepted',accepted=?,updated=? WHERE id=? AND state='waiting'");
  const reply=db.prepare("UPDATE tickets SET state='replied',reply=?,updated=? WHERE id=? AND state='accepted'");
  const purge=db.prepare('DELETE FROM tickets WHERE updated <= ?');
  const end=db.prepare('DELETE FROM tickets WHERE owner_hash=?');
  function ticket(row){
    if(!row)return null;
    if(row.reply===null)delete row.reply;
    if(row.accepted===null)delete row.accepted;
    return row;
  }
  return {
    byOwner:key=>ticket(byOwner.get(key)),
    get:id=>typeof id==='string'?ticket(byId.get(id)):null,
    list:()=>list.all().map(ticket),
    request(owner,category,lang){
      const now=Date.now();
      for(let attempt=0;attempt<3;attempt++){
        insert.run('BG-'+randomBytes(4).toString('hex').toUpperCase(),owner,category,lang,now,now);
        const current=byOwner.get(owner);
        if(current)return ticket(current);
      }
      return null;
    },
    claim(id){const now=Date.now();claim.run(now,now,id)},
    reply:(id,text)=>reply.run(text,Date.now(),id),
    end:key=>end.run(key), expire:before=>purge.run(before),
    reset:()=>db.exec('DELETE FROM tickets'), close:()=>db.close()
  };
}

export function createGuide({database=':memory:'}={}){
  const pin=randomBytes(5).toString('hex').toUpperCase();
  const tickets=openTickets(database), staff=new Map();
  let failed=[];
  const expire=()=>{
    const before=Date.now()-2*3600000;
    tickets.expire(before);
    for(const [k,v] of staff)if(v<before)staff.delete(k);
  };
  expire();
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
      const owner=createHash('sha256').update(auth).digest('hex');
      if(path==='/api/request'){
        checkKeys(data,['category','lang']);
        if(!cats.has(data.category)||!['zh','en'].includes(data.lang))fail(400,'category');
        const ticket=tickets.request(owner,data.category,data.lang);
        if(!ticket)fail(429,'capacity');
        return {ticket};
      }
      checkKeys(data,[]);
      if(path==='/api/end'){
        tickets.end(owner);return {ended:true};
      }
      return {ticket:tickets.byOwner(owner)};
    }
    if(!staff.has(auth))fail(403,'role');
    const data=await body(req);
    if(!staff.has(auth))fail(403,'role');
    if(path==='/api/logout'){checkKeys(data,[]);staff.delete(auth);return {done:true}}
    if(path==='/api/list'){
      checkKeys(data,[]);return {tickets:tickets.list()};
    }
    if(path==='/api/reset'){
      checkKeys(data,['confirm']); if(data.confirm!=='reset-demo')fail(400,'confirm');
      tickets.reset();return {reset:true};
    }
    if(!['/api/reply','/api/claim'].includes(path))fail(404,'route');
    checkKeys(data,path==='/api/reply'?['id','text']:['id']);
    if(path==='/api/claim' && typeof data.id==='string')tickets.claim(data.id);
    const ticket=tickets.get(data.id);
    if(!ticket)fail(404,'gone');
    if(path==='/api/claim'){
      if(ticket.state==='replied')fail(409,'replied');
      return {ticket};
    }
    if(ticket.state==='waiting')fail(409,'claim');
    if(typeof data.text!=='string')fail(400,'payload');
    const reply=data.text.trim();
    if(!reply || reply.length>420 || /[\u0000-\u0008\u000B-\u001F\u007F]/u.test(reply))fail(400,'payload');
    if(looksSensitive(reply))fail(422,'sensitive');
    tickets.reply(data.id,reply);
    const saved=tickets.get(data.id);
    if(!saved)fail(404,'gone');
    if(saved.reply!==reply)fail(409,'replied');
    return {ticket:saved};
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
  const timer=setInterval(()=>{
    try{expire()}catch{console.warn('工单清理暂时失败，稍后重试。')}
  },60_000);
  timer.unref();server.once('close',()=>{clearInterval(timer);tickets.close()});
  return {server,pin};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  let port=Number(args.includes('--port')?args[args.indexOf('--port')+1]:process.env.PORT||8032);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
  const fallback=port===8032?[9032,9132,9232]:[];
  const database=fileURLToPath(new URL('./runtime/desk.sqlite',import.meta.url));
  if(args.includes('--init-db')){
    openTickets(database).close();
    console.log('SQLite 工单库已就绪。');
    process.exit(0);
  }
  const {server,pin}=createGuide({database});
  server.on('error',e=>{
    if(e.code==='EADDRINUSE'&&fallback.length){
      port=fallback.shift();
      return server.listen(port,'127.0.0.1');
    }
    console.error(e.code==='EADDRINUSE'?'Port '+port+' is busy. Run node server.mjs --port <free port>.':'Start failed: '+e.code);
    process.exitCode=1;
  });
  server.listen(port,'127.0.0.1',()=>{
    const url='http://127.0.0.1:'+port;
    console.log('\n  BAGONG HOUSE   /   32   ·   本地演示\n\n  住客 Guest   '+url+'/\n  前台 Desk    '+url+'/desk\n  本次前台口令 Desk PIN   '+pin+'\n\n  口令仅交给前台操作者。工单两小时过期，复位可立即清空。按 Ctrl+C 结束服务。\n');
    if(args.includes('--open')&&process.platform==='win32'){
      for(const path of ['/desk','/']) {
        const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url+path],{windowsHide:true,detached:true,stdio:'ignore'});
        child.on('error',()=>console.log('请手动打开上方网址'));child.unref();
      }
    }
  });
}
