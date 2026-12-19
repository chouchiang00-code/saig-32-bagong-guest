// Paraphrases, independent vs incidental intentions, and short follow-ups.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {answer} from '../web/engine.mjs';
const db=JSON.parse(fs.readFileSync(new URL('../web/guest32.json',import.meta.url),'utf8'));
const tests=[
 ["可以中午先寄存箱子，下午三点再办入住吗？","P03 P01",["未注明最晚取件时间","免费","15:00","无法保证"]],
 ["我先存包，之后还能回来办理入住吗？","P03 P01",["未注明最晚取件时间","免费","15:00","无法保证"]],
 ["能不能先办入住，然后寄放行李？","P01 P03",["15:00","无法保证","未注明最晚取件时间","免费"]],
 ["行李能先放前台吗？我想提前拿房。","P03 P01",["未注明最晚取件时间","免费","15:00","无法保证"]],
 ["想先退房，再把行李留到傍晚。","P02 P03",["12:00","费用","未注明最晚取件时间","免费"]],
 ["可以先在前台寄存行李，下午再办退房吗？","P03 P02",["未注明最晚取件时间","免费","12:00","费用"]],
 ["Can I drop my bags now and then check in at 3 pm?","P03 P01",["No collection deadline","free","3 pm","guaranteed"]],
 ["Could I check out at noon and leave my bags here for an hour?","P02 P03",["noon","charge","No collection deadline","free"]],
 ["Could you hold my luggage before I check in?","P03",["No collection deadline","free"]],
 ["What about after I check out?","P03",["No collection deadline","free"],["P03"]],
 ["办理入住前能暂放行李吗？","P03",["未注明最晚取件时间","免费"]],
 ["离店以后还可以取包吗？","P03",["未注明最晚取件时间","免费"]],
 ["Would I have to pay extra if I kept the room until 3 pm?","P02",["noon","charge"]],
 ["Is there a fee for keeping our room past 1 pm?","P02",["noon","charge"]],
 ["Could we hang on to our room till the afternoon?","P02",["noon","charge"]],
 ["Could I stay in my room a little longer?","P02",["noon","charge"]],
 ["能把房间用到下午三点吗，会加钱吗？","P02",["12:00","费用"]],
 ["我想多待两小时，延迟离店需要付费吗？","P02",["12:00","费用"]],
 ["Is there a dryer, and will I still have access at 10:30 pm?","P09",["extra charge","dryers","10:30 pm","can’t confirm"]],
 ["Does the laundrette have a washer? Can I still get in at 10:05 pm?","P09",["extra charge","dryers","10:05 pm","can’t confirm"]],
 ["Will I still be able to use it at 9:40 pm?","P09",["extra charge","dryers","9:40 pm","can’t confirm"],["P09"]],
 ["洗衣房几楼？夜里十点一刻还进得去吗？","P09",["收费洗衣","烘干机","22:15","无法确认"]],
 ["晚上九点四十还能进去吗？","P09",["收费洗衣","烘干机","21:40","无法确认"],["P09"]],
 ["Is there a dryer? I’m leaving at 10:30 pm.","P09",["extra charge","dryers"],[],["10:30 pm"]],
 ["之前是公寓吗？开业时间呢？","F02 F04",["1910","2024年12月5日","俄国茶商"]],
 ["谁建造了巴公房子，酒店又是在何时开业的？","F02 F04",["1910","2024年12月5日","公寓"]],
 ["Who built it and when did it open as a hotel?","F02 F04",["1910","5 December 2024","apartment"]],
 ["When was it built, and when was it converted into a hotel?","F02 F04",["1910","5 December 2024"]],
 ["When did it open as a hotel?","F04",["1910","5 December 2024"]],
 ["那这栋楼什么时候建成的？","F02",["1910","茶商"],["P03"]],
 ["那早饭在哪吃？","P05",["07:00","用餐地点"],["P03"]],
 ["How much would a room cost tonight?","RATE",["live rates"],["P03"]],
 ["Do you have a washer? What time is the last bus?","P09 P15",["extra charge","dryers","last trains"]],
 ["Will the hotel hold my room if I arrive after midnight?","P04",["24 hours","held"]],
 ["退了房还能放箱子吗？","P03",["未注明最晚取件时间","免费"],["P02"]],
 ["Could I book an early check-in and leave a suitcase with you?","P01 P03",["3 pm","guaranteed","No collection deadline","free"]],
 ["上午十点就到，能拿房了吗？不行的话有没有地方寄存行李？","P01 P03",["15:00","无法保证","未注明最晚取件时间","免费"]],
 ["早晨八点抵达，能拿到房卡吗？如果还不行，箱子能寄放吗？","P01 P03",["15:00","无法保证","未注明最晚取件时间","免费"]],
 ["我能进房了么？还不能的话，可以先把箱子放一下吗？","P01 P03",["15:00","无法保证","未注明最晚取件时间","免费"]],
 ["请问现在可以领钥匙吗？如果不方便，我能先存个包吗？","P01 P03",["15:00","无法保证","未注明最晚取件时间","免费"]],
 ["Can we get into our room early? If not, can we store our suitcases?","P01 P03",["3 pm","guaranteed","No collection deadline","free"]],
 ["Is the room ready? If not, could you hold my bags?","P01 P03",["3 pm","guaranteed","No collection deadline","free"]],
 ["Could I pick up my room key? Otherwise, where can I leave my suitcase?","P01 P03",["3 pm","guaranteed","No collection deadline","free"]],
 ["Can we get our keys now, or should we leave the bags with you?","P01 P03",["3 pm","guaranteed","No collection deadline","free"]],
 ["办理入住以前可以寄存我的背包吗？","P03",["未注明最晚取件时间","免费"]],
 ["拿到房卡之前能把箱子先放这里吗？","P03",["未注明最晚取件时间","免费"]],
 ["Could I drop my bags off before getting into my room?","P03",["No collection deadline","free"]],
 ["Can I leave my backpack here before I get my room keys?","P03",["No collection deadline","free"]],
 ["We're checking out this morning. Is there somewhere to store two suitcases for free?","P03",["No collection deadline","free"]],
 ["How about picking them up at 9 pm?","P03",["No collection deadline","free","9 pm","confirm"],["P03"]],
 ["Would collecting them at 8:45 pm be too late?","P03",["No collection deadline","free","8:45 pm","confirm"],["P03"]],
 ["Could I retrieve it at nine pm?","P03",["No collection deadline","free","9 pm","confirm"],["P03"]],
 ["If I retrieved my suitcase at 9:30 pm, would that work?","P03",["No collection deadline","free","9:30 pm","confirm"]],
 ["What about picking it up at 9 tonight?","P03",["No collection deadline","free","9 pm","confirm"],["P03"]],
 ["Can I get them back at 9 in the evening?","P03",["No collection deadline","free","9 pm","confirm"],["P03"]],
 ["Would picking them up at 7 pm be okay?","P03",["No collection deadline","free","7 pm","confirm"],["P03"],["guaranteed"]],
 ["What about retrieving them tomorrow morning?","P03",["No collection deadline","free","Overnight storage is unconfirmed"],["P03"]],
 ["我晚上九点半再去拿回来呢？","P03",["未注明最晚取件时间","免费","21:30","尚未核实"],["P03"]],
 ["晚上九点去领可以吗？","P03",["未注明最晚取件时间","免费","21:00","尚未核实"],["P03"]],
 ["What date did the restored building open as a hotel?","F04",["1910","5 December 2024"]],
 ["In which year did the renovated building become a hotel?","F04",["1910","5 December 2024"]],
 ["What day did the hotel open after restoration?","F04",["1910","5 December 2024"]],
 ["这座楼修缮后具体是什么时候作为酒店开业的？","F04",["1910","2024年12月5日"]],
 ["翻修后的酒店是什么时候开张的？","F04",["1910","2024年12月5日"]],
 ["What was restored, and when did the hotel open?","F04 F07",["5 December 2024","560,000"]],
 ["How was it restored before it opened as a hotel?","F04 F07",["5 December 2024","560,000"]],
 ["修缮时保留了哪些东西，酒店是哪年开业的？","F04 F07",["2024年12月5日","木楼梯"]],
 ["What was restored?","F07",["560,000","ten original wooden staircases"]],
 ["酒店的电话和地址是什么？","P17 F01",["027-59325588","洞庭街73号"]],
 ["How can I reach the hotel by phone?","P17",["027-59325588","24 hours"]],
 ["Does the hotel welcome guests from overseas?","P19",["18","all countries"]],
 ["巴公房子和武汉风貌巴公邸酒店是什么关系？","F11",["Hotel Banov Townscape Wuhan","老楼"]],
 ["Is Bagong House the same place as Hotel Banov Townscape Wuhan?","F11",["武汉风貌巴公邸酒店"]],
 ["巴公小酒馆和 1910 Bar 在哪儿？","P25",["小巴公中庭","四楼"]],
 ["Where are Le Marchand and 1910 Bar?","P25",["Xiao Bagong","fourth floor"]],
 ["What time can I visit the Tea Road exhibition if I’m not a guest?","F08",["Da Bagong","December 2024","booking"]],
 ["Can I smoke in my room?","P11",["smoke-free"]],
 ["酒店能安排叫醒服务吗？","P11",["叫醒","无法代为设置"]],
 ["房内允许办派对和商拍吗？","P23",["不接受","商业拍摄"]],
 ["我可以带狗吗？","P20",["不可携带宠物"]],
 ["Is the gym open all day? Is there a pool?","P24",["24-hour gym","no guest pool"]],
 ["有停车场吗，是否免费？","P14",["携程","Expedia","确认"]],
 ["酒店对未满18岁的客人有何要求？","P19",["年满18岁"]],
 ["Please let me know how to get to the Tea Road gallery.","F08",["ground-floor","Da Bagong"]],
 ["收费洗衣有烘干机吗？","P09",["收费","烘干机","未核实"]],
 ["Do you have a shuttle to Tianhe Airport?","P13",["does not provide airport transfers"]],
 ["Can you arrange a wake-up call?","P11",["cannot set a wake-up call"]],
 ["Can I visit without booking a room?","F08",["guests only","access"]]
];
let fail=0;
const rows=tests.map(([q,ids,need,context=[],exclude=[]],index)=>{
 const result=answer(q,db,context);const data=result.parts.map(p=>p.text).join(' ');const got=result.parts.map(p=>p.id);
 const intended=ids.split(' ');
 const exact=got.length===intended.length&&intended.every(k=>got.includes(k));
 const good=exact&&need.every(t=>data.includes(t))&&exclude.every(t=>!data.includes(t))
    &&(!intended.includes('F04')||(data.match(/\b1910\b/g)||[]).length===1);
 if(!good){fail++;console.log('Review',index+1,q,got.join(' '),data)}
 return {index:index+1,question:q,context,expectedIds:intended,need,exclude,actualIds:got,answer:data,sources:[...new Set(result.parts.flatMap(p=>p.sources.map(s=>s.id)))],status:good?'通过':'未达标'};
});
console.log('Natural variation checks',tests.length-fail+'/'+tests.length);
if(process.argv.includes('--save')){
 const dest=process.argv[process.argv.indexOf('--save')+1]||'qa/复合问法与追问.json';
 fs.writeFileSync(dest,JSON.stringify({time:new Date().toISOString(),runtime:process.version,engine:createHash('sha256').update(fs.readFileSync(new URL('../web/engine.mjs',import.meta.url))).digest('hex'),rows},null,2)+'\n');
}
assert.equal(fail,0);

