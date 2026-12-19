export const $=s=>document.querySelector(s);
export const el=(tag,className='',text='')=>{
  const e=document.createElement(tag); if(className)e.className=className;if(text)e.textContent=text;return e;
};
export const categories={
 general:['综合咨询','General enquiry'],room:['客房用品','Room supplies'],arrival:['入住与退房','Arrival & departure'],
 breakfast:['早餐与餐饮','Breakfast & food'],luggage:['行李寄存','Luggage storage'],transport:['交通与停车','Transport & parking'],
 access:['无障碍引导','Step-free access'],booking:['房价与预订','Rates & booking'],visit:['参观与周边','Visiting & walks'],network:['无线网络','Wi-Fi support']
};
export const states={waiting:['待接单','Waiting for the desk'],accepted:['已接单','Request accepted'],replied:['已回复','Reply received']};
const icons={
 camera:'M4 6h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 phone:'M3 3h5l2 5-3 3q2 4 6 6l3-3 5 2v5C12 23 1 12 3 3Z',
 route:'m3 10 18-7-7 18-3-8-8-3Z',
 copy:'M8 8h13v13H8zM15 5V3H3v12h2',
 down:'M12 3v12M7 10l5 5 5-5M3 15v5h18v-5',
 utensils:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M20 21V3c-3 0-5 4-5 11h5',

 bell:'M2 18h20M4 15a8 8 0 1 1 16 0zM12 7V4M10 4h4M5 21h14',
 external:'M14 4h6v6M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 chat:'M20 11c0 5-3 8-8 8H9l-5 2 1-5a8.3 8.3 0 0 1-2-5c0-5 4-8 9-8s8 3 8 8ZM8 11h.1M12 11h.1M16 11h.1',
 refresh:'M20 8V3m0 5h-5M4 16v5m0-5h5M20 8a9 9 0 0 0-16 0m16 8a9 9 0 0 1-16 0',
 shield:'M12 3C9 5 6 6 4 6v5c0 5 3 8 8 11 5-3 8-6 8-11V6c-2 0-5-1-8-3Zm-3 9 2 2 5-5',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14',
 send:'M3 11 21 3l-8 18-2-8-8-2ZM11 13 21 3',
 key:'M14 13a5.5 5.5 0 1 0-3-3L3 18v3h4v-3h3v-3l4-2Zm3-6h.1',
 cup:'M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 0 1 0 6h-2M3 21h16M7 5V3m4 2V2m4 3V3',
 bag:'M4 7h16v13H4zM9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M8 7v13m8-13v13M7 20v2m10-2v2',
 wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20v-.3',
 map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
 arch:'M2 20h20M4 17V10a8 8 0 0 1 16 0v7M8 17v-7a4 4 0 0 1 8 0v7M3 10h5m8 0h5m-9 0v7',
 translate:'M2 5h12M8 2v3m3 0c-1 6-4 9-9 11M5 9c1 3 4 5 6 6m2 6 4-11 5 11m-7-4h5',
 check:'m5 12 5 5L20 7',time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 arrowup:'M6 17 18 5M7 5h11v11'
};
export function icon(name){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 for(const [k,v]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))s.setAttribute(k,v);
 p.setAttribute('d',icons[name]||icons.arrow);s.append(p);return s;
}
document.querySelectorAll('[data-icon]').forEach(e=>e.replaceWith(icon(e.dataset.icon)));
export function showClock(lang='zh'){
 const clock=$('#clock');
 clock.replaceChildren(icon('time'),document.createTextNode((lang==='zh'?'武汉  ':'Wuhan  ')+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())));
}
showClock();
setInterval(()=>showClock(document.documentElement.lang==='en'?'en':'zh'),15000);
export function localTime(t){return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(t))}
export async function api(path,body={},key=''){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4500);
 try{
  const response=await fetch('/api/'+path,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(body),signal:ctrl.signal});
  const data=await response.json();
  if(!response.ok)throw Object.assign(Error(data.error),{code:data.error,status:response.status});
  return data;
 }finally{clearTimeout(timer)}
}
export function confirmAction(title,body){
 $('#confirmTitle').textContent=title;$('#confirmBody').textContent=body;
 const d=$('#confirm');d.returnValue='cancel';d.showModal();$('#cancel').focus();
 return new Promise(resolve=>{
  $('#cancel').onclick=()=>d.close('cancel');$('#ok').onclick=()=>d.close('ok');
  d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true});
 });
}
