import {createVisit} from './visit.mjs';
import {$,el,categories,states,icon,showClock,localTime,api,confirmAction} from './common.mjs';
import {answer,language} from './engine.mjs';
import {looksSensitive,protectField} from './privacy.mjs';
let database,ui='zh',previous=[],turns=[],recommendations=[],request=null,busy=false,checking=false,manualCategory=false;
const ask=$('#ask'),stream=$('#stream'),category=$('#category'),welcome=$('#welcome');
const copy=(zh,en,lang=ui)=>lang==='zh'?zh:en;
const localized=(pair,lang=ui)=>pair[lang==='zh'?0:1];
const visit=createVisit({getData:()=>database,getLanguage:()=>ui,askNow,sourceElement});
const topics=[
 ['bag','行李寄存','Luggage storage','退房后还能寄存行李吗？几点前取？','Can I leave my bags after check-out? When do I need to collect them?'],
 ['cup','周末早餐','Weekend breakfast','周六早上10:15还有早餐吗？房费含早吗？','Can I have breakfast at 10:15 am on Saturday? Is it included?'],
 ['map','地铁与小巴','Metro & minibus','坐地铁到哪一站？风貌通小巴呢？','Which metro stop should I use? What about the sightseeing minibus?'],
 ['utensils','小酒馆与酒吧','Bistro & bar','巴公小酒馆和 1910 Bar 在哪儿？','Where are Le Marchand and 1910 Bar?'],
 ['book','万里茶道展览馆','Tea Route gallery','不是住客也能参观万里茶道展览馆吗？','Can I visit the Tea Route Exhibition Gallery if I am not staying here?'],
 ['arch','从公寓到酒店','The building','谁建的巴公房子？它哪天开业成了酒店？','Who built Bagong House and when did it open as a hotel?']
];
function selectLanguage(l){
  ui=l;document.documentElement.lang=l==='zh'?'zh-CN':'en';showClock(ui);
  document.querySelectorAll('[data-z]').forEach(e=>e.textContent=copy(e.dataset.z,e.dataset.e));
  $('#zh').setAttribute('aria-pressed',ui==='zh');$('#en').setAttribute('aria-pressed',ui==='en');
  setHint();visit.today(true);
  const old=category.value;category.replaceChildren();
  for(const [id,texts] of Object.entries(categories)){
    const option=el('option','',localized(texts));option.value=id;category.append(option);
  }
  category.value=old||'general';
  const box=$('#topics');box.replaceChildren();
  for(const [glyph,zh,en,qz,qe] of topics){
    const b=el('button','topic');
    b.append(icon(glyph),el('span','',copy(zh,en)),icon('arrowup'));
    b.title=copy(qz,qe);b.onclick=()=>askNow(copy(qz,qe));box.append(b);
  }
  for(const t of turns)if(t.result)renderAnswer(t,ui);
  showSuggestions();renderStatus();if(database)renderGuide();
}
$('#zh').onclick=()=>selectLanguage('zh');$('#en').onclick=()=>selectLanguage('en');
function sourceElement(src,l,terse=false){
  const link=el('a','source');link.href=src.url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
  const short=el('div');short.append(el('b','',copy(src.title,src.title_en,l)),icon('external'));
  link.append(short,el('small','',copy(src.publisher,src.publisher_en,l)+' · '+(src.accessed?copy('核对于 ','checked ',l):'')+src.date));
  if(!terse)link.append(el('small','',copy(src.basis_zh,src.basis_en,l)));
  link.title=src.title+' · '+src.date;return link;
}
function renderGuide(){
  const area=$('#guideList');area.replaceChildren();
  area.append(el('p','guideInfo',copy(database.notice_zh,database.notice_en)));
  const quick=el('div','visitActions');
  for(const [key,zh,en] of [['arrive','到店卡','Taxi card'],['photos','实景看楼','Photos'],['walk','街区漫步','Walks'],['phone','酒店电话','Hotel phone']]){
    const b=el('button','visitBtn',copy(zh,en));b.type='button';b.onclick=()=>{$('#guide').close();visit.open(key)};quick.append(b);
  }
  area.append(quick);
  const groups=[['入住退房','Arrival & departure'],['早餐','Breakfast'],['设施','Facilities'],['周边','Neighbourhood'],['交通','Transport'],['历史','History']];
  for(const [name,en] of groups){
    const data=database.entries.filter(e=>e.topic===name);
    const wrap=el('details'),summary=el('summary','',copy(name,en));summary.append(el('small','',String(data.length)));wrap.append(summary);
    for(const row of data){
      const unit=el('div','reference');unit.append(el('span','tag '+row.kind,copy(row.label_zh,row.label_en)),el('p','',copy(row.answer_zh,row.answer_en)));
      for(const key of row.source_ids)unit.append(sourceElement(database.sources.find(s=>s.id===key),ui,true));
      wrap.append(unit);
    }
    area.append(wrap);
  }
}
$('#openGuide').onclick=()=>{if(database)$('#guide').showModal()};
$('#closeGuide').onclick=()=>$('#guide').close();
function renderAnswer(turn,l){
  const host=turn.view;
  host.lang=l==='zh'?'zh-CN':'en';host.replaceChildren();
  const head=el('div','answerHead'),flip=el('button','flip');
  flip.append(icon('translate'),document.createTextNode(copy('English','中文',l)));
  flip.title=copy('查看英文回答','Show the answer in Chinese',l);
  flip.onclick=()=>renderAnswer(turn,l==='zh'?'en':'zh');
  head.append(el('b','',copy('住客助手','Guest assistant',l)),flip);host.append(head);
  const refs=new Map();
  for(const part of turn.result.parts){
    const segment=el('div','segment');segment.dataset.id=part.id;
    segment.append(el('span','tag '+part.kind,part[l].label),el('p','',part[l].text));host.append(segment);
    for(const s of part.sources)refs.set(s.id,s);
  }
  visit.actions(host,turn.result.parts,l);
  if(refs.size){
    const sources=el('div','sources');
    for(const s of refs.values())sources.append(sourceElement(s,l));
    if(turn.result.parts.some(part=>part.id.startsWith('F'))){
      host.append(sources);
    }else{
      const actions=host.querySelector('.inlineActions')||el('div','inlineActions');
      const expand=el('button','quietBtn foldSources');expand.type='button';
      const update=visible=>{
        sources.hidden=!visible;
        expand.setAttribute('aria-expanded',String(visible));
        const short=copy('查看依据','Sources',l)+' · '+refs.size;
        expand.replaceChildren(icon('book'),document.createTextNode(visible?copy('收起依据','Hide sources',l):short));
      };
      update(false);
      expand.onclick=()=>{
        update(sources.hidden);
        if(!sources.hidden)sources.scrollIntoView({block:'nearest'});
      };
      actions.append(expand);host.append(actions,sources);
    }
  }
}
function showSuggestions(){
  const wrap=$('#suggestions');wrap.hidden=!recommendations.length;wrap.replaceChildren();
  if(wrap.hidden)return;
  const l=turns.filter(t=>t.result).at(-1)?.view?.lang?.slice(0,2)||ui;
  for(const pair of recommendations){
    const button=el('button','suggestion',localized(pair,l));button.lang=l;button.onclick=()=>askNow(localized(pair,l));wrap.append(button);
  }
}
function warnSensitive(){
  ask.value='';const warning=$('#warning');warning.hidden=false;
  warning.textContent='检测到疑似证件信息，已在本页拦截并清除。请重新提问。 / Possible ID details blocked and cleared. Please rephrase.';
  resize();
}
protectField(ask,warnSensitive);
function setHint(){
 ask.placeholder=matchMedia('(max-width: 760px)').matches?copy('请输入问题…','Ask a question…'):copy('试试问「周六十点一刻还有早餐吗？」','Try “Is breakfast still open at 10:15 am on Saturday?”');
}
function resize(){ask.rows=1;if(ask.value&&ask.scrollHeight>44)ask.rows=Math.min(4,Math.ceil((ask.scrollHeight-16)/24))}
window.addEventListener('resize',()=>{setHint();resize()});
ask.addEventListener('input',()=>{if(ask.value.trim())$('#warning').hidden=true;resize()});
ask.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();askNow(ask.value)}});
function resetWelcome(){welcome.hidden=false;stream.replaceChildren(welcome);stream.scrollTop=0}
function addTurn(turn){
  welcome.hidden=true;turns.push(turn);stream.append(turn.wrap);
  if(turns.length>40){const item=turns.shift();item.wrap.remove()}
  requestAnimationFrame(()=>{
    if(turn.wrap.clientHeight>stream.clientHeight-12){
      stream.scrollTop+=turn.wrap.getBoundingClientRect().top-stream.getBoundingClientRect().top-10;
    }else stream.scrollTop=stream.scrollHeight;
  });
}
function askNow(value){
  if(!database)return;
  const q=value.trim();if(!q){ask.focus();return}
  if(looksSensitive(q)){warnSensitive();return}
  const result=answer(q,database,previous,ui);
  if(result.blocked){warnSensitive();return}
  $('#warning').hidden=true;ask.value='';resize();previous=result.context;
  const section=el('div','turn'),bubble=el('div','questionBubble',q);bubble.lang=result.lang;
  const view=el('article','answer');const turn={wrap:section,view,result};
  section.append(bubble,view);renderAnswer(turn,result.lang);addTurn(turn);
  recommendations=result.suggestions.filter(pair=>!pair.includes(q));showSuggestions();
  if(!request&&!manualCategory)category.value=result.category;
  if(!matchMedia('(max-width: 760px)').matches)ask.focus({preventScroll:true});
}
$('#question').addEventListener('submit',e=>{e.preventDefault();askNow(ask.value)});
$('#clear').onclick=async()=>{
  if((turns.length||ask.value)&&!(await confirmAction(copy('开始新对话？','Start a new chat?'),copy('本页提问与回答会清除，已有前台请求会保留。','This clears the conversation on this page. Your desk request stays open.'))))return;
  turns=[];previous=[];recommendations=[];ask.value='';resize();$('#warning').hidden=true;showSuggestions();resetWelcome();manualCategory=false;
  if(!request)category.value='general';
  if(request?.ticket?.reply)addReply(request.ticket);
  ask.focus({preventScroll:true});
};
function addReply(ticket){
 if(turns.some(t=>t.replyId===ticket.id))return;
 const wrap=el('article','turn staffReply');wrap.append(el('div','answerHead',copy('本地演示前台','Local demo desk',ticket.lang)+'  ·  '+ticket.id+'  ·  '+localTime(ticket.updated)),el('p','',ticket.reply));
 wrap.lang=ticket.lang;addTurn({wrap,replyId:ticket.id});
}
function remember(){
 // No guest question or answer is persisted. Restore an anonymous ticket on reload only.
 try{
   if(request)sessionStorage.setItem('bg.request',JSON.stringify({key:request.key,category:request.category,lang:request.lang}));
   else sessionStorage.removeItem('bg.request');
 }catch{}
}
function restore(){
 try{
  if(performance.getEntriesByType('navigation')[0]?.type==='reload'){
    const saved=JSON.parse(sessionStorage.getItem('bg.request'));
    if(saved&&/^g_[a-f0-9]{64}$/.test(saved.key)&&Object.hasOwn(categories,saved.category)&&['zh','en'].includes(saved.lang)){
      request={...saved,restoring:true};category.value=request.category;
    }
  }else sessionStorage.removeItem('bg.request');
 }catch{}
}
function renderStatus(){
 const s=$('#status'),hide=!request&&!busy;
 $('#requestBox').hidden=!hide;$('#actions').hidden=hide||busy;
 $('#retry').hidden=!request?.error;$('#end').disabled=busy;
 s.hidden=hide;s.replaceChildren();
 if(hide)return;
 const t=request?.ticket;
 if(t){
   const badge=el('div','ticketstatus '+t.state);badge.append(el('strong','',localized(states[t.state])),el('small','',t.id));s.append(badge);
   s.append(el('small','',localized(categories[t.category])+' · '+localTime(t.updated)));
 }
 if(busy||request?.restoring)s.append(el('p','pending',copy('正在连接本地前台…','Connecting to the local desk…')));
 if(request?.error){
   const error=request.error==='gone'?copy('前台已复位或请求已过期。请重新发送。','The desk was reset or this request expired. Please try again.'):
     request.error==='end'?copy('未能结束请求。请联网后重试。','Couldn’t end the request. Please reconnect and retry.'):
     t?copy('前台连接中断，以上为上次确认状态。','Disconnected. The last confirmed status is shown.'):
     copy('暂未收到前台确认，请重试。','No confirmation received. Please retry.');
   s.append(el('p','error',error));
 }
}
category.onchange=()=>{manualCategory=true};
function attachTicket(r,t){
 if(request!==r)return;
 const update=!r.ticket||r.ticket.updated!==t.updated||r.ticket.state!==t.state||r.error||r.restoring;
 r.ticket=t;r.error='';r.restoring=false;
 if(t.reply)addReply(t);if(update)renderStatus();
}
async function submitRequest(){
 if(busy)return;
 if(!request){
   const key='g_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
   const lang=turns.filter(t=>t.result).at(-1)?.result.lang||ui;
   request={key,category:category.value,lang};remember();
 }
 const current=request;busy=true;current.error='';renderStatus();
 try{const {ticket}=await api('request',{category:current.category,lang:current.lang},current.key);attachTicket(current,ticket)}
 catch{current.error='send'}
 finally{busy=false;renderStatus()}
}
async function poll(){
 const r=request;
 if(!r||busy||checking||r.error==='gone'||r.error==='send'&&!r.ticket)return;
 checking=true;
 try{
   const {ticket}=await api('status',{},r.key);
   if(r!==request||busy)return;
   if(ticket)attachTicket(r,ticket);
   else{r.ticket=null;r.error='gone';r.restoring=false;renderStatus()}
 }catch{
   if(r===request&&!busy&&r.error!=='offline'){r.error='offline';r.restoring=false;renderStatus()}
 }finally{checking=false}
}
async function finish(){
 if(!request||busy)return;
 if(!await confirmAction(copy('结束这次请求？','End this request?'),copy('本次匿名工单会从演示前台移除。页面里的回复可通过“新对话”清除。','This ticket will be removed from the demo desk. Start a new chat to clear the reply here.')))return;
 busy=true;renderStatus();
 try{
  if(request.error!=='gone')await api('end',{},request.key);
  request=null;remember();category.value='general';manualCategory=false;
 }catch{request.error='end'}
 finally{busy=false;renderStatus()}
}
$('#contact').onclick=submitRequest;$('#end').onclick=finish;
$('#retry').onclick=()=>{if(request?.error==='end')return finish();if(request?.ticket)return poll();submitRequest()};
selectLanguage(ui);restore();renderStatus();if(request)poll();
setInterval(poll,1250);window.addEventListener('online',poll);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
window.addEventListener('pagehide',()=>{ask.value='';turns=[];previous=[];recommendations=[];resetWelcome();showSuggestions()});
window.addEventListener('pageshow',e=>{if(e.persisted)poll()});
try{
 const response=await fetch('/guest32.json',{cache:'no-store'});
 if(!response.ok)throw Error('Unavailable');
 database=await response.json();renderGuide();visit.today(true);ask.disabled=false;$('#send').disabled=false;
}catch{
 const error=$('#warning');error.hidden=false;error.textContent='知识表暂不可用，请刷新重试。 / Guide unavailable. Please reload.';
 $('#topics').replaceChildren();
}


