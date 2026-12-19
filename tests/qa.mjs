// Standalone QA runner. Neither the app nor server imports files in tests/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {answer} from '../web/engine.mjs';
const db=JSON.parse(fs.readFileSync(new URL('../web/guest32.json',import.meta.url),'utf8'));
const input=fs.readFileSync(new URL('./guest32.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
const rows=input.map(s=>Array.from((s+',').matchAll(/(?:"((?:[^"]|"")*)"|([^,]*)),/g),m=>(m[1]??m[2]).replaceAll('""','"')));
const records=[];
let prev=[];
for(const [key,lang,topic,context,q,expect,expected,conditions] of rows){
 const result=answer(q,db,context?prev:[],lang);
 const ids=result.parts.map(p=>p.id);const need=expect.split('|');
 const required=conditions.split('|');
 const match=required.every(token=>result.parts.some(p=>p.text.includes(token)))&&result.parts.every(p=>p.sources.length>0&&p.sources.every(s=>s.url.startsWith('https://')))&&need.every(k=>ids.includes(k))&&result.lang===lang&&ids.every(id=>need.includes(id));
 const texts=result.parts.map(p=>p.text);const sources=[...new Set(result.parts.flatMap(p=>p.sources.map(s=>s.id)))];
 const labels=[...new Set(result.parts.map(p=>p.label))];
 records.push({key,lang,topic,context,question:q,expectedIds:need,expected,actualIds:ids,required,texts,labels,sources,match});
 prev=result.context;
 console.log(key,match?'OK':'REVIEW',expect,ids.join('|'),texts.join(' '));
}
console.log('Retrieval, language, facts and sources:',records.filter(r=>r.match).length+'/'+records.length);
assert.equal(records.length,20);
if(process.argv.includes('--save')){
 fs.mkdirSync('qa',{recursive:true});
 fs.writeFileSync('qa/开发20问.json',JSON.stringify({time:new Date().toISOString(),runtime:process.version,records},null,2)+'\n');
 const lines=['# 开发样本问答记录','','按开发 CSV 的原顺序逐项运行。存在上下文的题继承前一问的主题，其余题从空白状态开始。','沿用原开发样本问法。本版按公开来源改写预期，自动核对主题、语言、关键条件及出处是否存在。','','| 编号 | 问题 | 预期 | 实际回答 | 对应条目与来源 | 自动结果 |','|---|---|---|---|---|---|',...records.map(r=>'| '+[r.key,r.question,r.expected,r.texts.join('<br>'),r.actualIds.join(' + ')+' · '+[...r.labels,...r.sources].join(' / '),r.match?'通过':'未达标'].join(' | ')+' |')];
 fs.writeFileSync('qa/开发20问.md',lines.join('\n')+'\n');
}
if(records.some(r=>!r.match))process.exitCode=1;
