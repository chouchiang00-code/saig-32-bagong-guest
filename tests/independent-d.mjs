// The expected responses are read by this test only. They are never public web assets.
import {withSite,navigate,ask} from './browser-tools.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const buf=rel=>readFileSync(new URL(rel,import.meta.url));
const sha=rel=>createHash('sha256').update(buf(rel)).digest('hex');
const fixture=JSON.parse(buf('./independent-d.json')),db=JSON.parse(buf('../web/guest32.json'));
const report={time:new Date().toISOString(),engine:sha('../web/engine.mjs'),fixture:sha('./independent-d.json'),rows:[]};
await withSite(async({browser,url,port})=>{
  const p=await navigate(browser,url+'/');
  report.browser=browser.version();report.port=port;
  for(const [i,[question,expected,terms,prior=false]] of fixture.entries()){
    if(i&&!prior){await p.click('#clear');await p.click('#ok');await p.waitForSelector('#welcome')}
    await ask(p,question);
    const bubble=p.locator('.answer').last(),more=bubble.locator('.foldSources');
    if(await more.count())await more.click();
    const actual=await bubble.evaluate(el=>({
      language:el.lang,
      topics:[...el.querySelectorAll('.segment')].map(x=>x.dataset.id),
      text:[...el.querySelectorAll('.segment p')].map(x=>x.innerText).join('\n'),
      sources:[...el.querySelectorAll('a.source')].filter(a=>a.getClientRects().length).map(a=>a.href)
    }));
    const urls=[...new Set(expected.flatMap(id=>db.entries.find(e=>e.id===id).source_ids.map(key=>db.sources.find(s=>s.id===key).url)))];
    const ok=actual.language===(i<10?'zh-CN':'en')&&expected.every(id=>actual.topics.includes(id))&&terms.every(t=>actual.text.toLowerCase().includes(t.toLowerCase()))&&urls.every(link=>actual.sources.includes(link));
    report.rows.push({question,expected,terms,prior,urls,actual,status:ok?'通过':'未达标'});
    if(!ok)console.log('Recheck',i+1,question,actual);
  }
});
const dir=process.argv.includes('--save')?'qa':'work/browser';
mkdirSync(dir,{recursive:true});
report.passed=report.rows.filter(r=>r.status==='通过').length;
writeFileSync(dir+'/独立D组复现.json',JSON.stringify(report,null,2)+'\n');
console.log('Set D, using visible source links',report.passed+'/'+report.rows.length);
assert.equal(report.rows.length,20);assert.equal(report.passed,20);
