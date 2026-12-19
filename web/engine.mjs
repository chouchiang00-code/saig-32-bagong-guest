// Deterministic, bilingual retrieval over guest32.json. No development questions are consumed.
import {looksSensitive} from './privacy.mjs';
const corrections = [
  'sightseeing','telephone','stroller','deposit','exhibition','gymnasium','photography',
  'breakfast','luggage','baggage','suitcase','laundry','laundrette','internet','restaurant','courtyard',
  'vegetarian','allergenic','allergic','allergies','gluten','wheelchair','elevator','accessible','towels',
  'pillows','blankets','amenities','shuttle','airport','station','parking','subway','metro','neighborhood',
  'neighbourhood','historical','history','architecture','restoration','renovation','originally','building',
  'apartments','heritage','reception','passport','checkout','checkin','built','opening','laundromat','facilities'
];
function near(a,b) {
  if(a===b)return 0;
  if(Math.abs(a.length-b.length)>2)return 99;
  const d=Array.from({length:a.length+1},(_,i)=>[i]);
  d[0]=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    const equal=a[i-1]===b[j-1];
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(!equal));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}

function correct(word){
  if(corrections.includes(word)||['guests','weekdays','weekends','singles','pictures','mornings','monday','tuesday','wednesday','thursday','friday','saturday','sunday','service','meetings','collect','checking','checked','building','parks','built','rooms','cooking','suites','hotels','booking','workers','original','lifted','means','places','build','train','newer'].includes(word))return word;

  let best=word,dist=3;
  for(const other of corrections) {
    if(other[0]!==word[0]||Math.abs(word.length-other.length)>2)continue;
    const n=near(word,other);
    if(n<dist && n<=(other.length>=9?2:1)){best=other;dist=n}
  }

  return best;
}
export function language(text,preference='zh'){
  const zh=(text.match(/\p{Script=Han}/gu)||[]).length;
  const en=(text.match(/[a-z]{2,}/gi)||[]).length;
  if(zh===0)return en?'en':preference;
  if(en>=5 && en>zh && !/[吗呢么哪几]/.test(text))return 'en';
  return 'zh';
}
const spelledHours='zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
function normalize(raw){
  return raw.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—−-]/g,' ')
    .replace(/(\d{1,2})\.(\d{2})(?=\s*[ap]\.?m)/g,'$1:$2').replace(/a\.\s*m\.?/g,'am').replace(/p\.\s*m\.?/g,'pm')
    .replace(/\b(\d{1,2})\s+(?:fifteen|thirty|forty five)\s*(am|pm)\b/g,(_,h,p)=>h+':'+(_.includes('fifteen')?'15':_.includes('thirty')?'30':'45')+' '+p)
    .replace(/\bwi\s*f[iy]\b/g,'wifi').replace(/\b(?:chek|chekc|chec|checkk|chck)\s*(in|out)\b/g,'check $1')
    .replace(/\b(?:brekkie|brekky|brekki|breaky|bfast|brkfst)\b/g,'breakfast')
    // Normalize inflections before fuzzy spelling. The same form is reused for
    // intent, clock ownership and questions about collection, including pronouns.
    .replace(/\b(?:picking|picked|picks)\b/g,'pick')
    .replace(/\b(?:collecting|collected|collects|collection)\b/g,'collect')
    .replace(/\b(?:retrieving|retrieved|retrieves|retrieval|fetching|fetch|fetched)\b/g,'retrieve')
    .replace(/\b(?:get|got|getting|take|taking) (them|it) back\b/g,'retrieve $1')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?=\s+(?:o'clock\s+)?(?:am|pm|tonight|in the (?:morning|evening|afternoon))\b)/g,w=>String(spelledHours.indexOf(w)))
    .replace(/\b(\d{1,2}(?::\d\d)?)\s+(?:o'clock\s+)?(?:tonight|this evening|in the (?:evening|afternoon))\b/g,'$1 pm')
    .replace(/\b(\d{1,2}(?::\d\d)?)\s+(?:o'clock\s+)?in the morning\b/g,'$1 am')
    .replace(/\bo'clock (?=am|pm)/g,'')
    .replace(/\b[a-z]{5,17}\b/g,correct)
    .replace(/早歺|早参|早歺|早餐饭|早点儿/g,'早餐').replace(/行李箱子|行理箱|行李厢|行里箱/g,'行李箱')
    .replace(/禮拜/g,'礼拜').replace(/週/g,'周').replace(/預約/g,'预约').replace(/電話/g,'电话').replace(/櫃檯/g,'前台').replace(/無障礙/g,'无障碍').replace(/網路|網絡/g,'网络').replace(/幾點/g,'几点').replace(/飯/g,'饭').replace(/車/g,'车').replace(/間/g,'间').replace(/圖/g,'图').replace(/樓/g,'楼').replace(/歷史/g,'历史').replace(/錢/g,'钱').replace(/\s+/g,' ').trim();
}
const zhNumber=s=>{if(/^\d+$/.test(s))return +s;const ns='零一二三四五六七八九';
 s=s.replace(/两/g,'二').replace(/〇/g,'零');
 if(s.includes('十')){const [a,b]=s.split('十');return (a?ns.indexOf(a):1)*10+(b?ns.indexOf(b):0)}
 return +[...s].map(c=>ns.indexOf(c)).join('');
};
// Assign a clock to a service only inside a clear clause. A train, an appointment
// or a second time can make a clock ambiguous. In that case show the policy alone.
const clockToken=/(凌晨|早上|早晨|上午|中午|下午|傍晚|晚上|夜里|夜间|深夜|晚|早)?\s*([零一二三四五六七八九两十〇]{1,3}|\d{1,2})\s*(?:(?:点钟?|時|时|:)\s*(半|一刻|三刻|\d{1,2}|[零〇一二三四五六七八九十]{1,3})?\s*(?:分)?\s*(am|pm)?|(am|pm)\b)/gu;
function clockValue(token,clause){
  let hour=zhNumber(token[2]);
  const minute=({'半':30,'一刻':15,'三刻':45})[token[3]]??(token[3]?zhNumber(token[3]):0);
  if(hour>23||minute>59||minute<0)return null;
  const half=token[4]||token[5],prefix=token[1]||'';
  if(half&&(hour>12||hour===0))return null;
  if(hour<12&&(half==='pm'||/下午|晚上|夜|傍晚|晚|中午/.test(prefix)||/at night|in the evening|in the afternoon/.test(clause)))hour+=12;
  if(hour===12&&(half==='am'||prefix==='凌晨'))hour=0;
  return hour*60+minute;
}
// A request to use the room longer refers to departure even without "check-out".
// The temporal complement keeps "hold my room for my arrival" distinct.
const extendStay=/(?:把)?房间.{0,4}(?:用到|待到|留到|住到|多用|多待)|多住.{0,5}(?:小时|一会)|多待.{0,4}小时|延[长迟].{0,3}(?:离店|退房)|续到下午|住到下午|\b(?:(?:keep|kept|keeping|use|used|using|have|had|hold on to|hang on to|retain|stay(?:ed|ing)? in|occupy) (?:(?:my|our|the|this) )?room|stay(?:ed|ing)?)(?: (?:a little|a bit|a while|for a little))? (?:till|until|through|past|longer|later|for another|for (?:an|a few|two) (?:extra )?hours?|after (?:noon|midday)|beyond|into the afternoon)\b/;
// A temporal adjunct ("before check-in") qualifies storage. Coordinated booking
// actions ("drop my bag, then check in") need their own policy in the same reply.
function bookingRequests(q){
  const action=q
    .replace(/(?:办理|办)?(?:入住|退房|离店|拿(?:到)?房卡?|进房间?|领(?:取)?钥匙)(?:之|以)?[前后]|(?:退完房|退了房|办完入住)(?:之|以)?后/g,' ')
    .replace(/\b(?:before|after|prior to|until|till|once|while waiting for) (?:i |we |us |i've |we've )?(?:get(?:ting)? (?:into )?|receiv(?:e|ing) |pick(?:ing)? up )?(?:my |our |the |a )?(?:room(?: keys?| key cards?)?|keys?|key cards?)(?: (?:is|to be) ready)?\b/g,' ')
    .replace(/\b(?:we're|we are|i'm|i am|we've|i've|we have|i have) (?:already |just )?check(?:ing|ed) ?out\b/g,' ')
    .replace(/\b(?:before|after|prior to|following|ahead of|upon|once|when|until|till) (?:(?:i|we|us|my|our|the|you|i've|we've|i have|we have) )?(?:have )?check(?:ing|ed)? ?(?:in|out)\b/g,' ');
  // Decide within the booking clause, so a separate "can I get my keys?"
  // survives even when the next sentence asks about storage as a fallback.
  const roomQuestion=action.split(/[，。！？,?!;.；\n]+/u).some(c=>
    /(?:能|可不可以|行吗|方便|可否|几点|什么时候|现在|可不|已经|最早|何时|几时|想|吗|么|能否)|\b(?:can|may|could|would|will|is|are|when|what|possible|ready|early|now)\b/.test(c)&&
    /入住|开房|进房|进屋|拿(?:到)?(?:房(?:间|卡)?|钥匙)|领(?:取)?(?:房卡|钥匙)|房间.{0,5}(?:好了|准备好|开给)|\b(?:(?:get(?:ting)? (?:into )?|receiv(?:e|ing) |pick up |collect |access (?:to )?)(?:my |our |the |a )?(?:room(?: keys?| key cards?)?|keys?|key cards?)|room (?:be )?ready|room is ready)\b/.test(c)
  );
  return {
    arrive:roomQuestion||/(?:提前|先|再|回来|准备|想|可以|能否|之后|办理|几点|下午|到时|然后|随后|接着|回来后|按时).{0,6}(?:入住|拿房|进房|拿到房卡)|(?:办|办理)入住|(?:点|半|刻|分|[0-9])\s*(?:再|来)?入住|\b(?:check(?:ing)? ?in|pick up (?:my|our) (?:keys?|key cards?)|get (?:my|our) room)\b/.test(action),
    depart:/先.{0,3}(?:退房|离店|交房)\s*[,，]?(?:再|随后|接着|然后|之后)|(?:再|提前|办理|之后|然后|下午|晚点|晚|延迟|希望|想|可以|能否|几点).{0,5}(?:退房|离店|交房)|(?:办|办理)退房|(?:点|半|分|[0-9])\s*(?:再|来)?退房|\b(?:check(?:ing)? ?out|vacate|late departure)\b/.test(action)||extendStay.test(action)
  };
}
const ownClock={
 P01:/入住|到店|抵达酒店|到酒店|晚到|拿房|进房|保留房|留房|赶到|到达|才能到|才到|(?:点|半|分|刻|\d)\s*(?:抵达|到(?:了|呢|呀|的|吗|$))|\b(?:arriv\w*|get(?:ting)? (?:in|there)|reach(?:ing)? (?:the )?hotel|check(?:ing|ed)? ?in|room (?:ready|held))\b/,
 P02:/退房|离店|晚退|延退|交房|还房卡|\b(?:check(?:ing|ed)? ?out|vacate|keep (?:the |my |our )?room|late departure|stay (?:until|till))\b/,
 P03:/行李|箱子|寄存|取包|取回|拿回来?|凭牌|取件|寄物|存包|领取|\b(?:bags?|baggage|luggage|suitcases?|backpacks?|pick (?:them |it )?up|collect|retrieve|claim ticket)\b/,
 P05:/早餐|早饭|早膳|开餐|收餐|吃饭|用餐|早上.{0,5}吃|早点(?![到来入住走退离去拿办赶出进抵起还存跑路回送开领])|\b(?:breakfast|morning meal|dining (?:room|hall)|last seating)\b/,
 P09:/洗衣|烘干|干衣|自助洗|晾衣|洗.*衣服|衣服.*洗|laundr|launder|washers?|washing machine|dryers?|tumble dry|(?:wash|dry).{0,12}clothes/
};
const contextualClock={
 P01:/早到|晚到|到店|到达|入住|\b(?:arrive|early|late)\b/,
 P02:/退|多住|晚点|\b(?:leave|later|longer|stay)\b/,
 P03:/取|领|拿|放到|存到|留到|过夜|\b(?:collect|pick up|hold|keep|leave|storage|retrieve|until|till)\b/,
 P05:/吃|餐|来得及|赶得上|开门|供应|收餐|开餐|到店用餐|还有吗|可以吗|\b(?:eat|served|food|last seating)\b/,
 P09:/洗|烘|还能用|开放|开着|还能进|进得去|能不能进|能进去|可用|\b(?:use (?:it|them|one)|dry|wash|access|open|available|enter|get in|get inside|still work|still use)\b/
};
function clockScope(q,prev){
 const assigned=Object.create(null);
 let hasTime=false,active=prev.filter(id=>id in ownClock);
 const sections=q.split(/[，。！？,?!;.；\n]+|\b(?:and|but|then|whereas|while|although|because|so)\b|然后|接着|不过|但是|还要|再去(?!取|拿|领|收)/gu);
 for(const part of sections){
   const clause=part.trim();if(!clause)continue;
   const tokens=[...clause.matchAll(clockToken)];
   hasTime ||= tokens.length>0;
   const explicit=Object.keys(ownClock).filter(id=>ownClock[id].test(clause));
   if(extendStay.test(clause)&&!explicit.includes('P02'))explicit.push('P02');
   if(active.length===1&&active[0]==='P09'&&explicit.length===1&&explicit[0]==='P01'
      &&/\bget in\b/.test(clause)&&!/room|hotel|arriv|check ?in/.test(clause))explicit.length=0;
   if(explicit.length)active=explicit;
   if(tokens.length!==1||active.length!==1)continue;
   const id=active[0],token=tokens[0],time=clockValue(token,clause);
   if(time===null)continue;
   // A bare '两点' could be either morning or afternoon. Avoid a midnight warning
   // or a laundry opening verdict until the 12/24-hour distinction is explicit.
   const precise=token[1]||token[4]||token[5]||token[0].includes(':')||time>=720||time===0;
   if(!precise&&(id==='P09'||id==='P01'||id==='P02'))continue;
   const before=clause.slice(0,token.index).trim(),after=clause.slice(token.index+token[0].length).trim();
   const event=/赶.{0,5}(?:车|飞机|高铁)|航班|班机|火车|飞机|高铁|列车|出发|离开|启程|赶路|出门|出行|开会|考试|会议|起飞|落地|发车|出租车|网约车|叫车|打车|接驳|地铁|公交|约会|演出|参观|\b(?:flights?|planes?|trains?|meetings?|appointments?|conferences?|events?|exams?|tickets?|rides?|taxis?|cabs?|shuttles?|metro|subway|bus(?:es)?|airport|depart(?:ure|ing|s)?|landing|boarding|catch(?:ing)?|take ?off|travel(?:ling)?|classes|tours?)\b/.test(clause);
   if(event&&!(id==='P01'&&/抵达酒店|到酒店|到店|(?:arrive|get) (?:at the hotel|there)/.test(clause)))continue;
   if(id!=='P02'&&id!=='P03'&&/\b(?:leave|leaves|leaving|left|head(?:ing)? out)\b/.test(clause))continue;
   if(id==='P03'&&/\b(?:train|bus|taxi|leaving|checkout|check out)\b|退房|离开|车次/.test(clause)&&!/存到|放到|取件|取回|来取|领取|\b(?:collect|retrieve|pick|until|till)\b/.test(clause))continue;
   // Storage has two different events. Only the collection/end clock is
   // relevant to a collection request; an earlier drop-off clock must not compete.
   if(id==='P03'&&!/取|领|拿走|拿回|去拿|来拿|放到|存到|\b(?:pick|collect|retrieve|until|till)\b/.test(clause))continue;
   if(!explicit.length){
     const contextOnly=/^(?:那|那我|那么|如果|要是|改成|换成|早上|晚上|在|或者|and|what about|how about|at|around|is|by|would|can i|could i|what if|what if i)?$/i.test(before)
       &&/^(?:呢|吗|可以吗|行吗|行不行|还能吗|还行吗|也可以吗|也行吗|还可以吗|可以么|可不可以|ok|okay|possible|fine|too late|too early|still ok|still possible|work|be okay)?$/i.test(after);
     const clockFollow=id==='P05'&&/^(?:(?:and|what about|how about|what if|so|then|那|请问|那就|改成|换成|如果|周末|那我)?\s*(?:at|around|is|到|在|早上|上午|大概|如果|around)?\s*)$/i.test(before)
        &&/^(?:呢|可以吗|行吗|怎样|是否可以|能吃吗|还行吗|OK吗|还来得及吗|可以|如何|still okay|still ok|ok|okay|possible|too late|too early|work|be okay|be too late)?$/i.test(after);
     if(!contextOnly&&!clockFollow&&!contextualClock[id].test(clause))continue;
   }
   const relative=/\b(?:before|after|between|from|past|earlier than|later than|about to|until|till|by)\s*$|(?:在|比)?(?:早于|晚于|之前|之后|超过|不到|快到|最迟|最早|最晚|从|至|到)$/.test(before)
     ||/^(?:以?前|之?后|以后|之前|前后|左右|到|至|过后|起|过一点|or\b|and later|onwards|to\b)/.test(after);
   if(relative&&id!=='P01'&&id!=='P02'&&id!=='P03')continue;
   if(id==='P03'&&/before|早于/.test(before))continue;
   (assigned[id]??=[]).push(time);
 }
 const when=id=>assigned[id]?.length===1?assigned[id][0]:null;
 return {when,hasTime};
}



// Store only the weekday class and one unambiguous breakfast time between turns.
// Values used by the clock follow Wuhan local time regardless of the user's zone.
const dayToken=/(?:(?:星期|礼拜|周)[一二三四五六天日末1-7]|双休日|工作日|平日|周中|星期天|今天|明天|后天|今早|明早|今晚|明晚|后天早上)|\b(?:mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r(?:s|sday)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|weekends?|weekdays?|today|the day after tomorrow|tomorrow|this morning)s?\b/gu;
function mealScope(q,prev){
 const days=new Set(),now=new Date(Date.now()+8*3600*1000);
 const addDay=n=>days.add(n===0||n===6?'weekend':'weekday');
 const clean=q.replace(dayToken,v=>{
   if(/今天|今早|今晚|明天|明早|明晚|后天|today|tomorrow|this morning/.test(v)){
     addDay((now.getUTCDay()+(/后天|after tomorrow/.test(v)?2:/明|tomorrow/.test(v)?1:0))%7);
   }else days.add(/(?:周|星期|礼拜)[六末天日67]|双休|^sat|^sun|^weekend/.test(v)?'weekend':'weekday');
   return /今早|明早/.test(v)?'早上':/今晚|明晚/.test(v)?'晚上':' § ';
 }).replace(/\b(?:on\s+)?(?:(?:the|a|this|next|every)\s+)?§/g,' ').replace(/\s*§\s*/g,' ').replace(/(?:\b(20\d{2})(?:年|[ /.])(\d{1,2})(?:月|[ /.])(\d{1,2})(?:日|号)?(?=\D|$))/g,(v,y,m,d)=>{
   const day=new Date(Date.UTC(+y,+m-1,+d));
   if(day.getUTCMonth()===+m-1&&day.getUTCDate()===+d)addDay(day.getUTCDay());
   return ' ';
 }).replace(/\b(?:on|this|every|next|a|the)\s*(?=[?!.,;]|$)/g,' ').replace(/^\s*on\s+(?:the\s+)?(?=\d|at\b|around\b|[?!,])/,' ').replace(/\s+/g,' ').trim();
 const p=prev.find(id=>['P05','P06','P07'].includes(id));
 const explicit=/早餐|早饭|早膳|\bbreakfast\b/.test(q);
 const last=p?prev.meal:null;
 const day=days.size===1?[...days][0]:days.size>1?'':last?.day||'';
 // A day stated by itself updates the last explicit meal time. Don't carry
 // that time across new questions such as "Where is breakfast on Sunday?".
 const dayOnly=days.size===1&&clean.length<38&&!/几点|时间|何时|哪里|几点|几时|地点|含早|how much|what time|where|when|hours|cost|included/.test(clean);
 return {clean,day,days:days.size,priorTime:last&&dayOnly&&!explicit?last.time:null};
}
const dynamic={
  HUMAN:['可在这里向本地演示前台发送匿名请求。若要联系真实酒店，请查询“酒店电话”，直接致电核实。','You can send an anonymous request to the local demo desk. To reach the actual hotel, ask for its phone number and call directly.'],
  SAFE:['请勿在此发送证件信息。办理入住需要哪些证件，请直接向酒店确认。','Do not enter ID details here. Please check document requirements directly with the hotel.'],
  MORE:['目前查到的公开资料没有说明这件事。请直接向酒店核实。您也可以问“酒店电话”。','I couldn’t verify this in the published information. Please check directly with the hotel. You can ask me for its phone number.'],
  CLARIFY:['您想问入住、早餐，还是参观时间？请说一下想了解的服务。','Which hours do you mean — check-in, breakfast or visiting hours?'],
  HELLO:['您好！想了解武汉风貌巴公邸酒店的住宿安排、街区交通，还是巴公房子的故事？','Welcome! Would you like to know about Hotel Banov Townscape Wuhan, getting around or the story of Bagong House?'],
  THANKS:['不客气，祝您在武汉住得愉快。','You’re very welcome. Enjoy your stay in Wuhan!'],
  FACILITIES:['可以查询无线网、洗衣服务、健身房、餐厅和无障碍通行。您想了解哪一项？','I can help with Wi-Fi, laundry, the gym, dining and step-free access. Which would you like to know about?'],
  TRAVEL:['您从哪里出发？可以问大智路站、街区小巴、叫车或自驾停车。','Where are you starting from? You can ask about the metro, the sightseeing minibus, taxis or parking.'],
  LIVE:['这里无法查询实时路况、准确车费或到达时间。出发前请查看出行平台。','I can’t check live traffic, exact fares or arrival times. Please check your travel app before leaving.'],
  RECOMMEND:['尚未核实附近店铺的营业信息，可先在地图上查询，出发前向店家确认。','I don’t have confirmed hours for nearby businesses. Check a map and contact the venue before setting out.']
};
const categoryMap={P01:'arrival',P02:'arrival',P03:'luggage',P04:'arrival',P05:'breakfast',P06:'breakfast',P07:'breakfast',P08:'network',P09:'room',P10:'access',P11:'room',P12:'transport',P13:'transport',P14:'transport',P15:'transport',P16:'visit',P18:'booking',P19:'arrival',P20:'booking',P21:'booking',P22:'transport',P23:'booking',P24:'room',P25:'general',F01:'visit',F06:'visit',F08:'visit',F10:'visit',F11:'visit',RATE:'booking',TRAVEL:'transport',LIVE:'transport',RECOMMEND:'visit'};

// Hotel history can be a second question after the building's completion.
// A request for today's hours, an invoice or opening a door is not that event.
function hotelMilestone(q,previous){
  const conversion=/(?:改建|改造|改作|改[为成]|改营|改做|变身|变成|变为|转型|转为|成为|成了|成的|做起|办起|开办|开始经营|变作|改当)(?:了|作|做|一座|为|成|一间|一家|如今的|现在的|这家|的){0,4}(?:精品|风貌|高端)?(?:酒店|旅馆|宾馆|饭店)|\b(?:became|become|turn(?:ed)?|chang(?:e|ed)|transform(?:ed)?|convert(?:ed)?|reopen(?:ed)?|repurpos(?:ed|e)|adapt(?:ed)?|always|start(?:ed)? (?:life|operating)|serv(?:ed|ing))\s+(?:(?:as|in|into|to|from|the|this|its|current|modern|boutique|luxury|a|an) ){0,6}(?:hotel|inn)\b/.test(q);
  if(conversion)return true;
  const historical=/(?:[哪几]一?(?:年|月|日|天)|何时|什么时候|何年|哪会儿|当年|原先|以前|曾经|正式|最初|历史|建成|建好|落成|完工|当时|首次|开始营业|迎客|迎宾|开张|开业|创办|[12]\d{3}年)|\b(?:when|what (?:day|date|year)|which (?:day|date|year)|how long|first|originally|initially|opening date|opened|began|started|since|was|were|in (?:19|20)\d\d)\b/.test(q);
  const site=/酒店|旅馆|宾馆|公寓|巴公|老(?:楼|房子)|建筑|房子|大楼|这里|\b(?:hotel|inn|apartment|building|house|former flats|this place)\b/.test(q);
  const hours=/每天|几点|几点钟|今晚|今天|明天|周末|星期|营业时间|开放时间|工作时间|预约|订位|早上|下午|晚上|\b(?:hours?|what time|daily|today|tonight|now|tomorrow|on (?:weekdays?|weekends?))\b/.test(q);
  const service=/餐厅|酒馆|酒吧|咖啡|小巴|展览|展馆|健身|前台|泳池|洗衣|早餐|参观|\b(?:bistro|bar|restaurant|cafe|exhibition|gallery|museum|gym|pool|reception|desk|laundry|breakfast|visitor)\b/.test(q);
  if(hours||service||/发票|开票|收据|报销|门锁|房门|账单|invoice|receipt|bill\b/.test(q))return false;
  const business=/(?<!打)开(?:办|设|起|了|起了)?(?:了|这家|一家|一座|这个)?(?:酒店|旅馆|宾馆)(?!的?(?:门|灯|窗|房))|(?:酒店|宾馆|旅馆).{0,16}(?:开门|营业|迎宾|运营|开幕|启用|开业|开始接待|迎来)|(?:开门|开业|开张|开始|正式|首次|对外|最早|第一次).{0,6}(?:营业|迎[客宾]|运营|接待(?:住客|旅客|游客|客人|顾客|宾客|第一)|开门|迎来(?:首|第))|(?:建成|建好|落成|以前|原来).{0,16}(?:是|当)(?:一间|一家)?酒店|\b(?:hotel|inn).{0,18}(?:open(?:ed)?(?: its doors)?|launch(?:ed)?|beg(?:an|in) operations|start(?:ed)? operat\w*)\b|\b(?:open(?:ed)? (?:its |the |their )?doors|reopen(?:ed)?|open(?:ed)? (?:up )?to|welcom(?:e|ed|ing)|receiv(?:e|ed|ing)|host(?:ed|ing)?|accommodat(?:e|ed|ing)|tak(?:e|ing) in|tak(?:e|ing)|accept(?:ed|ing)?).{0,36}\b(?:visitors?|guests?|travell?ers?|lodgers?)\b|\b(?:hotel|inn) (?:launch|opening|debut)\b/.test(q);
  const prior=previous.some(id=>['F02','F03','F04','F05','F07','F11'].includes(id));
  // Treat the building, its new role and the start of service as separate
  // signals. The event can follow either noun, or refer back to an earlier
  // question about the building. It need not sit beside a single keyword.
  const role=/(?:作为|改为|以|成为|成了|当上|用作|转作|开成|改成|改建|改造|翻修|转型|变身|变成|摇身一变|改作|办起|做起).{0,14}(?:酒店|旅馆|宾馆|饭店|旅店)|\b(?:as|into|turned|became|become|converted|serving as|operating as)\b.{0,30}\b(?:hotel|inn|guesthouse|lodging)\b/.test(q);
  const guests=/(?:宾客|客人|旅客|住客|房客|顾客|游客)|\b(?:guests?|travell?ers?|lodgers?|residents?|overnight visitors?)\b/.test(q);
  const publicOpening=/(?:对客|向外|对外|向公众|向住客|向客人|向宾客|向旅客|面向住客|重新|首次|正式).{0,5}开放|(?:first|officially|initially|opened|reopened).{0,24}\b(?:open|to the public|to guests)\b/.test(q);
  const trading=/迎[客宾]|迎来|开[张业幕]|营业|开门|运营|开办|投入使用|投入服务|启用|接客|开市|开房迎客|开起了?店|\b(?:grand opening|launch(?:ed)?|inaugurat\w*|reopen(?:ing|ed)?|opened|debut(?:ed)?|operations?|operat(?:e|ed|ing)|in business|begin (?:its )?service|enter(?:ed)? service|start(?:ed)? trading|first open)\b/.test(q);
  const reception=guests&&/接待|迎[来接]|招待|接收|接纳|招揽|住进|入住|到来|光临|下榻|\b(?:welcom\w*|receiv\w*|host(?:ed|ing)?|check(?:ed|ing)? in|let in|accommodat\w*|arriv\w*|admit\w*|accept\w*|tak(?:en?|ing) in|book(?:ed|ing)?|stay(?:ed)?)\b/.test(q);
  const inaugural=/第一次|第一[位批个名天]|首[批个位名日度次]|最初|正式|头一[天批个位]|\b(?:very first|first|grand|initial|initially|officially|originally|inaugural|debut)\b/.test(q);
  const established=/公寓|老楼|老房子|巴公|楼房|房子|大楼|建筑|落成|建成|始建|竣工|修缮|变身|改建|翻修|改造|原来|当初|\b(?:old building|historic|apartment\w*|house|built|restored|renovated|converted|finished|constructed|completed)\b/.test(q);
  const setting=site||prior||role||established||/(?:酒店|宾馆|旅馆|客栈)|\b(?:hotel|inn|lodging|guesthouse)\b/.test(q);
  const eventTime=historical||inaugural||/(?:啥时候|什么时候|哪[会时]儿?|哪[一几]年|哪[一几]日|啥时|何日|何年|何月|几月份|日期|日子|时间点|从哪|具体时间)|\b(?:on what date|what was the date|when|in which year|how many years ago|date of)\b/.test(q);
  const firstService=trading||reception&&(inaugural||role||established||prior||/开始|正式|最早|迎来|首批|\b(?:start\w*|beg[ia]n|welcom\w*|host\w*|receiv\w*)\b/.test(q))
    ||publicOpening&&(role||inaugural||established||prior);
  if(setting&&eventTime&&(firstService||role&&/(?:何时|哪年|什么时候|哪天|哪一年|开始|首[次批位]|变身|成为|改建|改成|当上|改作|最初|正式|转作|转型|变成)|\b(?:when did|when was|what date|what year|start\w*|beg[ia]n|first)\b/.test(q)))return true;
  return business&&historical&&(site||prior||/开门迎客|开始迎客|正式迎客|开始接待住客|overnight guests|hotel guests/.test(q));
}

function classify(query,prev,clock,meal){
  // Mentioning a proper name in a service request isn't a question about
  // the opening date or the Banov brothers.
  const q=query.replace(/\bhotel banov(?: townscape)?(?: wuhan)?\b|\bbanov townscape(?: wuhan)?\b/g,'hotel')
    .replace(/(?:武汉)?(?:风貌)?巴公邸(?:酒店)?/g,'酒店');
  const identity=/中英文名|(?:英文|中文).{0,4}(?:叫什么|名称|怎么(?:写|说|翻))|英文名|中文名|叫什么名字|酒店全名|酒店名(?:字|称)|叫(?:什么|啥)酒店|酒店叫[什么啥]|同一(?:个|家|处)|是不是一(?:家|个)|(?:酒店|邸).{0,9}(?:关系|区别)|酒店和巴公|巴公房子和.{0,8}(?:酒店|巴公邸)|是一回事|\b(?:same (?:as|building|place|hotel)|the same\b|hotel name|english name|chinese name|(?:name|called|say|write).{0,20}(?:in english|in chinese)|name of (?:this|the) hotel|what.{0,14}hotel called|what is hotel banov|difference between|relationship between|connection between.{0,50}(?:hotel|banov))\b/.test(query)
    ||/^(?:武汉)?(?:风貌)?巴公邸(?:酒店)?[?？。.]*$|^(?:hotel )?banov townscape(?: wuhan)?[?.]*$/.test(query);
  const have=(...ids)=>ids.some(id=>prev.includes(id));
  const re=r=>r.test(q);
  const set=new Set();const add=(...ids)=>ids.forEach(id=>set.add(id));
  if(identity)add('F11');
  const arrivalTime=clock.when('P01');
  const late=re(/(?<!最)晚到|最晚到店|晚点到|晚入住|迟到店|夜间到|夜间入住|夜航|保留房|留房|保房|航班晚点|late (?:check ?in|arrival)|(?:arriv\w*|get(?:ting)? in|reach|check ?in|be there)\b.{0,22}\blate\b|hold (?:my |the )?room|room (?:be )?(?:held|kept)/)||
    (re(/深夜|半夜|夜里|凌晨|midnight|late at night|late flight|night flight/)&&re(/到店|到达|抵达|入住|留房|才到|几点到|凌晨.{0,5}到|半夜.{0,5}到|arriv|get(?:ting)? (?:in|there)|check ?in|reach|held/))||
    (arrivalTime!==null&&(arrivalTime>=1320||arrivalTime<300));
  const arrival=re(/入住|住进|几点.*到店|开房|拿(?:到)?(?:房|钥匙)|领(?:取)?(?:房|钥匙)|给房|进房|进屋|房间.*准备|提前到|提前来|提早到|早到|一大早.{0,6}(?:来|到)|房间.{0,5}提前|几点.{0,5}到酒店|几点.{0,5}来酒店|when (?:can|may|do) (?:i|we) have (?:a |the |my |our )?room|能办手续|办入住|房卡.*(?:领|拿)|\bcheck(?:ing|ed)? ?in\b|earl\w* arriv|room (?:ready|available)|access (?:to )?(?:our|my|the|a) room|get (?:my|our|the|a) (?:room|keys?)|pick up (?:my|the) (?:room )?keys?|arriv\w* (?:early|before)|(?:can|may) (?:we|i) (?:come|arrive) early|when (?:can|do) (?:we|i) arrive/);
  const departure=extendStay.test(q)||re(/退房|离店|退掉房|点(?:钟)?.{0,3}再退|(?:晚|延|迟|最晚|几点|推迟)退|延迟离开|延时|延住到|续到|多住.{0,4}(小时|下午)|还房卡|交房|退租|离房|清房|\bcheck(?:ing|ed)? ?out\b|vacate|out of (?:the |my |our )?room|leave (?:my |the |our )?room|keep (?:my |the |our )?room|have (?:my |the |our )?room (?:until|till|past|later)|stay (?:in )?(?:later|till|until|past|longer|an extra)|late departure|return (?:the |my |our )?(?:room )?keys?|leave by|when (?:do|should|must|can) (?:i|we) (?:have to |need to )?leave/);
  const bags=re(/行李|拉杆箱|箱子|旅行箱|背包|寄[存放]|[存放]个?包|包裹|[寄暂]放|大件|寄物|寄包|包存|存放东西|存东西|取包|寄件|寄存牌|存包牌|贵重物品|\b(?:bags?|baggage|luggage|suitcases?|cases?|backpacks?|rucksacks?|carry ons?|valuables|claim (?:ticket|tag|check)|bagdrop|locker[s]?)\b|hold (?:my |our )?(?:stuff|things)|(?:store|leave|hold|drop (?:off )?|pick up|collect) (?:it|them)\b/);
  const bagFollow=have('P03')&&re(/那|还|之后|以后|先|免费|收费|领取|取回|拿回|拿走|去领|凭|几点|最晚|晚点|放到|过夜|跨天|隔天|明天|how (?:late|long|much)|pick|collect|retrieve|free|cost|charge|after|before|overnight|next day|about|later|that|\bthem\b/)&&
    !re(/早餐|车|洗衣|接驳|客房网络|wifi|breakfast|parking|laundry|cab\b|change my checkout|latest.*check ?out|late check ?out|how late can i check/);
  if(bags||bagFollow)add('P03');
  const dualQ=re(/几点.{0,3}(?:入住|退房|离店)|(?:入住|退房).{0,3}(?:几点|时间)|最早.{0,5}拿房|最晚.{0,5}退房|what time.{0,22}check ?(?:in|out)|when (?:can|must|do|should).{0,12}check ?(?:in|out)|early check ?in|late check ?out/);
  const action=bookingRequests(q);
  if(late&&!extendStay.test(q))add('P04');
  if((arrival||action.arrive||re(/上午.{0,5}到|早上.{0,5}到|arriv(?:ing|e) (?:at|around)/))&&(!set.has('P03')||dualQ||action.arrive)&&(!late||dualQ))add('P01');
  if(departure&&(!set.has('P03')||dualQ||action.depart))add('P02');
  if(re(/入住和?退房|入住.{0,3}离店|入住退房|check ?in (?:and|&) (?:check )?out|check ?in ?\/ ?(?:check )?out/))add('P01','P02');
  if(re(/身份证|证件|护照|通行证|入住.{0,8}(?:需.{0,3}带|带什么|手续|需要什么|需不需要带)|what (?:do|should|must) (?:we|i) (?:bring|provide).{0,12}check ?in|\b(?:identification|passports?|id card|id number|photo id|id)\b/)){
    if(!dualQ)set.delete('P01');add('SAFE');
  }
  const breakfastContext=have('P05','P06','P07');
  const specificMeal=re(/(?:早餐|早饭|早点(?![到来入住走退离去拿办赶出进抵起还存跑路回送开领])|早膳|晨餐|含早|包早|早餐厅|(?:清晨|早晨|早上)[^。！；？！;?!晚午]{0,14}(?:用餐|吃|餐厅|有饭)|中西式|单点|自助餐|breakfast|morning meal|morning buffet|buffet|à la carte|a la carte)/);
  const food=re(/早餐|早饭|早点(?![到来入住走退离去拿办赶出进抵起还存跑路回送开领])|早上.{0,4}吃|开餐|收餐|早膳|早上有饭|晨餐|\bbreakfast\b|morning meal|dining (?:room|hall)|last seating|(?:eat|meal) in the morning/);
  const included=re(/含早|包早|包不包|含不含|早[餐饭]费|加购|算在房费|含在房|早餐钱|餐费|含餐|算钱|(?:收费|付费|要钱|另外付|花钱|加钱|补钱|掏钱|付钱|付额外|另付|加价|补差|要另|额外|多付|买单|收费吗|需要付|另算|单付|包含|多少[钱元]|免费|房费|房价|费用|购[买入])|\b(?:included?|includes|including|inclusive|extra charge|pay|cost[s]?|fee|price|rate|complimentary|free|charged?|how much|comes? with|part of)\b/);
  const diet=re(/素食|吃素|忌口|过敏|花生|乳糖|麸质|清真|坚果|无糖|不吃肉|不含.{1,5}(?:食|蛋|奶)|vegan|vegetarian|allerg|nuts?\b|gluten|dietary|dairy|lactose|halal|cross contamination|coeliac|celiac/);
  const breakfastAsked=food||specificMeal||(breakfastContext&&(meal.days||clock.when('P05')!==null||re(/哪[里儿]吃|哪[里儿]用餐|地点|几楼|几层|在哪吃|哪家餐厅|是自助|自助吗|点餐吗|中式|西式|餐厅.{0,3}几楼|还有吗|when is last|what about the menu|where do i eat|which restaurant|what floor|breakfast room/))&&!re(/地铁|停车|天气|洗衣|退房|入住|check ?(?:in|out)|metro|laundry|parking|train|flight|airport|taxi|gym|pets?|room rates?/));
  const breakfastTime=re(/几点|什么时候|何时|在哪|哪里|哪[楼里层儿个]|供应|时段|用餐时间|怎么去|开餐|收餐|赶得上|来得及|where|when|last seating|\b(?:time|hours|open|close|served|until|start)\b/);
  const otherService=re(/飞机|客房用品|上网|无线网|停车|打车|车位|出租|地铁|公交|延迟退房|延退|房型|空房|房间多少钱|网费|押金|加床|会议|健身|宠物|小巴|wifi|deposit|meeting room|pets?|gym|extra bed|parking|taxi|shuttle|cab\b|late check ?out|laundry|metro|bus\b|airport|internet|book a room/);
  if(breakfastAsked&&(!included||breakfastTime||clock.when('P05')!==null||diet||otherService||bags||meal.days))add('P05');
  if(re(/含早|包早|早餐免费|早餐.{0,6}(?:费|多少钱|怎么买|多贵|包含|要钱|价格|单买)|房(?:费|价).{0,8}(?:早|餐)|breakfast (?:free|included|fee|price|cost|part of)|pay for breakfast|include[s]? breakfast|complimentary breakfast/)||
    (included&&(breakfastAsked||have('P05','P06','P07'))&&!otherService&&!bags&&!arrival&&!departure&&!diet&&!set.has('P03')))add('P06');
  if(diet)add('P07');
  if(specificMeal&&re(/(?:孩子|小孩|儿童|宝宝).{0,9}(?:餐|早餐|早饭).{0,7}(?:收|免费|钱|费)|儿童.{0,5}(含早|加早)|(?:kids?|child(?:ren)?).{0,12}breakfast.{0,12}(?:price|free|cost|extra)/))add('P06');
  if(re(/wifi|无线网|上网|网络|网速|网名|密码|连网|联网|网坏|连不上|网费|宽带|无线上|有没有网|有网吗|internet|wireless|password|network|ssid|hotspot|get online|connect online/))add('P08');
  if(re(/熨斗|挂烫|clothes steamer|\biron\b|洗衣|烘干|干衣|干洗|熨烫|熨衣|自助洗|甩干|dry clean|ironing|洗.*衣服|衣服.*洗|晾衣|laundr|laundromat|launder|wash(?:er|ing machine|room for clothes)|(?:wash|dry|washing|drying).{0,12}(?:clothes|shirts?|jeans|clothing)|dryers?|tumble dry/))add('P09');
  if(re(/轮椅|无障碍|电梯|台阶|坡道|升降梯|婴儿车|行动不便|楼梯.*(?:走|避开)|不走楼梯|wheel ?chair|step ?free|accessible|accessibility|\blifts?\b|elevators?|ramps?|mobility|pushchair|stroller|without stairs|avoid (?:any )?(?:steps|stairs)|no stairs/))add('P10');
  if(re(/吸烟|抽烟|禁烟|无烟|烟区|叫醒|晨唤|morning call|wake ?up call|smok(?:e|ing)|毛巾|浴巾|枕|被子|被褥|被单|毯子|洗漱用品|洗浴用品|客用品|客房用品|拖鞋|牙刷|毛毯|加被|towels?|pillows?|blankets?|duvets?|toiletries|extra bedding|room supplies|toothbrush|slippers/))add('P11');
  if(re(/出租[车汽]?|的士|打车|打的|叫[辆个台]?车|叫个的|约车|上车点|哪里上车|滴滴|叫计程车|网约|计程车|接车点|候车点|taxi|taxicab|\bcabs?\b|ride ?hail|ride ?shar|(?:book|call|arrange|get|order|hail) (?:me |us )?(?:a )?ride|pick ?up (?:location|spot|point|zone|area)|(?:uber|didi)\b|where.{0,20}picked up/))add('P12');
  if(re(/机场|天河|航站楼|高铁|火车站|汉口站|武昌站|武汉站|动车站|航班|(?<!直)接送|接机|送机|接驳|(?<![首末])班车|airport|tianhe|(?:train|railway|rail|high speed rail) station|shuttles?|transfer(?:s| service)?\b|\bwuh\b/))add('P13');
  if(re(/充电桩|充电车位|新能源车|ev charging|charging station|停车|停放|车位|车库|自驾|车停|车能停|哪里能停|车场|驾车|开车来|开车过来|泊车|\bparking\b|car ?park|(?:leave|keep|put) (?:my|our|a|the) car|(?:can|to|where).{0,9}park\b|park (?:my|our|a|the) car|garage|drive (?:over|here|in)/))add('P14');
  if(re(/大智路|dazhi|da zhi|地铁|轻轨|公交|公汽|公共交通|轨道|末班|首班|地铁站|几号线|metro|subway|underground|public transport|public transit|\bbus(?:es)?\b|last train|first train|transit route|tram\b/))add('P15');
  const map=re(/步行路线|散步|步行游|步行怎么|漫步|漫游|随便逛|街区.{0,4}路线|走一圈|walk(?:ing)? (?:itinerary|around|route|tour)|stroll|street walk|地图|导览|导游图|导览册|手绘图|步行图|路线图|(?:walking|neighbou?rhood|local|area|city|street) (?:guide|maps?)|\bmaps?\b/);
  const nearby=re(/周边|街区|附近|哪[几些条].{0,2}(?:街|路)|什么街|散步|溜达|走走|转转|逛|打卡点|步行(?!导览)|步道|街道|周围|好玩的|地理位置|(?:这栋楼|这幢楼|大楼|巴公).{0,5}(?:哪里|在哪|位于|坐落)|around the block|stroll|walking tour|巴公房子.{0,3}(?:在哪|位置|地址|坐落)|酒店.{0,3}(?:在哪[儿里区]|位置|地址|坐落)|哪个区|在哪座城市|详细地址|(?:^|请问)(?:这[儿里](?:在哪|的位置|的地址|是哪里|是哪个区|属于)|位置|地址|坐标)|nearby|streets?|short walk|neighbou?rhood|surroundings|walk (?:around|near|by|to|from)|in the area|see (?:around|near)|around (?:here|the hotel|this place)|(?:where|which district).{0,10}(?:bagong|this|the hotel|your hotel|it located|we located|the building)|(?:hotel|your|exact|building|bagong) (?:address|location)|\baddress\b|district is/);
  const side=re(/大巴公|小巴公|靠.{0,7}(?:兰陵|黎黄陂)|兰陵路|黎黄陂路|哪一边|哪边|两座公寓|两部分|two sections|which (?:section|side|wing)|lihuangpi|li huang pi|lanling|lan ling|(?:da|xiao|big|small) ba ?gong/);
  const explore=re(/哪些街|街道|哪几条|走走|附近.{0,8}(?:逛|街|路|看|景点)|什么好玩|哪里逛|在哪个区|(?:which|what|nearby) streets?|where.{0,8}walk|short walk|what.{0,10}(?:see|visit|nearby|around)|streets? (?:near|around|surround)/);
  const localShop=re(/哪里吃|附近.{0,6}(?:吃的|吃饭|好吃)|馆子|餐馆|餐饮|小吃|咖啡|美食|热干面|酒吧|早餐店|有什么店|商场|超市|药店|restaurant[s]? (?:near|around)|(?:nearby|local) (?:restaurants?|places to eat|bars?|caf[eé]s?|food)|where.{0,6}(?:to |can i )?eat|coffee|caf[eé]\b|food nearby|pharmacy|supermarket/);
  if(nearby&&((!set.size&&!side&&!map&&!localShop)||explore||re(/周边.{0,6}街|地址|地理位置/)))add('F01');
  if(map&&!re(/地图定位|高德|地图上.{0,6}(?:搜|找)|百度地图|map pin/)&&(!set.has('P15')||re(/步行|街区|周边|walking|neighbou?rhood/)))add('P16');
  if(side&&!re(/酒馆|酒吧|户外用餐|小巴公中庭|展览|展馆|步行路线|小巴车|bistro|bar\b|courtyard|exhibition|museum|tour bus/))add('F06');
  const bistro=re(/送餐|room service|小酒馆|酒吧|酒馆|1910\s*bar|bar\s*1910|le\s*marchand|\bbistro\b|\bcocktails?\b|威士忌|调酒|午餐|晚餐|午饭|晚饭|订座|饭店的餐厅|室外用餐|中庭用餐|喝一杯|夜宵|\blunch\b|\bdinner\b|\b(?:the|a|hotel) bar\b|places? to dine|dining options?|outdoor (?:seating|dining)|al fresco/);
  const dining=bistro||(!breakfastAsked&&re(/餐厅|餐饮|吃饭|吃东西|去哪吃|有什么吃的|哪里吃|到哪吃|喝酒|喝咖啡|餐馆|咖啡厅|餐吧|\brestaurants?\b|\bbar\b|where .{0,16}eat|where to dine|cafe\b|coffee shop/)&&!re(/附近|周边|小吃|商场|超市|药店|nearby|around here|food nearby|pharmacy|supermarket/));
  if(dining)add('P25');
  if(localShop&&!breakfastAsked&&!dining)add('RECOMMEND');
  const foundation=re(/建好|完工|何时修好|哪年修好|老公寓|谁.{0,6}(?:投资兴建|出资造|出资建|投资造)|建成|建造|建筑于|建于|建自|建在.{0,4}年|楼龄|多大年纪|建的|(?:谁|何时|哪年).{0,6}(?:盖|建|修)|修建|落成|始建|开工|竣工|来历|来头|由来|巴诺夫|原用途|原(?:本|来)|以前(?:是|做|用|住|有|当)|从前|之前是|最早|最初|历史|故事|介绍.{0,5}巴公房子|讲.{0,5}巴公房子|前身|古迹|多少年|多老|公寓楼|茶商|俄罗斯人|谁出资|年头|为什么叫|built|who.{0,18}(?:made|behind|commissioned|designed|constructed|started|founded|paid for)|construct(?:ed|ion)|complet(?:ed|ion)|originally|original (?:use|purpose|owner)|history|historical|the story|tell (?:me|us) about (?:this|the|bagong) (?:building|house|place)|tell (?:me|us) about bagong|how old|apartments?|(?:used to|before it was|before becoming|always) (?:be |a )?|tea merchants?|banov|began|this place.{0,18}come from|name come from/);
  const openingStory=hotelMilestone(q,prev);
  const open=openingStory||re(/开[业张]|酒店开(?:张|业)|酒店是.{0,6}(?:哪年|何时)|哪年.{0,6}酒店|改.{0,5}(?:成|为|后|酒店)|变.{0,6}(?:成|为|酒店)|酒店.{0,4}(?:开始营业|哪年营业)|当酒店|是酒店|就是酒店|酒店.{0,4}开始营业|(?:open(?:ed|ing)?|reopen(?:ed)?|operating|business|become|became|turned into|converted into|start(?:ed)?|\bas (?:a |the )?|always|since when|how long).{0,18}hotel\b|hotel.{0,14}(?:opened|started|operat|how long)|(?:what (?:date|day|year)|when).{0,32}hotel.{0,6}open|hotel opening|reopening|(?:when|what year).{0,12}open\b/);
  const design=re(/特色|建筑风格|风格|拱券|红砖|外墙|三角|外立面|造型|外观|形状|砖木|拱门|尖角|立柱|建筑.{0,5}特点|特别之处|architecture|architectural|triangle|triangular|red bricks?|brickwork|shap[e]|fa[cç]ade|exterior|arches|columns|design style|what.{0,8}(?:unique|special)|look like|style of/);
  const heritage=re(/保护建筑|受保护|省保|国保|保护级别|保护等级|保护单位|文保|文物|预备名单|预备名录|世界.*遗产|世遗|万里茶道|遗址|非遗|遗存|遗产|保护名录|申遗|heritage|protected|tea (?:road|route|trade)|unesco|tentative|listed (?:site|building)|world list/);
  const repair=re(/门窗五金|五金构件|保留下来|修旧如旧|修复|修缮|翻修|老楼梯|木楼梯|清水墙|改建|保留了|翻新|repair(?:ed|s)?|conserv(?:ed|ation)|renovat|restor|old stairs|(?:original|wooden) staircase|original bricks|bricks? original|how many bricks/);
  // "First opened to guests" is a hotel event. Modern visitor access still
  // takes precedence if the question actually mentions guests or exhibitions.
  const openingOnly=openingStory&&re(/首次对客开放|对外开放|对游客开放|\bopen(?:ed)? to the public\b/)&&!re(/参观|展览|展馆|展厅|非住客|非住店|没订房|门票|预约|现在(?!的酒店)|如今(?!的酒店)|目前|游客能|museum|exhibition|visiting|non guests|access|currently|today/);
  const exhibition=!openingOnly&&re(/非住店客人|不是住店|不是酒店住客|不住店|非住店|不住酒店|不住宿|不是住客|没订房.{0,6}(?:进|参观)|能进去看看|进去逛|对游客|不入住.{0,5}(?:能|可以|进|参观)|不订房.{0,3}(?:能|可以|进)|酒店区.{0,4}(?:进|开)|开放范围|外人|非酒店客人|游客能.{0,4}进|walk ins?|without (?:a room|booking a room|staying|being a guest)|not (?:a |hotel )?guests?|non ?residents?|allowed inside|visit (?:inside|without)|go inside|enter the hotel|博物馆|展览|展厅|展馆|看展|茶道展|参观|游客.{0,3}(?:进入|进来|开放)|对外开放|非住客|museum|exhibition|gallery|visiting hours|visitor access|non guests|visit the hotel|not staying|public access|open to (?:the )?public|tourists?/);
  const rooms=re(/房间多大|几个房间|客房多大|几间房|多少房间|房间总数|多少平米|多少平方米|多大面积|几间客房|多少间房|多少间客房|多少客房|客房数量|客房面积|房间面积|房间有多少|多少个房间|how many (?:guest )?rooms|room count|(?:size|sizes) of (?:the )?rooms|room sizes?|how big are the rooms/);
  if(foundation&&(!identity||re(/兄弟|茶商|built|建于|原来|原本|历史/))&&!re(/最早.{0,7}(?:入住|拿房|退房|离店|几点|吃|早餐|寄存|到|洗衣)|(?:入住|洗衣|早餐|退房|寄存).{0,6}最早|(?:最初|原来).{0,6}(?:预订|房费|含早)|^(?:以前|之前).{0,4}(?:问|提|说)|room ready/))add('F02');
  if(openingStory&&re(/\b(?:first check(?:ed)? in (?:its |the )?(?:first )?guests?|check(?:ed)? in (?:its |the )?first guests?)\b|首批(?:旅客|房客|宾客|客人|住客)入住|第一(?:批|位)(?:旅客|房客|宾客|客人|住客)入住/)&&!re(/my check ?in|can i check|我.{0,4}入住|几点(能|可以)入住/))set.delete('P01');
  if(openingStory&&re(/\b(?:began|started)\b/)&&!re(/apartment|built|building (?:completed|finished)|construct|first use|originally|how old|history|before it|formerly|who (?:started|built)|founder/))set.delete('F02');
  if(design)add('F03');
  if(open&&(openingStory||!identity||re(/哪年|开业|何时|时间|when|what year/))&&!exhibition&&!dining&&!breakfastAsked&&!re(/hotel.{0,5}(?:reception|desk|laundry|restaurant)/)&&(openingStory||!re(/when.{0,8}open\b/)||re(/hotel|history|building|open as/)))add('F04');
  if(heritage&&!exhibition||re(/世遗|文物|文化遗产|unesco|heritage/))add('F05');
  // A restoration adjective merely dates the hotel event. Ask for repair
  // details only when the sentence has its own material, method or object.
  const repairQuestion=re(/怎样|如何|怎么(?:修|翻|保)|哪些|哪几|保留|修缮.{0,5}(?:做了什么|工作|细节|材料|工艺|内容)|修复了什么|多少块砖|木楼梯|\b(?:what|which) (?:was|were|has been|had been|did|parts?|materials?|features?|elements?|details?|work|aspects?)\b.{0,42}\b(?:restor\w*|renovat\w*|repair\w*|kept|retain\w*|preserv\w*)\b|\bhow (?:did|was|were|have|many)\b.{0,42}(?:restor|renovat|repair|bricks|stairs)|(?:original|wooden) staircases?|original bricks/);
  if(repair&&(!open||repairQuestion))add('F07');
  if(exhibition)add('F08');
  if(rooms)add('F09');
  const photo=re(/拍照|拍摄|机位|外景|取景|拍[张个]?(?:相|照|一张|照片)|出片|合影|拍片|拍人像|旅拍|拍婚纱|打卡|摄影|photo(?:graph)?s?|photography|take (?:a |some |good )?pictures?|selfies?|camera spot/);
  if(photo&&!re(/商拍|商业拍摄|拍婚纱|婚纱摄影|婚拍|commercial shoot/))add('F10');
  if(have('F02','F03','F04','F05','F06','F07','F08','F09')&&re(/那.{0,5}酒店|何时.{0,4}(?:开|营业)|(?:when|what year).{0,22}(?:open|hotel)|and (?:the )?hotel|what about the hotel/))add('F04');
  const tour=re(/bus tour|tourist bus|风貌通|环游小巴|观光车|观光巴士|巴公房子站|旅游巴士|观光小巴|旅游小巴|风貌巴士|feng ?mao ?tong|sightseeing (?:mini)?bus|tour bus|hop on hop off|bagong house (?:bus )?stop/);
  if(tour){add('P22');if(!re(/地铁|换乘|metro|subway/))set.delete('P15')}
  const contact=re(/电话|电话号码|联系电话|联系方式|怎么联系酒店|酒店.{0,4}联系|酒店.{0,5}号码|打给酒店|前台.{0,10}(?:几时|几点|上班|下班|有人|小时|全天|开门|关门|营业|值班|开放|号码|找得到)|[几多]点.{0,3}前台|(?:24小时|全天|半夜).{0,6}前台|^(?:请问)?(?:这里是|你是|这是)?前台吗|怎么打给|前台开着|总机|座机|服务热线|\b(?:phone|telephone|hotline|contact details|contact info|contact number|front desk number|reception number|call the hotel|reach (?:you|the hotel)|contact (?:the |your )?hotel|hotel contact)\b|(?:front desk|reception).{0,18}(?:time|hours|24|open|close|staffed|available|day and night)|(?:24 hour|24h|call).{0,10}(?:reception|front desk)|how (?:can|do) (?:i|we) (?:call|reach|contact).{0,16}(?:desk|reception|hotel)/);
  if(contact&&(!re(/airport|station|taxi|shuttle|bus\b|metro|walk|route|directions/)||re(/phone|contact|call the hotel|reception|front desk/)))add('P17');
  const child=re(/儿童|孩子|小孩|宝宝|婴儿|小朋友|小娃|亲子|带娃|带小孩|加.{0,2}床|几岁免费|现有床|小童|家庭入住|小宝宝|幼儿|婴幼|婴孩|两大一小|小朋友|带[一二两0123]个(?:娃|小孩)|\b(?:child(?:ren)?|kids?|toddlers?|infants?|bab(?:y|ies)|cots?|cribs?|extra beds?|rollaway|family|families|daughter|son|existing bed(?:ding|s)?)\b/);
  const age=re(/最小岁数|未到18|年龄|[几多]岁.{0,7}(?:来住|住店|能住)|办理人|几岁.{0,4}(?:办理|独自|自己|入住)|年满|满18|未满|未成年|(?<!建)成年(?:吗|人|才|方|了|后|能否|可以)|独自入住|单独入住|[0-9]{1,2}岁.{0,4}(?:自己|单独|独自)|外宾|外籍|外国人|国际旅客|其他国家|境外.{0,3}(?:客|旅)|港澳台|age (?:requirement|limit|restriction)|how old.{0,22}(?:check ?in|stay|guest)|(?:min(?:imum)?|check ?in) age|over 18|under 18|18 years old|adult.{0,7}check ?in|lead guest|international (?:guest|visitor|travell?er)|foreign (?:national|guest|visitor|passport|travell?er)|foreigners?|overseas (?:visitors?|guests?)|(?:guests?|visitors?|travell?ers?) from (?:abroad|overseas|other countries)|non chinese|unaccompanied|stay alone|check in alone/);
  const animals=re(/宠物|猫[咪狗]?|狗|犬|服务.{0,2}动物|毛孩子|\b(?:pets?|pupp(?:y|ies)|dogs?|cats?|service animals?|assistance animals?|emotional support animals?)\b/);
  if(child&&(!breakfastAsked||re(/入住|加床|住宿|床铺|婴儿床|stay free|cot|crib|extra bed|check ?in|bed /))&&!re(/婴儿车|推车|stroller/))add('P18');
  if(age)add('P19');
  if(animals)add('P20');
  if(age&&set.has('SAFE'))set.delete('SAFE');
  if(age&&!re(/building|built|history|建成|历史/))set.delete('F02');
  if((child||age||animals||exhibition)&&!dualQ&&!re(/几点入住|入住几点|提早入住|提前入住|when can i check ?in|early check ?in/))set.delete('P01');
  const deposit=re(/按金|押金|保证金|预授权|支付方式|收现金|刷卡|信用卡|银行卡|借记卡|怎么付款|怎么付钱|接受.{0,4}(?:付款|支付)|deposit|pre ?authori[sz]|pay(?:ment)? (?:with|by|method)|accept (?:cash|cards?|credit|debit)|credit cards?|debit cards?/);
  if(deposit)add('P21');
  const event=re(/拍婚纱|婚纱摄影|婚拍|会议室|会议厅|多功能厅|聚会|派对|婚庆|婚房|商拍|商业拍摄|婚纱照|婚礼|宴会|办活动|\b(?:meeting (?:room|space)|conference|function room|party|parties|wedding|gathering|commercial (?:shoot|photo|film))/);
  if(event)add('P23');
  const gym=re(/健身|运动房|锻炼|游泳|泳池|跑步机|屋顶|天台|楼顶花园|\b(?:gym|gymnasium|fitness|work ?out|exercise|swim(?:ming)?|pool|roof ?top|roof garden)\b/);
  if(gym){add('P24');if(!openingStory)set.delete('F04')}
  // A duration can provide context for an unrelated service request. Only
  // interpret it as a room enquiry if there is also a price or booking cue.
  const askPrice=re(/(?:住[一两二三\d]晚|每晚|一晚|每夜|房间|房价|房费|住宿费|房型)(?:的|大概|一般|大约|大致|要|需|是|有|最便宜|得|收费|价格|价钱|现在|今天|今晚|最低|房费|房价|酒店|都|什么|通常){0,5}(?:多少钱|几元|多贵|什么价|怎么收费|什么价格|价格[如怎]|价位|费用[如怎]|多少元|多钱|多少|贵吗)|(?:多少钱|多贵|什么价格|几块钱)(?:可以|能|住|订|定|一间|每|钱|一共|大概){0,4}(?:一晚|一夜|每晚|间房)|\b(?:how much (?:is|are|for|does|would|will|do|can|to stay|per)(?: (?:a|an|the|one|single|double|night's|one night|standard|twin|deluxe|it|my|our|your|this|tonight|to|book|stay|for|at|per)){0,6} (?:rooms?|nights?|stay)\b|(?:rates?|prices?|cost) (?:for|per|of) (?:a |one |the )?(?:night|stay)\b|(?:what|how much) (?:is|are)(?: the| your| a| tonight'?s?)? (?:nightly |room )?(?:rate|price|cost)s?\b|(?:rooms?|suites?) (?:are |still )?available|(?:any|have) vacancies|how much (?:do you |would you )?charge (?:per|for a) night)\b/);
  const roomOnly=!set.size&&re(/(?:住|订|留|预订|^)(?:上)?(?:一晚|一夜)(?:可以吗|行吗|呢|吗|如何|要多少钱|多少钱|大概多少|什么价位)?[?？!。.,]*$/);
  // "Included in the room rate" qualifies the named amenity. Remove only
  // the inclusion phrase so independent price questions still survive.
  const rateWording=q.replace(/\b(?:include[ds]?|cover(?:ed|s)?|part of|built into|come[s]? with|within|included as part of|bundled with|rolled into|reflected in|included with|in) (?:in |by |with |as part of )?(?:(?:a|the|our|your|my|their|this|that|quoted|nightly|hotel|standard|basic) )?room (?:rates?|prices?|costs?|fees?|charge)\b/g,' ')
    .replace(/\broom (?:rates?|prices?|costs?|fees?|charge)(?: already)? (?:include[ds]?|cover(?:ed|s)?|come[s]? with|pay for|allow|entitle|give|incorporate[ds]?)\b/g,' ')
    .replace(/(?:已经|已|算|含|包含|包括|包|计|算不算|计入|加|在|计在|包含在|包含于)(?:在|进|入|于)?(?:我的|订单的|酒店的|所订的|这个)?房[价费](?:内|里|中|里面)?|房[价费](?:里|中|内|里面|是否|包不|含不|有没有|已经|有|也|是|都|能否|还){0,4}(?:包含|包括|包|涵盖|含|提供|有送)/g,' ');
  const rate=askPrice||roomOnly||/取消预[订定]|取消订单|退订|改期|取消政策|预订房间|怎么预[订定]|退改|取消房间|订一间|房间预订|入住价格|多少钱一夜|可以预定吗|book (?:a |the )?(?:night|stay)|how (?:do|can) (?:i|we) book|cancel(?:lation|ling)?|room booking|reserve a stay|change my booking|tonight.{0,12}available|今晚.{0,6}房|房(?:价|费|间).{0,9}(?:多少|贵|钱|价格|费用|有吗)|价格.{0,6}房|预订房|能订|想订|订[间个]房|订房|空房|有房吗|满房|还有房|实时房价|酒店多少钱|房价|房型|(?:book|reserve).{0,12}room|rooms? (?:available|availability|rates?|prices?|cost)|rates? (?:tonight|for|per night)|price per night|how much.{0,18}(?:room|night|stay)|availability (?:tonight|for)|vacan(?:t|c)|any rooms|do you have (?:a )?room/.test(rateWording);
  if(rate&&!event&&!exhibition&&!identity&&(askPrice||(!set.has('P06')&&!re(/含早|含早餐|包早|include[s]? breakfast|breakfast (?:free|included)/)))&&(!rooms||re(/今晚|tonight|空房/))){
    if(re(/今晚|空房|订房|房价|费用|tonight|room rate/)&&!arrival)set.delete('P01');
    add('RATE');
  }
  if(!deposit&&!tour&&re(/路况|堵车|车费|车程|多久到(?!账)|到.{0,7}(?:多久|几分钟|多少时间)|实时交通|traffic|fare|travel time|how long.{0,30}(?:take|get to|trip)|how much.{0,12}(?:ride|taxi|cab)/)&&!set.has('P12')&&!set.has('P14'))add('LIVE');
  // Navigation to a venue is distinct from a walk or a general hotel address.
  if((identity||photo||dining||exhibition||tour||gym||contact||set.has('P15')||set.has('P12')||set.has('P14'))&&!re(/酒店地址|详细地址|具体地址|邮寄地址|酒店具体位置|附近有哪些街|哪些街道|hotel address|street address|exact address|surrounding streets/))set.delete('F01');
  if(re(/地址|\baddress\b|酒店地址|酒店位置|巴公房子地址|酒店在哪|具体地址|详细地址|地址是什么|洞庭街几号|酒店怎么走|地图定位|高德|百度地图|where (?:is|can i find) (?:the )?hotel\b|hotel address|hotel location|hotel located|address of|which street is/)||(!set.size&&re(/如何去|怎么到|怎么去|怎么走|how to get to|how (?:do|can) (?:we|i) get (?:to|there)/)))add('F01');
  if((exhibition||tour||map||dining||photo||set.has('P15'))&&!re(/哪一边|哪一侧|靠哪|大巴公和小巴公|哪个是|two sections|which (?:side|section|wing)/))set.delete('F06');
  if((identity||exhibition||photo||tour||dining||contact)&&!re(/世界|最初|最早|历史|来历|故事|谁建|how old|history|built/))set.delete('F02');
  if(open&&!openingStory&&!re(/开业|开张|改.{0,5}(?:成|为)|(?:变|当).{0,4}酒店|(?:何时|哪年).{0,5}(?:开|酒店)|以前|之前|原来|hotel opening|what year|opening date|when.*open(?:ed)?|open(?:ed)? as|become|became|converted|started|turn(?:ed)? into|what (?:date|day).*open|reopened/)&&[...set].some(id=>id!=='F04'))set.delete('F04');
  if((gym||deposit||animals||contact||event||tour||age||child)&&!specificMeal&&!breakfastContext)set.delete('P06');
  if((dining||set.has('P09')||set.has('P15')||set.has('P13')||set.has('P12')||set.has('P14')||gym||contact||tour||exhibition||photo||age||animals||deposit||set.has('RATE'))&&!specificMeal&&!food){set.delete('P05');set.delete('P06')}
  if(breakfastContext&&!set.size&&re(/含在|加钱|多付|单点|付钱|多少钱|收钱|免费|加购|另外付|费用|(?:included|pay|extra|free|charged?|cost|rate|price)\b/))add('P06');
  if(have('P18')&&!set.size&&re(/年龄|几岁|免费|加钱|付费|额外|多付|要钱|收费|床|婴儿|价格|how old|free|charge|cost|price|bed/))add('P18');
  if(have('P02')&&!set.size&&re(/延后|推迟|晚走|延长|推后|再住|多呆|晚点|来不及|迟一点|晚一点|晚一|小时|extend|extension|delay|later|longer|another hour|an hour/))add('P02');
  if(have('P01')&&!set.size&&re(/提早|早上|提前|早一点|早一|能进|早到了|earlier|before that/))add('P01');
  if(have('P25')&&!set.size&&re(/早上|morning/))add('P05');
  if(have('F08')&&!set.size&&re(/预约|展出|进去|预约|能进|订票|多少钱|门票|什么时候开|订.{0,3}票|book|reserve|tickets?|entry|fee|open|admission/))add('F08');
  if(have('P25')&&!set.size&&re(/几点|营业|开放|订位|几点关|价格|几点开|book|reserve|open|close|prices?|hours/))add('P25');
  if(have('P03')&&!set.size&&re(/次日|隔夜|过夜|拿回|最迟|取回|取件|去取|多晚|什么时候拿|可以存多久|when can i collect|how long|till|until/))add('P03');
  // Never carry a previous storage topic into a clearly unrelated new service.
  if(bagFollow&&!bags&&[...set].some(id=>id!=='P03'))set.delete('P03');
  if(!set.size) {
    const follow=re(/那|它|这|还|也|费用|加钱|付费|多少钱|几点|收费|免费|要钱|去哪|哪里|多久|时间|开到|可以吗|要带|哪层|在哪|什么时候|怎么|如何|这样|开放|怎么办|真的|哪天|能行吗|^(?:and|so|what|how|is |are |when|where|can |could |do |does |will |would |at |till |until |after |before |even |still |which |then|why |any |what if)|\b(?:it|them|that|there|this|free|later|tomorrow|again|included|tonight|another)\b/i)||clock.hasTime||meal.days;
    if(have('P05','P06','P07')&&follow&&re(/哪|几点|何时|什么时候|时间|where|when|what time|open|close/))add('P05');
    if(have('F02','F03','F04','F05','F06','F07','F08','F09')&&re(/谁|何时建|哪年建|哪一年|who|when.*(?:built|complete)|what year/))add('F02');
    if(have('P01')&&re(/半夜|深夜|晚上|late at night|after 10|after midnight/))add('P04');
    if(re(/转人工|人工协助|人工服务|人工帮助|人工前台|本地前台|联系前台|前台.{0,4}(?:联系|在哪|怎么找)|找人|人工客服|真人|工作人员|speak (?:with|to)|real person|human|contact (?:your |the )?(?:front desk|reception)|call (?:the )?(?:desk|reception)|talk to|front desk|receptionist/))add('HUMAN');
    if(re(/设施|设备|服务项目|有哪些服务|有什么服务|facilities|amenities|what services/))add('FACILITIES');
    if(re(/交通|出行|路线|怎么去|怎么走|怎么到|transport|directions|get around|how (?:can|do) (?:we|i) get (?:to|there)/))add('TRAVEL');
    if(re(/谢谢|感谢|辛苦|谢谢你|thanks|thank you|cheers/))add('THANKS');
    if(re(/^(?:你们?好|您好|嘿|嗨|早上好|下午好|晚上好|hi\b|hey\b|hello\b|good (?:day|morning|afternoon|evening)|help\b)/))add('HELLO');
    if(!set.size&&follow&&prev.length&&q.length<=80&&!re(/泳池|健身|宠物|狗|猫|吸烟|空调|泳|健身房|spa\b|pet\b|gym|pool|dogs?|cats?|smok|air condition|food delivery/)){
      const previous=prev.filter(id=>/^[FP]\d\d$/.test(id)||id==='RATE');
      if(previous.length)add(previous.at(-1));
    }
    if(!set.size)add(re(/几点|时间|什么时候|营业时间|what time|hours|when .{0,5}open/)?'CLARIFY':'MORE');
  }
  const ordered=[...set];
  // If the guest first asks a stand-alone room question and only then asks
  // about bags, put the answer to the first question at the top.
  if(ordered[0]==='P03'&&ordered.includes('P01')&&action.arrive){
    const first=q.split(/[?？!！]/,1)[0];
    if(first.length<q.length&&bookingRequests(first).arrive&&!ownClock.P03.test(first)){
      ordered.splice(ordered.indexOf('P01'),1);ordered.unshift('P01');
    }
  }
  return ordered.slice(0,6);
}


const suggestions={
  P01:[['早到了可以寄放行李吗？','Can I leave my bags if I arrive early?'],['几点退房？','What time is check-out?']],
  P02:[['离店后还能寄存箱子吗？','Can you hold my bags after check-out?'],['前台可以帮忙叫车吗？','Can the front desk call a taxi?']],
  P03:[['退房以后也可以吗？','What about after I check out?'],['可以放过夜吗？','Can I leave them overnight?']],
  P04:[['正常几点入住？','When does check-in start?'],['有机场接驳吗？','Is there an airport shuttle?']],
  P05:[['周末十点一刻还来得及吗？','What about 10:15 am on Sunday?'],['房费里含早吗？','Is breakfast included in my rate?']],
  P06:[['早餐在哪里吃？','Where is breakfast served?'],['有素食吗？','Are there vegetarian options?']],
  P07:[['几点收餐？','When does breakfast finish?']],
  P08:[['洗衣房开到几点？','How late is the laundry open?'],['能加一条毛巾吗？','Could I get another towel?']],
  P09:[['房间无线网怎么连？','How do I connect to Wi-Fi?'],['有无障碍路线吗？','Is there a step-free route?']],
  P13:[['怎么打车？','Can I get a taxi?'],['怎么查地铁末班车？','How can I check the last metro?']],
  P14:[['从哪个地铁站能步行到酒店？','Which metro station can I walk from?'],['酒店电话是多少？','What is the hotel phone number?']],
  P15:[['风貌通小巴在哪里下车？','Where is the sightseeing minibus stop?'],['附近有什么散步路线？','Any ideas for a short walk?']],
  P16:[['哪个角度拍外景比较好？','Where can I take a photo of the building?'],['哪里坐风貌通小巴？','Where can I catch the sightseeing minibus?']],
  P17:[['酒店的具体地址是什么？','What is the hotel address?'],['深夜到店需要提前联系吗？','What if I arrive after midnight?']],
  P18:[['主住客需要年满几岁？','How old must the lead guest be?'],['儿童早餐怎么收费？','Is breakfast free for children?']],
  P22:[['哪站地铁下车？','Which metro station should I use?'],['附近有哪些街道？','Which streets are nearby?']],
  P25:[['早餐是自助还是单点？','Is breakfast a buffet or à la carte?'],['哪里可以拍外景？','Where can I take photos outside?']],
  F01:[['附近有散步路线吗？','Can you suggest a walking route?'],['大巴公和小巴公在哪边？','Which side is Xiao Bagong on?']],
  F02:[['什么时候变成酒店的？','When did it open as a hotel?'],['外墙是怎么修复的？','How was the facade restored?']],
  F03:[['谁建的巴公房子？','Who built Bagong House?'],['红砖是怎么修复的？','How were the red bricks restored?']],
  F04:[['老楼原来是做什么的？','What was it originally used for?'],['这栋楼是世界遗产吗？','Is it a World Heritage site?']],
  F05:[['展览馆能参观吗？','Can I visit the exhibition?'],['建筑有哪些特色？','What makes the architecture special?']],
  F06:[['附近有哪些街？','Which streets are nearby?'],['这栋楼谁建的？','Who built this place?']],
  F08:[['巴公房子和万里茶道有什么关系？','What is the connection with the Tea Road?'],['酒店电话是多少？','What is the hotel phone number?']],
  F10:[['没有订房可以参观吗？','Can I visit without booking a room?'],['建筑风格有什么特点？','What is special about the architecture?']],
  F11:[['巴公房子是谁建的？','Who built Bagong House?'],['酒店什么时间开业？','When did the hotel open?']],
  FACILITIES:[['无线网免费吗？','Is Wi-Fi free?'],['洗衣房在哪儿？','Where is the laundry room?']],
  TRAVEL:[['有机场接送吗？','Is there an airport shuttle?'],['车停在哪儿？','Where can I park?']],
  MORE:[['酒店电话是多少？','What is the hotel phone number?'],['附近有哪些街？','Which streets are nearby?']]
};

function clockLabel(t,lang){
  const h=Math.floor(t/60),m=t%60;
  const pad=n=>String(n).padStart(2,'0');
  return lang==='zh'?pad(h)+':'+pad(m):(h%12||12)+(m?':'+pad(m):'')+(h<12?' am':' pm');
}
function detail(id,q,t,lang,ids,meal){
 const pair=(zh,en)=>lang==='zh'?zh:en;
 if(id==='F01'&&lang==='en'&&/in chinese|chinese address|chinese (?:name|characters)|show .{0,12}(?:driver|taxi)/.test(q))return 'For your driver: 武汉风貌巴公邸酒店，武汉市江岸区洞庭街73号。';
 if(id==='P18'&&/婴儿床|加床|婴儿|宝宝|cot|crib|extra beds?|rollaway/.test(q)&&/(?:[2-9]|[二三四五六七八九])\s*(?:岁|years? old)|(?:1|一)岁半|(?:two|three|four|five) years? old/.test(q))return pair('超过1岁能否使用婴儿床及费用请向酒店核实。','Please check availability and pricing with the hotel for a cot beyond age 1.');
 if(id==='P05'&&/送到房间|送餐|房间吃|客房.{0,4}早|breakfast in (?:my|the|our) room|in room breakfast|delivered/.test(q))return pair('早餐能否送至客房尚未核实。','In-room breakfast is unconfirmed.');
 if(id==='P14'&&/充电|电车|新能源|charging|\bev\b/.test(q))return pair('充电设施未核实。','EV charging is unconfirmed.');
 if(id==='F08'&&/票价|买票|门票|多少钱|票务|ticket|how much|free|charge|收费|免费/.test(q))return pair('当前票价和是否免票尚未核实。','Current admission fees are unconfirmed.');
 if(id==='F03'&&/为什么|为何|why (?:is|was|did|are)/.test(q))return pair('报道记载了建筑的外观，没有交代这种设计的原因。','The reports describe the building’s appearance but don’t explain the reason for the design.');
 if(id==='P03'&&/过夜|隔夜|隔天|(?:第二天|明天|次日).{0,5}(?:再|取|领)|overnight|next day|(?:collect|pick(?: it| them)? up|retrieve).{0,25}tomorrow/.test(q))return pair('尚未核实能否跨夜存放。','Overnight storage is unconfirmed.');
 if(id==='P02'&&(extendStay.test(q)||t!==null&&t>720))return pair('延时需要先确认。','A later departure needs to be arranged in advance.');
 if(id==='P14'&&/预留|预约|保留|预订|订车位|保证|reserv|guarantee/.test(q))return pair('这里不能预订或保证车位。','I can’t reserve or guarantee a space.');
 if(t===null)return '';
 const mark=clockLabel(t,lang);
 if(id==='P03')return pair(mark+' 能否取件尚未核实。','Please confirm whether a '+mark+' pick-up is possible.');
 if(id==='P09')return pair(mark+' 能否使用暂时无法确认。','I can’t confirm access at '+mark+'.');
 if(id==='P05'){
   const day=meal.day,until=day==='weekend'?630:600;
   if(!day&&t>=600&&t<=630){
     if(t===600)return pair('10:00 是工作日早餐的结束时刻，周末仍在供应。','At 10 am, weekday service ends but weekend service continues.');
     if(t===630)return pair('10:30 是周末早餐的结束时刻，周一至周五已结束。','10:30 am is closing time at weekends. Weekday service ends earlier.');
     return pair(mark+' 周末仍在供应，周一至周五已结束。','At '+mark+' breakfast is still served on weekends, but weekday service has ended.');
   }
   const prefix=day==='weekend'?pair('周末','On weekends, '):day==='weekday'?pair('周一至周五','On weekdays, '):'';
   if(t>=420&&t<until)return prefix+pair(mark+' 在早餐时段内。',mark+' is within breakfast hours.');
   if(t===until)return prefix+pair(mark+' 正好结束，请提前到。',mark+' is closing time. Please arrive earlier.');
   return prefix+pair(mark+' 不在早餐时段内。',mark+' is outside breakfast hours.');
 }
 return '';
}
// In "arrive before lunch", lunch locates the arrival. Keep a separate
// restaurant request in the same question, including a second meal name.
function serviceWording(q){
 if(!/行李|寄存|放包|入住|退房|到达|到店|抵达|才到|就到|出发|离店|打车|叫车|接送|箱子|托管|背包|\b(?:bags?|suitcases?|backpacks?|luggage|baggage|arriv\w*|reaching|getting in|get there|drop off|pick up|depart\w*|check(?:ing|ed)? ?(?:in|out)|taxi|train|flight)\b/.test(q))return q;
 return q.replace(/\b(?:before|after|by|around|until|till|just past|right after)\s+(?:(?:our|my|the|a|an|early|late|having|eating)\s+){0,3}(?:lunch(?:time)?|dinner(?:time)?|breakfast)(?: time)?\b/g,' ')
  .replace(/(?:等|在|吃过|吃完|用过|用完)?(?:午饭|午餐|中饭|早饭|早餐|晚餐|晚饭)(?:时分|时候|时|以?前|以?后|之[前后]|左右)/g,' ').replace(/\s+/g,' ').trim();
}

// A listing establishes the fee, but does not establish the acceptance window.
// Refer to the guest's actual step instead of assuming every stay has the same terms.
function storageText(q,prev,lang,lead,original){
 const pair=(zh,en)=>lang==='zh'?zh:en;
 const early=/提前|在?入住(?:之|以)?前|还没入住|未到入住|没到入住|未办入住|拿.{0,3}之前|早到|早上|上午|中午前|早晨|早来|抵达|到店|(?:午饭|午餐|中饭|早饭|早餐)(?:之|以)?前|\b(?:before (?:check ?in|i check in|we check in|my room|getting|noon|lunch|breakfast|dinner|and after check ?out)|arriv\w*|getting in|early|ahead of check ?in|prior to check ?in)\b/.test(q);
 const after=/退了房|退完房|(?:退房|离店|结账)(?:之|以)?后|退房以后|办完退房|退房了|退房.{0,5}再寄|\b(?:after|following|once|when) (?:(?:i|we|my|the|our|i've|we've|have|already) )*check(?:ing|ed)? ?out\b|\b(?:i'm|we're|i am|we are|we've|i've) check(?:ing|ed)? ?out\b/.test(q)
   ||(prev.includes('P02')&&/之后|以后|after (?:that|it)/.test(q));
 if(lead&&/Overnight storage|跨夜/.test(lead))return pair('平台列有免费行李寄存，未注明最晚取件时间。若想次日再取，请先问酒店。','The service is listed as free. No collection deadline is published. Ask the hotel before leaving your bags overnight.');
 if(lead)return pair('平台列有免费行李寄存，未注明最晚取件时间。计划退房后再取，请先问酒店。','The listing shows free luggage storage. No collection deadline is published. Check with the hotel if you plan to return after check-out.');
 if(early&&!after)return pair('入住前想先放行李，请向酒店确认最早可寄存的时间。平台标注行李寄存免费，未注明最晚取件时间。','Luggage storage is listed as free. If you arrive early, ask the hotel when you can drop off your bags before check-in. No collection deadline is published.');
 if(after&&!early)return pair('退房后能否继续寄存、可存多久，请先向酒店确认。平台列有免费寄存，未注明最晚取件时间。','For storage after check-out, ask the hotel how long it can hold your bags. The service is listed as free. No collection deadline is published.');
 return original;
}

export function answer(raw,db,history=[],preference='zh'){
  const prev=Array.isArray(history)?history:[];
  const lang=language(raw,prev.locale||preference);
  if(looksSensitive(raw))return {blocked:true,lang,parts:[],context:[]};
  const q=normalize(raw);
  const wording=serviceWording(q);
  const meal=mealScope(wording,prev);
  // Interpret ordinary English clock references like "at 7" only when a
  // breakfast context is explicit. A date, room number or child's age isn't a clock.
  let timing=meal.clean;
  const mealIntent=/早餐|早饭|早膳|开餐|收餐|\bbreakfast\b/.test(wording)||prev.some(k=>['P05','P06','P07'].includes(k));
  if(mealIntent){
    timing=timing.replace(/\b(?:at|around)\s+([5-9]|1[01])(?=\s*(?:[,.?!]|$|and\b|still\b|on\b|for\b))/g,'at $1 am')
      .replace(/^(?:那|那就|what about |how about |and |at )?([5-9]|1[01])\s*(?:呢|吗|可以吗|ok|okay)?\s*[?？.。]*$/,'$1:00');
  }
  const historyForClock=prev.some(k=>['P05','P06','P07'].includes(k))&&!prev.includes('P05')?[...prev,'P05']:prev;
  const clock=clockScope(timing,historyForClock),ids=classify(wording,prev,clock,meal);
  const context=ids.filter(id=>/^[FP]\d\d$/.test(id)||id==='RATE');
  const mealTime=clock.when('P05')??(!clock.hasTime?meal.priorTime:null);
  Object.defineProperty(context,'locale',{value:lang});
  if(context.some(k=>['P05','P06','P07'].includes(k))){
    Object.defineProperty(context,'meal',{value:{day:meal.day,time:mealTime??(ids.includes('P06')?prev.meal?.time??null:null)}});
  }
  const parts=ids.map(id=>{
    const entry=db.entries.find(e=>e.id===id);
    const result={id,kind:entry?.kind||'information',sources:(entry?.source_ids||[]).map(k=>db.sources.find(s=>s.id===k))};
    for(const l of ['zh','en']){
      const lead=detail(id,q,id==='P05'?mealTime:clock.when(id),l,ids,meal);
      let content=entry?.['answer_'+l]??dynamic[id]?.[l==='zh'?0:1]??'';
      if(id==='P03')content=storageText(q,prev,l,lead,content);
      if(id==='P05'&&meal.day){
        const weekend=meal.day==='weekend';
        content=l==='zh'?((weekend?'周六、周日早餐时间为07:00–10:30。':'周一至周五早餐时间为07:00–10:00。')+'中西式单点，用餐地点和最后点单时间请向酒店确认。')
           :((weekend?'On Saturday and Sunday breakfast runs from 7 to 10:30 am.':'Monday to Friday breakfast runs from 7 to 10 am.')+' Chinese and Western dishes are served à la carte. Please ask the hotel about the venue and last orders.');
      }
      if(id==='F04'&&ids.includes('F02'))content=entry['after_origin_'+l]||content;
      if(id==='P02'&&lead)content=l==='zh'?'常规退房时间为中午12:00前。请向酒店确认晚退房的空房情况和费用。':'Please check out before noon (12 pm) unless the front desk confirms an extension and any extra charge.';
      if(id==='P11'&&/吸烟|抽烟|禁烟|无烟|烟区|smok(?:e|ing)/.test(q))content=l==='zh'?'携程标注公共区域禁烟并列有无烟楼层，Expedia 也标注禁烟。具体吸烟区请向酒店核实。':'Ctrip lists smoke-free public areas and non-smoking floors. Expedia also lists the property as smoke-free. Ask the hotel about designated smoking areas.';
      if(id==='P11'&&/叫醒|晨唤|morning call|wake ?up call/.test(q))content=l==='zh'?'携程列有叫醒服务。请直接联系酒店前台约定日期和时间，本页无法代为设置。':'Ctrip lists a wake-up service. Arrange the date and time with the hotel’s front desk. This guide cannot set a wake-up call.';
      if(id==='P09'&&/熨斗|挂烫|clothes steamer|\biron\b/.test(q))content=l==='zh'?'平台列有熨斗或挂烫机，另有收费的熨衣服务。使用方式与费用请向酒店确认。':'An iron or clothes steamer is listed, along with paid ironing service. Ask the hotel about access and charges.';
      if(id==='P25'&&/送餐|room service/.test(q))content=(l==='zh'?'平台列有送餐服务，菜单、开放时间及费用请向酒店核实。':'Room service is listed. Ask the hotel about the menu, hours and charges.');
      if(id==='P25'&&/咖啡|coffee shop|caf[eé]\b/.test(q))content=(l==='zh'?'平台列有咖啡厅，位置与营业时间请向酒店确认。':'A café is listed. Check its location and current hours with the hotel.');
      result[l]={label:entry?.['label_'+l]||(l==='zh'?'本地助手':'Local guide'),text:[lead,content].filter(Boolean).join(l==='zh'?'':' ')};
    }
    return {...result,...result[lang]};
  });
  const priority=['RATE','P11','P10','P12','P13','P14','P15','P22','P03','P04','P06','P07','P08','P09','P18','P19','P20','P21','P23','P24','P25','P01','P02','P05','F08','F01','F06','F10','F11','P16','LIVE','RECOMMEND','TRAVEL','P17'];
  const likely=priority.find(id=>ids.includes(id));
  const recommended=suggestions[ids.at(-1)]||suggestions[ids[0]]||suggestions.MORE;
  return {lang,parts,category:categoryMap[likely]||'general',context,suggestions:recommended,blocked:false};
}
