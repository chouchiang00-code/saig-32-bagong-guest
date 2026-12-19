// Regression cases describe the intended scope of a clock time. Production code never imports tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {answer} from '../web/engine.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../web/guest32.json',import.meta.url),'utf8'));
const cases=[
 ["I’m leaving at 7:45 am. Is breakfast open at 7, and where is it?","P05","7 am is within breakfast hours."],
 ["I have to leave at 10:45 am. What time is breakfast?","P05",null],
 ["My train is at 6:20 am. When does breakfast start?","P05",null],
 ["Can I grab breakfast at 7:15 am? I need to leave at 8:45 am.","P05","7:15 am is within breakfast hours."],
 ["I’m leaving at 7:45 am. Could I have breakfast at 6:30 am?","P05","6:30 am is outside breakfast hours."],
 ["My taxi is at 9 am and I need breakfast at 7:30 am.","P05","7:30 am is within breakfast hours."],
 ["Breakfast is available from 7 am to 10 am, right?","P05",null],
 ["Are you open for breakfast at 9 am or 10:30 am?","P05",null],
 ["Can I eat breakfast before 7 am?","P05",null],
 ["Is breakfast served at 10 am?","P05","At 10 am, weekday service ends"],
 ["I leave at 4:45 am for the airport. Is there breakfast?","P05",null,[],["P04"]],
 ["What about 9:30 am?","P05","9:30 am is within breakfast hours.",["P05"]],
 ["I have a meeting at 11:15 am. Is breakfast included in the price?","P06",null],
 ["My flight is at 11:20 pm. How late can I use the laundry?","P09",null,[],["P04"]],
 ["My flight leaves at 5:15 am. Can I run a dryer at 9:30 pm?","P09","can’t confirm access at 9:30 pm"],
 ["Is the laundry open at 10:15 pm?","P09","can’t confirm access at 10:15 pm"],
 ["I’m checking out at 11 am. Can I collect my bags at 9:15 pm?","P03","confirm whether a 9:15 pm pick-up"],
 ["My train leaves at 11 pm. Where do I pick up my bags?","P03",null,[],["P04"]],
 ["Can I have breakfast at 7:30 am and do laundry at 9:45 pm?","P09","can’t confirm access at 9:45 pm"],
 ["Can I have breakfast at 7:30 am and do laundry at 9:45 pm?","P05","7:30 am is within breakfast hours."],
 ["I arrive at 3 pm. When do I check out?","P02",null],
 ["I’m arriving at 11:25 pm. Is check-in still possible?","P04",null],
 ["我早上六点半出发，早餐几点开始？","P05",null],
 ["明天早上八点赶火车，六点四十五能吃早饭吗？","P05","06:45 不在早餐时段内。"],
 ["我九点半开会，七点一刻能吃早餐吗？","P05","07:15 在早餐时段内。"],
 ["早餐早上七点前有吗？","P05",null],
 ["我十点半退房，之前能吃到早饭吗？","P05",null],
 ["九点半飞机落地，早餐十一点还有吗？","P05","11:00 不在早餐时段内。"],
 ["早餐几点收餐？早上九点半还来得及吗？","P05","09:30 在早餐时段内。"],
 ["那九点一刻呢？","P05","09:15 在早餐时段内。",["P05"]],
 ["洗衣机能用到几点？我凌晨一点的飞机。","P09",null,[],["P04"]],
 ["明天上午六点开会，晚上九点半还能洗衣服吗？","P09","21:30 能否使用暂时无法确认。"],
 ["洗衣机在哪一层，晚上十点半还能用吗？","P09","22:30 能否使用暂时无法确认。"],
 ["上午十一点退房，晚上九点来取行李，行吗？","P03","21:00 能否取件尚未核实。"],
 ["下午三点到店，请问第二天退房几点？","P02",null],
 ["晚上十一点到酒店。酒店早餐几点开始？","P05",null],
 ["凌晨两点抵达酒店，还能办理入住吗？","P04",null],
 ["一早六点半离开，要问的是洗衣房开放时间。","P09",null],
 ["能在七点吃早饭，晚上九点半去烘干衣服吗？","P09","21:30 能否使用暂时无法确认。"],
 ["能在七点吃早饭，晚上九点半去烘干衣服吗？","P05","07:00 在早餐时段内。"],
 ["我两点到店，晚上九点洗衣。","P09","21:00 能否使用暂时无法确认。",[],["P04"]],
 ["十点半能用烘干机吗？","P09",null],
 ["早上八点寄存，晚上九点来取行李行吗？","P03","21:00 能否取件尚未核实。"],
 ["I’d like to leave my luggage at 10 am and pick it up at 9 pm.","P03","confirm whether a 9 pm pick-up"],
 ["Can I leave my bags until 9:15 pm?","P03","confirm whether a 9:15 pm pick-up"],
 ["I’ll be waiting for a taxi at 8:40 am, but when does breakfast end?","P05",null],
 ["Can we use the washer at 9:30 pm or 11 pm?","P09",null],
 ["晚上十一点到店，早餐七点半能吃到吗？","P05","07:30 在早餐时段内。"],
 ["周五十点一刻还吃得到早饭吗？","P05","10:15 不在早餐时段内。"],
 ["周日十点一刻还吃得到早饭吗？","P05","10:15 在早餐时段内。"],
 ["周末十点半还能吃早餐吗？","P05","10:30 正好结束"],
 ["早上十点十五分还有早餐吗？","P05","周末仍在供应"],
 ["周一早上六点半能吃到早饭吗？","P05","06:30 不在早餐时段内"],
 ["Is breakfast served at 10:15 am on a Wednesday?","P05","10:15 am is outside breakfast hours."],
 ["Is breakfast served at 10:15 on Saturday?","P05","10:15 am is within breakfast hours."],
 ["What about 10:15 am on Sunday?","P05","10:15 am is within breakfast hours.",["P05"]],
 ["How about 10:15 am on Friday?","P05","10:15 am is outside breakfast hours.",["P05"]],
 ["Is breakfast available at 10:30 am on a weekend?","P05","10:30 am is closing time."],
 ["Can I have breakfast at 10:15?","P05","weekday service has ended"],
 ["周六早餐几点结束？","P05","07:00–10:30"]
];
const rows=cases.map(([q,id,want,prior=[],unwanted=[]],i)=>{
 const result=answer(q,data,prior);
 const part=result.parts.find(p=>p.id===id);
 const base=data.entries.find(e=>e.id===id)['answer_'+result.lang];
 const ids=result.parts.map(p=>p.id);
 const got=part?.text||'';
 const pass=part&&(want===null?got===base:got.includes(want))&&!unwanted.some(x=>ids.includes(x));
 if(!pass)console.log('Review',i+1,q,id,ids,got);
 return {n:i+1,input:q,prior,id,expected:want??'只给资料表对应正文，不推断时刻',avoid:unwanted,ids,actual:got,status:pass?'通过':'未达标'};
});
console.log('Time scope checks',rows.filter(r=>r.status==='通过').length+'/'+rows.length);
if(process.argv.includes('--save')){
 const file=process.argv[process.argv.indexOf('--save')+1]||'qa/时间归属_新版复验.json';
 fs.writeFileSync(file,JSON.stringify({time:new Date().toISOString(),runtime:process.version,engine:createHash('sha256').update(fs.readFileSync(new URL('../web/engine.mjs',import.meta.url))).digest('hex'),rows},null,2)+'\n');
}
assert.ok(rows.every(r=>r.status==='通过'),'Check the cases above');

