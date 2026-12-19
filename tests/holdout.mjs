import fs from 'node:fs';
import assert from 'node:assert/strict';
import {answer} from '../web/engine.mjs';
const db=JSON.parse(fs.readFileSync(new URL('../web/guest32.json',import.meta.url),'utf8'));
const tests=JSON.parse(fs.readFileSync(new URL('./holdout.json',import.meta.url),'utf8'));
assert.equal(tests.length,20);
assert.equal(tests.filter(t=>t[0]==='en').length,10);
let prev=[];
const rows=tests.map(([lang,q,ids,expected,followup,required],index)=>{
 const result=answer(q,db,followup?prev:[],lang);const got=result.parts.map(p=>p.id);
 const match=required.every(token=>result.parts.some(p=>p.text.includes(token)))&&result.parts.every(p=>p.sources.length>0&&p.sources.every(s=>s.url.startsWith('https://')))&&lang===result.lang&&ids.length===got.length&&ids.every(id=>got.includes(id));
 const texts=result.parts.map(p=>p.text),sources=[...new Set(result.parts.flatMap(p=>p.sources.map(s=>s.id)))],labels=[...new Set(result.parts.map(p=>p.label))];
 console.log(index+1,match?'OK':'REVIEW',ids.join('+'),got.join('+'),q,'\n  ',texts.join(' '));
 prev=result.context;return {index:index+1,lang,question:q,followup:!!followup,expected,ids,required,got,match,texts,sources,labels};
});
console.log('Exact match',rows.filter(r=>r.match).length+'/20');
if(process.argv.includes('--save')){
 fs.mkdirSync('qa',{recursive:true});
 fs.writeFileSync('qa/扩展换问20题.json',JSON.stringify({time:new Date().toISOString(),runtime:process.version,rows},null,2)+'\n');
 const lines=['# 扩展换问记录','','本组题由开发者另拟，先写入 tests/holdout.json。带“追问”的题继承上一轮主题。','沿用原扩展问法，按新版公开资料重写预期。自动核对语言、主题、各题关键条件及出处是否存在。','','| 序号 | 问题 | 预期 | 实际回答 | 条目和资料 | 自动结果 |','|---|---|---|---|---|---|',...rows.map(r=>'| '+[r.index,(r.followup?'〔追问〕':'')+r.question,r.expected,r.texts.join('<br>'),r.got.join(' + ')+' · '+[...r.labels,...r.sources].join(' / '),r.match?'通过':'未达标'].join(' | ')+' |')];
 fs.writeFileSync('qa/扩展换问20题.md',lines.join('\n')+'\n');
}
if(rows.some(r=>!r.match))process.exitCode=1;
