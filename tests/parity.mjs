// Independent bilingual consistency checks on the active knowledge base.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {answer} from '../web/engine.mjs';
const db=JSON.parse(fs.readFileSync(new URL('../web/guest32.json',import.meta.url),'utf8'));
const pairs=[
 ["P01","能否提早入住？","Can I check in early?",["15:00","提前","无法保证"],["3 pm","Early","guaranteed"]],
 ["P02","退房最晚几点？","When do I need to check out?",["12:00","延迟","费用"],["noon","late check-out","charge"]],
 ["P03","行李寄存怎么取？","How do I collect my luggage?",["免费","未注明最晚取件","过夜","贵重"],["free","No collection deadline","overnight","valuables"]],
 ["P04","凌晨到店如何保留房间？","What if I arrive after midnight?",["24小时","提前","前台"],["24 hours","beforehand","front desk"]],
 ["P05","哪儿吃早餐，几点？","Where and when is breakfast served?",["07:00","10:00","10:30","单点","用餐地点"],["7 to 10 am","10:30 am","à la carte","ask the hotel"]],
 ["P06","房费含早吗？","Is breakfast included in my rate?",["房价方案","按所点菜品","确认"],["booking","priced by dish","hotel"]],
 ["P07","餐食有过敏原吗？","Can you guarantee gluten-free food?",["过敏原","备餐方式","不能保证"],["ingredients","preparation","can’t be ruled out"]],
 ["P08","房间无线网收费吗？","Is the in-room Wi-Fi free?",["免费","密码","前台"],["free","password","front desk"]],
 ["P09","洗衣房开到几点？","When is the laundry room open?",["收费","自助洗衣房","烘干机","未核实"],["charge","self-service","dryers","check"]],
 ["P10","无障碍路线怎么走？","Is there wheelchair access?",["携程","Expedia","核实","电梯"],["Ctrip","Expedia","confirm","lift"]],
 ["P11","还要两条毛巾。","Could I have some extra towels?",["酒店","确认","费用"],["hotel","availability","charges"]],
 ["P12","需要帮忙叫车。","Could you help arrange a taxi?",["叫车","上下车点","车费","用时"],["taxi","pick-up","fares","travel times"]],
 ["P13","有机场班车吗？","Is there an airport shuttle?",["不提供机场接送","火车站","未核实"],["does not provide airport transfers","railway station","unconfirmed"]],
 ["P14","能预订车位吗？","Can you reserve parking?",["停车场","收费","确认","Expedia"],["parking","costs","ask","Expedia"]],
 ["P15","怎么查地铁末班车？","How can I check the last metro?",["大智路","1号线","6号线","末班车"],["Dazhi Road","Line 1 or 6","last trains"]],
 ["P16","有街区地图吗？","Do you have a local map?",["散步","黎黄陂路","胜利街"],["walk","Lihuangpi","Shengli"]],
 ["F01","巴公房子周边有哪些街？","Which streets are nearby?",["江岸区","鄱阳街","洞庭街"],["Jiang’an","Poyang","Dongting"]],
 ["F02","谁建的这栋楼？","Who built this place?",["巴诺夫兄弟","1901","1910","公寓"],["brothers","1901","1910","apartment"]],
 ["F03","建筑的外观特色是什么？","What is special about the architecture?",["三角形","红砖","拱券"],["triangular","red brick","arches"]],
 ["F04","酒店何时开业？","When did it open as a hotel?",["1910","2024年12月5日"],["1910","5 December 2024"]],
 ["F05","它是世界遗产吗？","Is it a UNESCO World Heritage site?",["2019","预备名单","2021"],["2019","tentative","2021"]],
 ["F06","小巴公靠哪条路？","Which side is Xiao Bagong on?",["兰陵路","黎黄陂路"],["Lanling","Lihuangpi"]],
 ["F07","当时如何修缮？","What was restored?",["56万","10座"],["560,000","ten"]],
 ["F08","展览馆能参观吗？","Can I visit the exhibition?",["2024年12月","一楼","预约","核实"],["December 2024","ground-floor","reservation","check"]],
 ["F09","酒店有多少间客房？","How many rooms are there?",["45间","170","核实"],["45 rooms","170","front desk"]],
 ["P17","酒店前台的电话号码是多少？","What is the phone number of the hotel?",["027-59325588","24小时"],["027-59325588","24 hours"]],
 ["P18","带小孩入住可以申请婴儿床吗？","Are cots available for a baby?",["0至17岁","1岁","现有床铺","免费","视房型"],["0–17","existing beds","free cot","1 or under","room type"]],
 ["P19","国际旅客的入住年龄要求是？","What is the minimum age for the lead guest?",["18岁","各国家","证件"],["18","countries","ID"]],
 ["P20","可以携带宠物入住吗？","Can I bring my dog?",["不可携带","服务型动物","核实"],["not allowed","service animals","confirm"]],
 ["P21","押金何时退还？","How do you return the deposit?",["押金","退房当日","原路退还"],["deposit","check-out day","original payment method"]],
 ["P22","风貌通环游小巴在哪里下车？","Where does the sightseeing minibus stop?",["风貌通","100米","黎黄陂路"],["Fengmaotong","100 metres","Lihuangpi"]],
 ["P23","客房可以用作婚房或派对吗？","Can I use a guest room for a party?",["不接受","婚房","派对","会议厅"],["cannot","weddings","parties","meeting"]],
 ["P24","有健身房和泳池吗？","Does the hotel have a gym and pool?",["24小时","无住客泳池","四楼"],["24-hour gym","no guest pool","fourth floor"]],
 ["P25","巴公小酒馆和1910 Bar在哪儿？","Where are Le Marchand and 1910 Bar?",["Le Marchand","小巴公中庭","四楼"],["Le Marchand","Xiao Bagong","fourth floor"]],
 ["RATE","今晚房价多少？","How much is a room tonight?",["实时房价","空房","取消"],["live rates","availability","cancellation"]],
 ["F10","想拍外景，推荐哪个机位？","Where can I take a photo of the building?",["黎黄陂路","穹顶","占道"],["Lihuangpi","dome","walkway"]],
 ["F11","巴公房子和巴公邸酒店什么关系？","Is Bagong House the same place as Hotel Banov Townscape Wuhan?",["武汉风貌巴公邸酒店","Hotel Banov Townscape Wuhan"],["武汉风貌巴公邸酒店","Hotel Banov Townscape Wuhan"]]
];
assert.equal(pairs.length,db.entries.length);
const records=pairs.map(([id,qz,qe,tz,te])=>{
 const az=answer(qz,db),ae=answer(qe,db);
 assert.equal(az.lang,'zh');assert.equal(ae.lang,'en');
 const zh=az.parts.find(t=>t.id===id),en=ae.parts.find(t=>t.id===id);
 assert.ok(zh&&en,id+' missing: '+az.parts.map(t=>t.id)+' / '+ae.parts.map(t=>t.id));
 for(const t of tz)assert.ok(zh.text.includes(t),id+' '+t+' '+zh.text);
 for(const t of te)assert.ok(en.text.includes(t),id+' '+t+' '+en.text);
 assert.ok(zh.sources.length&&en.sources.length);
 assert.deepEqual(zh.sources,en.sources);
 assert.equal(zh.text,en.zh.text,id+' translated body');
 assert.equal(en.text,zh.en.text,id+' translated body');
 assert.deepEqual(az.parts.map(part=>part.id),[id],id+' Chinese precision');
 assert.deepEqual(ae.parts.map(part=>part.id),[id],id+' English precision');
 for(const s of zh.sources)assert.ok(s.title&&s.title_en&&s.publisher&&s.publisher_en&&s.url.startsWith('https://')&&s.date);
 assert.deepEqual(zh.sources.map(s=>s.id),db.entries.find(item=>item.id===id).source_ids);
 return {id,zh:qz,en:qe,actualZh:zh.text,actualEn:en.text,expectedZh:tz,expectedEn:te,sources:zh.sources.map(s=>s.id),status:'通过'};
});
if(process.argv.includes('--save')){
 fs.mkdirSync('qa',{recursive:true});
 fs.writeFileSync('qa/双语一致性.json',JSON.stringify({time:new Date().toISOString(),runtime:process.version,records},null,2)+'\n');
}
console.log('PASS',records.length,'paired topics,',2*records.length,'free-text inputs');

