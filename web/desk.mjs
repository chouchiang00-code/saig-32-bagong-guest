import {$,el,categories,states,icon,localTime,api,confirmAction} from './common.mjs';
import {looksSensitive,protectField} from './privacy.mjs';
let staff='',tickets=[],selected='',filter='all',saving=false,fetching=false,revision=0;
const reply=$('#reply');
const errors={
 pin:'口令不正确。请查看当前启动终端。',wait:'错误尝试较多，请等待一分钟后再试。',role:'前台会话已过期，请重新登录。',auth:'请重新输入本次启动口令。',
 gone:'这张工单已结束，请刷新列表。',claim:'请先接单。',replied:'本次请求已有回复，请刷新查看。',sensitive:'疑似证件信息已拦截，请重新编辑。',payload:'请检查回复内容。'
};
function warning(text){
 const el=$(staff?'#deskError':'#loginError');el.hidden=!text;el.textContent=text||'';
}
function showError(e){
 if(e.status===401||e.code==='role')lock();
 warning(errors[e.code]||'未能确认操作，请检查本地服务后重试。');
}
function lock(){
 staff='';revision++;tickets=[];selected='';reply.value='';$('#pin').value='';
 $('#workspace').hidden=true;$('#logout').hidden=true;$('#signIn').hidden=false;$('#queue').replaceChildren();$('#sent p').textContent='';$('#pin').focus();
}
$('#login').onsubmit=async e=>{
 e.preventDefault();
 const input=$('#pin');const pin=input.value.trim();input.value='';$('#enterDesk').disabled=true;warning('');
 try{
   const result=await api('login',{pin});staff=result.key;revision++;
   $('#signIn').hidden=true;$('#workspace').hidden=false;$('#logout').hidden=false;warning('');await refresh(true);
 }catch(e){showError(e);input.focus()}finally{$('#enterDesk').disabled=false}
};
$('#logout').onclick=async()=>{
 const key=staff;lock();
 try{await api('logout',{},key)}catch{warning('已清除本页口令。前台连接中断，服务端会话将自动过期。')}
};
function update(){
 const set=tickets.filter(t=>filter==='all'||filter===t.state);
 const box=$('#queue');
 box.replaceChildren();$('#count').textContent=tickets.length;
 if(!set.some(t=>t.id===selected)){selected=set[0]?.id||'';reply.value=''}
 if(!set.length)box.append(el('p','emptylist','此处暂时没有请求'));
 for(const t of set){
   const row=el('button','row');row.dataset.id=t.id;row.setAttribute('aria-pressed',t.id===selected);
   const top=el('div');top.append(el('b','',categories[t.category][0]),el('span','pill '+t.state,states[t.state][0]));
   const sub=el('div');sub.append(el('small','',t.id+'  ·  '+(t.lang==='zh'?'中文':'EN')),el('small','',localTime(t.created)));
   row.append(top,sub);row.onclick=async()=>{
     if(selected!==t.id&&reply.value.trim()&&!await confirmAction('切换工单？','未发送的回复会被清除。'))return;
     if(selected!==t.id)reply.value='';selected=t.id;warning('');update();
   };box.append(row);
 }
 const t=set.find(t=>t.id===selected);
 $('#empty').hidden=!!t;$('#ticket').hidden=!t;
 if(!t)return;
 $('#subject').textContent=categories[t.category].join('  /  ');
 $('#reference').textContent=t.id+'   ·   '+(t.lang==='zh'?'中文':'English')+'   ·   匿名请求';
 $('#stateBadge').className='pill '+t.state;$('#stateBadge').textContent=states[t.state][0];
 const timeline=$('#timeline');timeline.replaceChildren();
 for(const [label,when] of [['提交请求',t.created],['前台接单',t.accepted],['回复住客',t.state==='replied'?t.updated:null]]){
   const li=el('li',when?'done':'');li.append(icon(when?'check':'time'),el('strong','',label),el('small','',when?localTime(when):'待处理'));timeline.append(li);
 }
 suggestFacts(t);
 $('#claimBox').hidden=t.state!=='waiting';
 $('#replyForm').hidden=t.state!=='accepted';
 $('#langPrompt').textContent=t.lang==='zh'?'建议用中文':'建议用英文';
 $('#sent').hidden=t.state!=='replied';$('#sent p').textContent=t.reply||'';
 if(t.state!=='accepted')reply.value='';
}
async function refresh(force=false){
 if(!staff||fetching||saving)return;
 const rev=revision;fetching=true;
 try{
  const data=await api('list',{},staff);
  if(rev!==revision||saving)return;
  $('#network').className='online';$('#network').textContent='已连接 · 自动更新';
  if(force||JSON.stringify(data.tickets)!==JSON.stringify(tickets)){tickets=data.tickets;update()}
 }catch(e){
  if(rev!==revision)return;
  $('#network').className='error';$('#network').textContent='连接中断 · 显示上次状态';
  if(e.status===401||e.status===403)showError(e);
 }finally{fetching=false}
}
async function doAction(path,payload){
 if(!staff||saving)return;
 saving=true;revision++;const rev=revision;warning('');
 for(const b of document.querySelectorAll('#workspace button'))b.disabled=true;
 try{
   const data=await api(path,payload,staff);if(rev!==revision)return;
   if(path==='reset'){tickets=[];selected='';reply.value=''}
   else tickets=tickets.map(t=>t.id===data.ticket.id?data.ticket:t);
   if(filter!=='all'&&data.ticket?.state!==filter)setFilter('all');
   update();if(path==='claim')reply.focus();
 }catch(e){if(rev===revision)showError(e)}
 finally{saving=false;for(const b of document.querySelectorAll('#workspace button'))b.disabled=false;refresh()}
}
function setFilter(f){
 filter=f;document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===f));update();
}
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=async()=>{
 if(reply.value.trim()&&filter!==b.dataset.filter&&!await confirmAction('切换筛选？','离开当前工单后，未发送的回复会清除。'))return;
 setFilter(b.dataset.filter);
});
$('#reload').onclick=()=>{warning('');refresh(true)};
$('#claim').onclick=()=>doAction('claim',{id:selected});
protectField(reply,()=>{reply.value='';warning(errors.sensitive)});
$('#replyForm').onsubmit=e=>{
 e.preventDefault();
 const text=reply.value.trim();
 if(!text){warning('请先填写回复。');reply.focus();return}
 if(looksSensitive(text)){reply.value='';warning(errors.sensitive);return}
 doAction('reply',{id:selected,text});
};
$('#reset').onclick=async()=>{
 if(await confirmAction('复位本地演示？','本机演示前台所有工单及回复将清空。不会更改知识表或住客本页对话。'))doAction('reset',{confirm:'reset-demo'});
};
window.addEventListener('pagehide',lock);
window.addEventListener('online',()=>refresh(true));
setInterval(()=>refresh(),1250);


// References are read-only and selected by the anonymous category, never by the guest’s words.
let handbook,shownFacts='';
const relevant={arrival:['P01','P02','P04'],room:['P11','P09'],network:['P08'],luggage:['P03'],breakfast:['P05','P06','P25'],transport:['P12','P14','P15','P22'],visit:['F08','F10','P16'],booking:['RATE','P21'],general:['F11','F01','P17'],access:['P10']};
function suggestFacts(t){
 if(!handbook||!t||!staff)return;
 const key=t.id+'-'+t.lang+'-'+t.category;
 if(shownFacts===key)return;
 shownFacts=key;
 const box=$('#deskFacts'),panel=$('#deskGuide');
 panel.hidden=false;panel.open=false;box.replaceChildren();
 box.append(el('small','','供人工核对。请自行撰写回复，勿承诺库存、订单或送达。'));
 for(const id of relevant[t.category]||relevant.general){
    const item=handbook.entries.find(o=>o.id===id);if(!item)continue;
    const p=el('p','',item['answer_'+t.lang]);p.lang=t.lang;
    box.append(p);
    for(const key of item.source_ids){
      const src=handbook.sources.find(o=>o.id===key);if(!src)continue;
      const anchor=el('a','',src.publisher+' · '+(src.accessed?'核对 ':'')+src.date);
      anchor.href=src.url;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.referrerPolicy='no-referrer';
      box.append(anchor);
    }
 }
}
fetch('/guest32.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
  handbook=data;
  suggestFacts(tickets.find(v=>v.id===selected));
}).catch(()=>{$('#deskGuide').hidden=true});
