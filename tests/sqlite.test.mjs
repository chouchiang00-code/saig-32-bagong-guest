import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,rmdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createGuide} from '../server.mjs';

test('匿名工单跨重启可用，前台登录和原始凭据不持久化，到期自动删除',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'desk-32-')), database=join(dir,'desk.sqlite');
  const owner='g_'+randomBytes(32).toString('hex');
  let active;
  async function close(){
    if(!active)return;
    const {server}=active;
    active=null;
    await new Promise(resolve=>server.close(resolve));
  }
  t.after(async()=>{await close();rmSync(database,{force:true});rmdirSync(dir)});
  async function open(){
    active=createGuide({database});
    const {server}=active;
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  }
  async function call(op,data,key='',status=200){
    const origin='http://127.0.0.1:'+active.server.address().port;
    const r=await fetch(origin+'/api/'+op,{method:'POST',headers:{
      origin,'Content-Type':'application/json',authorization:'Bearer '+key
    },body:JSON.stringify(data)});
    assert.equal(r.status,status);
    return r.json();
  }
  await open();
  const {pin}=active;
  const {key}=await call('login',{pin});
  const {ticket}=await call('request',{category:'arrival',lang:'en'},owner);
  assert.ok(!('owner_hash' in ticket));
  await call('claim',{id:ticket.id},key);
  await call('reply',{id:ticket.id,text:'Please ask at the front desk.'},key);
  await close();
  const raw=readFileSync(database);
  for(const value of [pin,key,owner])assert.ok(!raw.includes(value));
  await open();
  await call('list',{},key,403);
  const restored=(await call('status',{},owner)).ticket;
  assert.equal(restored.id,ticket.id);
  assert.equal(restored.reply,'Please ask at the front desk.');
  await close();
  const db=new DatabaseSync(database);
  db.prepare('UPDATE tickets SET updated=?').run(Date.now()-7200001);
  db.close();
  await open();
  assert.equal((await call('status',{},owner)).ticket,null);
  await close();
  const read=new DatabaseSync(database,{readOnly:true});
  assert.equal(read.prepare('SELECT count(*) AS n FROM tickets').get().n,0);
  assert.equal(read.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  read.close();
});
