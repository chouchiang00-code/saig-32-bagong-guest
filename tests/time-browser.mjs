// Browser integration for the independent C questions, time scope, and paraphrases.
// Expected answers only belong to offline QA. No production page imports this file.
import {withSite,navigate,ask} from './browser-tools.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const readJson=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const fixture=readJson('./independent-c.json'),clock=readJson('../qa/时间归属_新版复验.json'),natural=readJson('../qa/复合问法与追问.json');
const meta={time:new Date().toISOString(),runtime:process.version,engine:createHash('sha256').update(fs.readFileSync(new URL('../web/engine.mjs',import.meta.url))).digest('hex')};
assert.equal(clock.engine,meta.engine);assert.equal(natural.engine,meta.engine);assert.equal(fixture.length,20);
const main=[],extra=[],variations=[];
const pass=rows=>rows.filter(r=>r.status==='通过').length;
const status=ok=>ok?'通过':'未达标';
await withSite(async({browser,url,port})=>{
 meta.browser=browser.version();meta.port=port;
 const page=await navigate(browser,url+'/');
 const clear=async()=>{
   if(!await page.locator('.turn').count())return;
   await page.locator('#clear').click();await page.locator('#ok').click();await page.locator('#welcome').waitFor({state:'visible'});
 };
 const read=async q=>{
  await ask(page,q);
  return page.locator('.answer').last().evaluate(el=>({
    lang:el.lang,sections:[...el.querySelectorAll('.segment')].map(s=>[s.dataset.id,s.querySelector('.tag').innerText,s.querySelector('p').innerText]),sources:[...el.querySelectorAll('.source')].map(a=>a.href)
  }));
 };
 for(const item of fixture){
  if(!item.prior)await clear();
  const actual=await read(item.question);
  const same=JSON.stringify(item.expectedIds)===JSON.stringify(actual.sections.map(p=>p[0]))&&JSON.stringify(item.sourceUrls.sort())===JSON.stringify(actual.sources.sort())&&actual.lang===(main.length<10?'zh-CN':'en');
  main.push({...item,actual,status:status(same)});
  if(!same)console.log('Review C',item.question,actual);
 }
 console.log('Browser C replay',pass(main)+'/20');
 for(const item of clock.rows){
  await clear();
  if(item.prior.includes('P05'))await read('When is breakfast served?');
  const result=await read(item.input);
  const part=result.sections.find(r=>r[0]===item.id);
  const same=part&&part[2]===item.actual&&!result.sections.some(p=>item.avoid.includes(p[0]));
  if(!same)console.log('Review clock',item.n,item.input,result.sections);
  extra.push({n:item.n,question:item.input,expected:item.actual,result,status:status(same)});
 }
 console.log('Browser clock integration',pass(extra)+'/'+extra.length);
 const context={P02:'When do I check out?',P03:'Can you hold my bags?',P09:'What time is the laundry room open?'};
 for(const item of natural.rows){
   await clear();
   if(item.context.length)await read(context[item.context[0]]);
   const result=await read(item.question);
   const text=result.sections.map(p=>p[2]).join(' ');
   const same=text===item.answer&&item.need.every(c=>text.includes(c))&&item.exclude.every(c=>!text.includes(c))&&JSON.stringify(result.sections.map(p=>p[0]))===JSON.stringify(item.actualIds);
   if(!same)console.log('Review variation',item.index,item.question,result.sections);
   variations.push({n:item.index,question:item.question,expected:item.answer,result,status:status(same)});
 }
 console.log('Browser variations',pass(variations)+'/'+variations.length);
});
const folder=process.argv.includes('--save')?'qa':'work/browser';
fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(folder+'/浏览器专项复验.json',JSON.stringify({meta,main,extra,variations},null,2)+'\n');
const lines=['# 2.0 实地版 · 独立题 C 组浏览器重放','','C 组沿用既有问法并按实地资料调整预期。在页面重新输入，记录每次真实答复，重复回归不计为新题。','本次运行时间为 '+meta.time+'（UTC），Chrome '+meta.browser+'。问答模块 SHA-256 为 '+meta.engine+'。','脚本核对命中条目、语言与参考链接。关键条件按下列原文另行阅读。',''];
for(const [i,r] of main.entries()){
 lines.push('## '+String(i+1).padStart(2,'0')+'　'+r.question,'',...(r.prior?['沿用上一轮主题。','']:[]),'**预期**　'+r.expected,'');
 for(const [id,label,text]of r.actual.sections)lines.push('**'+id+'　'+label+'**　'+text,'');
 for(const u of r.actual.sources)lines.push('[参考资料 · '+new URL(u).hostname+']('+u+')','');
 lines.push('**'+r.status+'**','');
}
fs.writeFileSync(folder+'/独立题C_浏览器复验.md',lines.join('\n')+'\n');
assert.equal(pass(main),20);assert.equal(pass(extra),clock.rows.length);assert.equal(pass(variations),natural.rows.length);

