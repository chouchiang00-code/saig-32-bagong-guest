import {$,el,icon} from './common.mjs';
// Public information only. No guest input, tickets, device location or telemetry.
const photos=[
 ['corner.jpg','Windmemories','2024-06-22','20240622 Banov Mansion 02.jpg','穹顶下的红砖街角','The dome on the corner','抬头看街角，圆顶下方的红砖、浅色立柱和拱券勾出了老楼的轮廓。','Look above the corner for the dome, red brick, pale columns and arches.','F03'],
 ['year.jpg','Windmemories','2024-06-22','20240622 Banov Mansion 01.jpg','找一找墙上的 1910','Find the date on the wall','看三层窗户上方的椭圆形饰牌。1910 是公寓的建成年份，酒店于 2024 年 12 月 5 日开业。','Look for the oval plaque above the upper windows. The apartments were completed in 1910. The hotel opened on 5 December 2024.','F04'],
 ['sky.png','Saigyouji-Noriko','2024-05-26','20240526-巴公房子-正面.png','从高处看三角街区','The triangular street plan','两条街在红砖楼前交汇。靠兰陵路的是大巴公，靠黎黄陂路的是小巴公。','Two streets meet at the tip of the red-brick building. Da Bagong faces Lanling Road and Xiao Bagong faces Lihuangpi Road.','F06']
];
export function publicLink(url,label,css='outside'){
 const a=el('a',css,label),u=new URL(url);
 if(!['https:','tel:'].includes(u.protocol))throw new TypeError('Unsupported public link');
 a.href=u.href;a.referrerPolicy='no-referrer';a.rel='noopener noreferrer';
 if(u.protocol==='https:')a.target='_blank';
 return a;
}
export function breakfastFor(instant=new Date()){
 const day=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'Asia/Shanghai'}).format(instant);
 const n=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].indexOf(day);
 return {en:day,zh:'周'+'日一二三四五六'[n],end:n===0||n===6?'10:30':'10:00'};
}
export function createVisit({getData:db,getLanguage:lang,askNow,sourceElement}){
 const tr=(zh,en,l=lang())=>l==='zh'?zh:en;
 const row=id=>db().entries.find(r=>r.id===id),source=id=>db().sources.find(s=>s.id===id);
 const modal=$('#placeDialog'),body=$('#placeBody'),heading=$('#placeTitle');
 let current='',photo=0,dayShown='';
 const button=(text,callback,css='visitBtn',glyph='')=>{
   const b=el('button',css);b.type='button';if(glyph)b.append(icon(glyph));
   b.append(el('span','',text));b.onclick=callback;return b;
 };
 function outgoing(src,caption,css='visitBtn'){
   const a=publicLink(source(src).url,caption,css);a.append(icon('external'));return a
 }
 function refs(ids,l=lang()){
   const set=new Set(ids.flatMap(id=>row(id)?.source_ids||[])),list=el('div','sources smallrefs');
   for(const id of set)list.append(sourceElement(source(id),l,true));
   return list
 }
 function ask(zh,en){if(modal.open)modal.close();askNow(tr(zh,en))}
 function today(force=false){
   if(!db())return;
   const date=breakfastFor(),key=date.en+lang();
   if(!force&&dayShown===key)return;
   dayShown=key;
   const area=$('#today');area.replaceChildren();
   for(const [label,value,zh,en] of [
    [tr('办理入住','Check-in'),'15:00','几点开始办理入住？','When can I check in?'],
    [tr('退房截止','Check-out'),'12:00','最迟几点要退房？','When do I need to check out?'],
    [tr(date.zh+'早餐',date.en.slice(0,3)+' breakfast'),'07:00–'+date.end,date.zh+'早餐到几点？','When is breakfast on '+date.en+'?']
   ]){
     const b=el('button','at-a-glance');b.type='button';b.append(el('span','',label),el('b','',value));b.onclick=()=>ask(zh,en);area.append(b);
   }
   const hint=el('small','todaySource',tr('武汉当地时间 · 订房平台信息','Wuhan local time · Booking listings'));
   hint.append(' · ',outgoing(lang()==='zh'?'CTRIP':'TRIP',tr('来源','Source'),'tiny'));area.append(hint)
 }
 function arrive(){
   const h=db().hotel;
   heading.textContent=tr('到店卡与导航','Taxi card & directions');
   $('#placeKicker').textContent='73 DONGTING STREET';
   const box=el('div','taxibox'),left=el('div','destination');
   left.append(el('small','','给司机看 · Show your driver'),el('h3','',h.name_zh),el('p','addrZh',h.address_zh),el('p','addrEn',h.name_en),el('p','addrEn',h.address_en));
   left.lang='zh-CN';left.querySelectorAll('.addrEn').forEach(e=>e.lang='en');
   const figure=el('figure','public-qr'),image=el('img');
   image.width=145;image.height=145;image.alt=tr('扫码打开酒店高德地图地点页','Scan to open the hotel on Amap');image.src='/location.svg';
   figure.append(image,el('figcaption','',tr('扫码看高德地图','Scan for Amap')));
   box.append(left,figure);body.append(box);
   const action=el('div','visitActions'),status=el('p','copyStatus');status.role='status';
   const duplicate=button(tr('复制中文地址','Copy Chinese address'),async()=>{
     try{
       await navigator.clipboard.writeText(h.name_zh+' · '+h.address_zh);
       status.textContent=tr('已复制酒店名与中文地址。','Hotel name and Chinese address copied.');
     }catch{
       const range=document.createRange();range.setStartBefore(left.querySelector('h3'));range.setEndAfter(left.querySelector('.addrZh'));
       const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
       status.textContent=tr('地址已选中，请长按或按 Ctrl+C 复制。','Address selected. Long-press or use Ctrl+C to copy.');
     }
   },'visitBtn','copy');
   duplicate.id='copyAddress';
   const down=el('a','visitBtn');down.href='/arrival-card.svg';down.download='Bagong-House-到店卡.svg';down.id='saveCard';
   down.append(icon('down'),el('span','',tr('保存到店卡','Save card')));
   action.append(outgoing('MAP',tr('高德地图','Open Amap'),'visitBtn filled'),duplicate,down);
   body.append(action,status,el('p','quiet',tr('扫码或点击地图将打开高德的酒店地点页，自行选择起点。下车位置请按当日道路情况与酒店确认。','The map and QR open the hotel’s public Amap listing. Choose your own starting point. Check the drop-off point with the hotel.')));
   const rail=el('div','routes');
   for(const [id,title] of [['P15',tr('地铁到店','Metro')],['P22',tr('风貌通小巴','Sightseeing minibus')]]){
     const r=el('section','place-note');r.append(el('h3','',title),el('p','',row(id)['answer_'+lang()]));rail.append(r)
   }
   body.append(rail,button(tr('查看酒店电话','Show hotel phone'),()=>open('phone'),'plainAction','phone'),refs(['F01','P15','P22']));
 }
 function phone(){
   heading.textContent=tr('联系实际酒店','Contact the hotel');
   $('#placeKicker').textContent='HOTEL BANOV TOWNSCAPE WUHAN';
   const h=db().hotel,card=el('div','phonePanel');
   card.append(el('p','',h.name_zh),el('strong','',h.phone),el('p','',h.phone_international+' · '+tr('前台 24 小时','24-hour front desk')));
   const actions=el('div','visitActions'),call=publicLink('tel:'+h.phone_international.replaceAll(' ',''),tr('用电话应用拨号','Open phone app'),'visitBtn filled');
   call.id='hotelNumber';call.prepend(icon('phone'));
   actions.append(call,outgoing(lang()==='zh'?'CTRIP':'TRIP',tr('查看订房平台','Hotel listing')));
   body.append(card,el('p','quiet',tr('高德和携程列出了这个酒店公开电话。点拨号才会调用本机电话应用，可能产生通话费用。演示前台仅处理本地工单。','Amap and Ctrip list this number. The phone app opens only if you choose to dial. Calling charges may apply. The demo desk handles local tickets only.')),actions,button(tr('查看到店卡','Show the taxi card'),()=>open('arrive'),'plainAction','route'),refs(['P17','F11']));
 }

 function walk(){
   heading.textContent=tr('从红砖街角出发','A walk around Bagong House');
   $('#placeKicker').textContent='HANKOU / A SHORT WALK';
   body.append(el('p','quiet',tr('按兴趣选一段，室内参观请先确认。','Choose a stop to explore. Check before entering indoor areas.')));
   const trail=el('ol','walks');
   for(const [id,title] of [['F10',tr('黎黄陂路 · 看穹顶','Lihuangpi Road · The dome')],['P16',tr('胜利街路口 · 读街巷','Shengli Street · Streetscape')],['F06',tr('兰陵路 · 分辨大、小巴公','Lanling Road · The two wings')],['F08',tr('大巴公中庭 · 万里茶道展览馆','Da Bagong · Tea Route Exhibition Gallery')]]){
     const li=el('li');li.append(el('h3','',title),el('p','',row(id)['answer_'+lang()]));trail.append(li);
   }
   const actions=el('div','visitActions');actions.append(button(tr('实景看楼','Photo walk'),()=>open('photos'),'visitBtn filled','camera'),outgoing('MAP',tr('地图定位','Map')),button(tr('咨询参观','Visitor access'),()=>ask('不是住客也能进万里茶道展览馆吗？','Can I visit the Tea Route Exhibition Gallery if I am not staying here?')));
   body.append(trail,actions,refs(['F10','P16','F06','F08']));
 }
 function photosPage(){
   const [file,by,date,title,zh,en,desc,descEn,id]=photos[photo];
   heading.textContent=tr(zh,en);$('#placeKicker').textContent='BAGONG HOUSE   /   0'+(photo+1)+'   OF   03';
   const image=el('img','largePhoto');image.alt=tr(zh,en);image.src='/'+file;
   const gallery=el('figure','galleryScene'),cap=el('figcaption');
   const licence=publicLink('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0 International');
   const link=publicLink('https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(title.replaceAll(' ','_')),title);
   cap.append(el('p','',tr(desc,descEn)),el('div','byline','© '+by+' · '+date+' · Wikimedia Commons'));
   const credit=el('div','byline');credit.append(link,' · ',licence);cap.append(credit);gallery.append(image,cap);
   const buttons=el('div','visitActions carousel');
   function shift(add){photo=(photo+add+photos.length)%photos.length;draw();body.querySelector(add>0?'#nextPhoto':'#prevPhoto')?.focus({preventScroll:true})}
   const prev=button(tr('上一张','Previous'),()=>shift(-1));prev.id='prevPhoto';
   const next=button(tr('下一张','Next'),()=>shift(1));next.id='nextPhoto';
   buttons.append(prev,button(tr('查看街区路线','View the walk'),()=>open('walk'),'visitBtn filled'),next);
   body.append(gallery,buttons,el('p','quiet',tr('三张照片均摄于酒店开业前，按署名－相同方式共享 4.0 许可展示。','All three photos predate the hotel opening and are shown under CC BY-SA 4.0.')),refs([id]));
 }
 function draw(){
   body.replaceChildren();modal.dataset.page=current;
   if(current==='arrive')arrive();
   else if(current==='phone')phone();
   else if(current==='walk')walk();
   else photosPage();
   modal.scrollTop=0
 }
 function open(what){
   if(!db())return;
   current=what;
   if(what==='photos')photo=0;
   draw();
   if(!modal.open)modal.showModal();
   $('#closePlace').focus({preventScroll:true})
 }
 $('#openArrival').onclick=()=>open('arrive');$('#openPhotos').onclick=()=>open('photos');
 $('#showPhone').onclick=()=>open('phone');$('#openWalk').onclick=()=>open('walk');
 $('#closePlace').onclick=()=>modal.close();
 modal.addEventListener('keydown',e=>{
   if(current==='photos'&&['ArrowRight','ArrowLeft'].includes(e.key)){
     e.preventDefault();$(e.key==='ArrowRight'?'#nextPhoto':'#prevPhoto').click()
   }
 });
 function actions(host,parts,l){
   const ids=parts.map(p=>p.id),has=(...keys)=>keys.some(k=>ids.includes(k)),buttons=el('div','inlineActions');
   if(has('F01','F06','P12','P13','P14','P15','P22','F11','TRAVEL'))buttons.append(button(tr('到店卡与导航','Taxi card & map',l),()=>open('arrive'),'quietBtn','route'));
   if(has('F02','F03','F04','F05','F06','F07','F10','F11'))buttons.append(button(tr('看建筑实景','View photos',l),()=>open('photos'),'quietBtn','camera'));
   if(has('F08','P16','F01','F10'))buttons.append(button(tr('街区漫步','Street walk',l),()=>open('walk'),'quietBtn','map'));
   if(has('RATE','F09'))buttons.append(outgoing(l==='zh'?'CTRIP':'TRIP',tr('查房价与日期','Check rates & dates',l),'quietBtn'));
   if(has('P01','P02','P03','P04','P06','P07','P08','P09','P10','P11','P14','P17','P18','P19','P20','P21','P23','P24','P25','F08','RATE','MORE'))buttons.append(button(tr('酒店电话','Hotel phone',l),()=>open('phone'),'quietBtn','phone'));
   if(buttons.childElementCount)host.append(buttons);
 }
 setInterval(()=>today(),30000);
 return {today,actions,open};
}

