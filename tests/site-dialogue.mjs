// Site-based conversations and provenance checks. No network or desk server needed.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {answer} from '../web/engine.mjs';
const read=file=>fs.readFileSync(new URL('../web/'+file,import.meta.url));
const digest=file=>createHash('sha256').update(read(file)).digest('hex');
const db=JSON.parse(read('guest32.json'));
const known=new Set(db.sources.map(s=>s.id));
assert.equal(known.size,8);
assert.equal(db.entries.length,37);
assert.equal(new Set(db.entries.map(e=>e.id)).size,db.entries.length);
for(const src of db.sources){
 assert.equal(new URL(src.url).protocol,'https:');
 for(const key of ['title','title_en','basis_zh','basis_en','publisher','publisher_en','date'])assert.ok(src[key],src.id+' '+key);
 assert.match(src.date,/^\d{4}-\d{2}-\d{2}$/);
 if(!src.id.startsWith('WH')){assert.equal(src.accessed,true);assert.equal(src.date,db.reviewed_on)}
}
for(const e of db.entries){
 assert.ok(e.source_ids.length&&e.source_ids.every(id=>known.has(id)),e.id);
 for(const key of ['topic','label_zh','label_en','answer_zh','answer_en'])assert.ok(e[key],e.id+' '+key);
 assert.ok(['hotel_listing','public_fact','local_tip','confirm'].includes(e.kind),e.id);
}
const wuhanDay=offset=>{
 const day=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',weekday:'short'}).format(new Date(Date.now()+offset*86400000));
 return ['Sat','Sun'].includes(day)?'10:30':'10:00';
};
const groups=[
 [
  ['早餐最晚到几点？','P05','10:00|10:30|单点|用餐地点'],
  ['周末十点一刻呢？','P05','10:15 在早餐时段内|10:30'],
  ['周五呢？','P05','10:15 不在早餐时段内|10:00'],
  ['那九点半呢？','P05','09:30 在早餐时段内'],
  ['十点零五呢','P05','10:05 不在早餐时段内'],
  ['哪儿吃','P05','地点|确认'],
  ['这个另收钱吗？','P06','是否含早|菜品'],
  ['有坚果过敏怎么办？','P07','过敏原|餐厅'],
  ['大智路站怎么走？','P15','地铁1号线|6号线|洞庭街73号']
 ],[
  ['When is breakfast served?','P05','7 to 10 am|10:30 am|à la carte'],
  ['10:15 on a weekday?','P05','10:15 am is outside breakfast hours'],
  ['And on Sunday at 10:25?','P05','10:25 am is within breakfast hours'],
  ['10:30?','P05','10:30 am is closing time'],
  ['What about Monday?','P05','10:30 am is outside breakfast hours'],
  ['09:45','P05','9:45 am is within breakfast hours'],
  ['Is it included?','P06','booking|priced by dish'],
  ['Where can I get a taxi?','P12','taxi|73 Dongting Street']
 ],[
  ['今天早餐几点收？','P05',wuhanDay(0)],
  ['那明天呢？','P05',wuhanDay(1)],
  ['后天呢？','P05',wuhanDay(2)],
  ['2026年12月19日的早餐时间？','P05','10:30'],
  ['2026年12月21日的早餐时间？','P05','10:00']
 ],[
  ['我明天带孩子入住可以吗？','P18','0至17岁|现有床铺'],
  ['要加钱吗？','P18','视房型|免费'],
  ['能否加一张床？','P18','确认房间容量'],
  ['孩子早餐怎么收费？','P06','餐价|所点菜品'],
  ['1岁半的宝宝能用婴儿床吗？','P18','超过1岁|请向酒店核实']
 ],[
  ['Can I bring a baby?','P18','free cot|1 or under'],
  ['How about a two-year-old in a crib?','P18','beyond age 1'],
  ['Can our child use the existing bed?','P18','0–17|existing beds'],
  ['What is the minimum age to check in?','P19','18|ID'],
  ['What about a service dog?','P20','directly with the hotel']
 ],[
  ['Can I leave my bags at reception after I check out?','P03','free|after check-out|No collection deadline'],
  ['What about retrieving them at nine pm?','P03','confirm whether a 9 pm pick-up|free'],
  ['Could I collect them the next day?','P03','Overnight storage is unconfirmed'],
  ['Do you have parking?','P14','Ctrip|Expedia'],
  ['Can I reserve a space?','P14','can’t reserve']
 ],[
  ['酒店附近怎么逛，有散步路线吗？','F01 P16','黎黄陂路|洞庭街|胜利街'],
  ['巴公房子站的风貌通在哪坐？','P22','小程序|100米'],
  ['能预约进去参观吗？','F08','2024年12月|当日开放范围'],
  ['需要门票吗？','F08','当前票价|未核实'],
  ['酒店的电话和地址是什么？','P17 F01','027-59325588|武汉市江岸区洞庭街73号']
 ],[
  ['Is the bistro open tonight?','P25','Le Marchand|current hours'],
  ['Can I book a table?','P25','reservations|hotel'],
  ['And the 1910 Bar?','P25','fourth floor'],
  ['Is this building on the official World Heritage list?','F05','tentative|2019|2021'],
  ['Who built the apartments?','F02','Russian tea merchants|1901|1910'],
  ['What date did the restored building open as a hotel?','F04','5 December 2024']
 ],[
  ['巴公房子建成年代和原来的用途是什么？','F02','公寓|1901|1910'],
  ['修缮时留下了什么？','F07','56万|10座木楼梯'],
  ['大巴公和小巴公的区别？','F06','兰陵路|黎黄陂路'],
  ['酒店是否有游泳池和健身房？','P24','24小时|无住客泳池'],
  ['房内可以点外卖吗？','MORE','没有说明'],
  ['酒店电话是多少？','P17','24小时|027-59325588']
 ],[
  ['What is the Chinese address for my driver?','F01','武汉市江岸区洞庭街73号'],
  ['Can I use the self-service laundry at 11 pm?','P09','can’t confirm access at 11 pm|extra charge'],
  ['Is an airport transfer provided?','P13','does not provide airport transfers'],
  ['May I get a business invoice?','MORE','couldn’t verify'],
  ['Can I get a late check-out?','P02','charge|noon'],
  ['Where is the Tea Road gallery?','F08','ground-floor courtyard']
 ]
];
const rows=[];
for(const [i,group] of groups.entries()){
 let prev=[];
 for(const [j,[question,expect,terms]] of group.entries()){
  const result=answer(question,db,prev);
  const ids=result.parts.map(p=>p.id),text=result.parts.map(p=>p.text).join(' ');
  const sources=[...new Set(result.parts.flatMap(p=>p.sources.map(s=>s.id)))];
  const required=terms.split('|'),needed=expect.split(' ');
  const pass=ids.length===needed.length&&needed.every(id=>ids.includes(id))&&required.every(s=>text.includes(s))&&
   !result.blocked&&result.lang===(/[\u4E00-\u9FFF]/.test(group[0][0])?'zh':'en')&&
   (expect==='MORE'||sources.length>0&&sources.every(id=>known.has(id)));
  if(!pass)console.log('Review',i+1,j+1,question,ids,text);
  rows.push({group:i+1,turn:j+1,question,expectedIds:needed,required,actualIds:ids,text,sources,status:pass?'通过':'未达标'});
  prev=result.context;
 }
}
const succeeded=rows.filter(r=>r.status==='通过').length;
console.log('Site dialogue turns',succeeded+'/'+rows.length,'in',groups.length,'groups.');
assert.equal(succeeded,rows.length);
if(process.argv.includes('--save')){
 fs.mkdirSync('qa',{recursive:true});
 const meta={time:new Date().toISOString(),runtime:process.version,engine:digest('engine.mjs'),data:digest('guest32.json'),sources:known.size,entries:db.entries.length,groups:groups.length};
 fs.writeFileSync('qa/实地资料与多轮问答.json',JSON.stringify({meta,rows},null,2)+'\n');
}
