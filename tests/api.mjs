import {createGuide} from '../server.mjs';
import {randomBytes} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {server,pin}=createGuide();
const port=Number(process.env.TEST_PORT||8132);
await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(port,'127.0.0.1',resolve)});
const base='http://127.0.0.1:'+port;
const makeGuest=()=> 'g_'+randomBytes(32).toString('hex');
const requests=[];
async function call(endpoint,data={},key='',status=200,origin=base){
 const r=await fetch(base+'/api/'+endpoint,{method:'POST',headers:{origin,'Content-Type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:JSON.stringify(data)});
 assert.equal(r.status,status,'endpoint '+endpoint);
 const json=await r.json();requests.push({endpoint,status:r.status,...(json.error?{error:json.error}:{})});return json;
}
const checks=[];
const ok=(name,result)=>{checks.push({name,result,status:'通过'});console.log('PASS',name,result)};
const body={lang:'en',category:'luggage'};
try{
 const page=await fetch(base+'/');assert.equal(page.status,200);assert.equal(page.headers.get('referrer-policy'),'no-referrer');assert.equal(page.headers.get('cache-control'),'no-store');
 assert.match(page.headers.get('content-security-policy'),/connect-src 'self'/);
 for(const path of ['/server.mjs','/tests/guest32.csv','/api/list','/guest32.json?text=fictional','/qa/开发20问.json'])assert.equal((await fetch(base+path)).status,404);
 ok('资源边界','仅发布明确列出的页面资源，GET 不接受带查询参数的路径，服务器源文件和题库不可访问');
 const a=makeGuest(),b=makeGuest();
 await call('login',{pin:'NOPE'},'',403);
 const desk=(await call('login',{pin})).key;
 await call('list',{},'',401);await call('list',{},a,403);await call('reset',{confirm:'reset-demo'},a,403);
 await call('status',{},desk,403);await call('request',body,a,403,'https://example.invalid');
 await call('reply',{id:'TEST',text:'OK'},a,403);await call('claim',{id:'TEST'},a,403);
 ok('权限隔离','口令错误、跨来源、未登录、住客冒用前台操作及前台混用住客路由全部拒绝');
 for(const invalid of [{...body,question:'fictional'},{...body,lang:'fr'},{...body,category:'unknown'},{...body,id:'other'},null,[]])await call('request',invalid,a,400);
 await call('request',{category:'x'.repeat(3500),lang:'zh'},a,413);
 assert.equal((await call('list',{},desk)).tickets.length,0);
 ok('字段白名单','6 种无效结构与超长输入均拒绝，未产生工单');
 const duplicates=await Promise.all(Array.from({length:12},()=>call('request',body,a)));
 const id=duplicates[0].ticket.id;
 assert.ok(duplicates.every(x=>x.ticket.id===id));
 assert.equal((await call('list',{},desk)).tickets.length,1);
 assert.equal((await call('request',{lang:'zh',category:'room'},a)).ticket.id,id);
 assert.equal((await call('status',{},a)).ticket.category,'luggage');
 ok('并发重复提交','同一随机凭据 12 次并发提交和随后重试，只有 1 个编号，原类别不被更换');
 assert.equal((await call('status',{},b)).ticket,null);
 await call('status',{id},b,400);await call('end',{id},b,400);
 const second=(await call('request',{category:'room',lang:'zh'},b)).ticket;
 assert.notEqual(second.id,id);
 assert.equal((await call('status',{},b)).ticket.id,second.id);
 assert.equal((await call('status',{},a)).ticket.id,id);
 ok('匿名工单隔离','其他住客不能按单号查询或删除，仅自己的凭据返回本单');
 await call('reply',{id,text:'Too soon'},desk,409);
 const c1=await call('claim',{id},desk),c2=await call('claim',{id},desk);
 assert.equal(c1.ticket.accepted,c2.ticket.accepted);
 await call('reply',{id,text:'0'.repeat(18)},desk,422);
 await call('reply',{id,text:' '},desk,400);
 assert.equal((await call('status',{},a)).ticket.state,'accepted');
 const text='Please ask the team at the desk.';
 const r1=await call('reply',{id,text},desk),r2=await call('reply',{id,text},desk);
 assert.equal(r1.ticket.updated,r2.ticket.updated);await call('reply',{id,text:'Another reply'},desk,409);
 assert.equal((await call('status',{},a)).ticket.reply,text);
 assert.equal((await call('status',{},b)).ticket.state,'waiting');
 ok('回复操作与防重','先接后回，拦截空白和合成串，重复接单或相同回复保持原时间，覆盖回复被拒');
 await call('end',{},b);assert.equal((await call('list',{},desk)).tickets.length,1);
 await call('reset',{confirm:'no'},desk,400);await call('reset',{confirm:'reset-demo'},desk);
 assert.equal((await call('status',{},a)).ticket,null);
 await call('logout',{},desk);await call('list',{},desk,403);
 ok('结束、复位和注销','单独结束不影响其他单。复位需明确确认，注销后旧权限不可继续使用。');
 if(process.argv.includes('--save')){
  mkdirSync('qa',{recursive:true});writeFileSync('qa/接口实测.json',JSON.stringify({time:new Date().toISOString(),runtime:process.version,port,checks,requests},null,2)+'\n');
 }
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}

