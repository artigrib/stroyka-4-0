'use strict';
const $=id=>document.getElementById(id);
const all=s=>[...document.querySelectorAll(s)];
const lang=document.documentElement.lang;
const t=JSON.parse($('translations').textContent);
const loc={cs:'cs-CZ',en:'en-GB',de:'de-DE'}[lang];
const date=(v)=>new Date(v+'T12:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fmt=(d,options)=>new Intl.DateTimeFormat(loc,{...options,timeZone:'UTC'}).format(d);
const full=v=>fmt(date(v),{day:'numeric',month:'long',year:'numeric'});
const startOfMonth=v=>v.slice(0,7)+'-01';
const addMonth=(v,n)=>{const a=date(startOfMonth(v));a.setUTCMonth(a.getUTCMonth()+n);return iso(a)};
let start=today(),end=iso(new Date(date(start).getTime()+365*86400000)),month=startOfMonth(start);
let days={},chosen='',sheetMode=false,online=false,busy=false,editing=false,manager=false,pending=new Set(),revision=0;
// All arithmetic is on Prague calendar dates, never on a visitor's local clock.
const shift=(day,n)=>iso(new Date(date(day).getTime()+n*86400000));
const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(date(v).getTime())&&iso(date(v))===v;
const lengthOptions=all('input[name="length"]'),custom=$('day-count');
const rangeFormat=new Intl.DateTimeFormat(loc,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const blocked=state=>['busy','hold','service'].includes(state);
const slots=new Map();
let duration=0,span=1,validLength=true,changed=false;
const finish=key=>shift(key,span-1);
const interval=key=>span===1?full(key):rangeFormat.formatRange(date(key),date(finish(key)));
const dateLabel=()=>span===1?t.dateLabel:t.window;
const dayState=key=>days[key]==='service'&&!editing?'busy':days[key]||'ask';
const durationText=()=>duration===0?t.type0:String(span);
function indexSlots(){
 const choice=lengthOptions.find(el=>el.checked);
 duration=Number(choice.value);
 $('custom-length').hidden=duration!==4;
 custom.disabled=duration!==4;
 validLength=duration!==4||custom.validity.valid;
 custom.setAttribute('aria-invalid',String(!validLength));
 $('length-error').hidden=validLength;
 span=duration===4&&validLength?custom.valueAsNumber:duration===4?1:duration||1;
 $('duration-summary').textContent=!validLength?t.invalidCount:duration?t.duration+' · '+durationText():t.addDays;
 // Count the two kinds of uninterrupted runs separately. Missing days can be
 // requested, but only explicit 'free' entries qualify for the next opening.
 slots.clear();
 let possible=0,free=0;
 for(let key=end;key>=start;key=shift(key,-1)){
   const state=days[key];
   possible=blocked(state)?0:possible+1;
   free=state==='free'?free+1:0;
   if(possible>=span)slots.set(key,free>=span?'free':'ask');
 }
 if(chosen&&!slots.has(chosen)){changed={first:chosen,last:finish(chosen)};chosen=''}
}
const earliest=()=>$('delivery').value>start?$('delivery').value:start;
const fitsDeadline=key=>key>=earliest()&&(!$('due').value||finish(key)<=$('due').value);
function nextSlot(){
 if(!online||!validLength||editing||incompleteDelivery||incompleteDue||$('delivery').validity.badInput||$('due').validity.badInput)return '';
 let first='';
 for(const [key,state] of slots)if(state==='free'&&fitsDeadline(key))first=key;
 return first;
}
const mobile=()=>/iPhone|iPad|Android|iPod|Mobile/i.test(navigator.userAgent)||navigator.userAgent.includes('Macintosh')&&navigator.maxTouchPoints>1;
const phone='+420602391879';
const menu=$('nav-toggle');
const menuOpen=()=>menu.getAttribute('aria-expanded')==='true';
function setMenu(open){menu.setAttribute('aria-expanded',String(open))}
menu.addEventListener('click',()=>setMenu(!menuOpen()));
document.addEventListener('click',event=>{if(!menu.contains(event.target))setMenu(false)});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&menuOpen()){setMenu(false);menu.focus()}
});
document.addEventListener('focusin',event=>{
 if(!menu.contains(event.target)&&!$('sections').contains(event.target))setMenu(false);
});
// Preserve the visual order for keyboard users on both sides of the breakpoint.
const compactHeader=window.matchMedia?.('(max-width: 68rem)');
if(compactHeader){
 const mast=menu.parentElement,sections=$('sections');
 const placeMenu=()=>{
   setMenu(false);
   if(compactHeader.matches)mast.append(menu,sections);
   else document.querySelector('.brand').after(menu,sections)
 };
 placeMenu();compactHeader.addEventListener?.('change',placeMenu);
}

let resumeManager=null,restoredLayer=0,incompleteDue=false,incompleteDelivery=false;
const urgentPage=document.body.dataset.variant==='zaskok';
$('response-field').hidden=!urgentPage;
const notesPanel=$('notes').closest('details');
const links=all('.languages a');
links.forEach(a=>{
 const id=a.hreflang;
 if(id===lang)a.setAttribute('aria-current','page');
 a.addEventListener('click',()=>{
   try{sessionStorage.setItem('kitchenSwitch',JSON.stringify({id,chosen,changed,month,duration,dayCount:custom.value,notesOpen:notesPanel.open,layer:activeLayer,
     admin:editing&&!sheetMode&&!busy?[...pending].map(key=>[key,days[key]||'ask']):null,
     deliveryText:$('delivery-text').value,dueText:$('due-text').value,
     delivery:$('delivery').value,reply:$('answer-by').value,incompleteDelivery:incompleteDelivery||$('delivery').validity.badInput,daysOpen:$('more-days').open,incompleteDue:incompleteDue||$('due').validity.badInput,precheck:$('site-check').checked,multi:$('multi').value,coordinate:$('coordinate').checked,notes:$('notes').value,due:$('due').value,area:$('area').value,type:$('type').value,at:Date.now()}))}catch{}
 });
});
function localLinks(){
 const segment=document.body.dataset.variant;
 for(const a of links)a.href=(segment&&segment!=='base'?location.pathname+'?lang='+a.hreflang:(a.hreflang==='cs'?'index':a.hreflang)+'.html')+location.hash
}
window.addEventListener('hashchange',localLinks);localLinks();
function openPrivacy(){
 if(location.hash==='#privacy'){
  $('privacy').open=true;
  $('privacy').scrollIntoView()
 }
}
window.addEventListener('hashchange',openPrivacy);openPrivacy();
document.querySelector('.notice a').addEventListener('click',()=>{$('privacy').open=true});
try{
 const saved=JSON.parse(sessionStorage.getItem('kitchenSwitch'));sessionStorage.removeItem('kitchenSwitch');
 if(saved&&saved.id===lang&&Date.now()-saved.at<300000){
   if(validDay(saved.chosen)&&saved.chosen>=start&&saved.chosen<=end)chosen=saved.chosen;
   if(validDay(saved.changed?.first)&&validDay(saved.changed?.last))changed=saved.changed;
   else if(validDay(saved.chosen)&&!chosen)changed={first:saved.chosen,last:saved.chosen};
   const lengthChoice=lengthOptions.find(el=>Number(el.value)===saved.duration);
   if(lengthChoice)lengthChoice.checked=true;
   // Do not restore a validation error without the partial text that caused it.
   incompleteDue=!!(saved.incompleteDue&&saved.dueText);
   incompleteDelivery=!!(saved.incompleteDelivery&&saved.deliveryText);
   if(incompleteDelivery)$('delivery-text').value=saved.deliveryText;
   if(incompleteDue)$('due-text').value=saved.dueText;
   $('more-days').open=saved.daysOpen??!!saved.duration;
   $('delivery').value=saved.delivery||'';$('answer-by').value=saved.reply||'';
   if(typeof saved.dayCount==='string')custom.value=saved.dayCount;
   if(/^\d{4}-\d{2}-01$/.test(saved.month)&&saved.month>=startOfMonth(start)&&saved.month<=end)month=saved.month;
   $('area').value=saved.area.slice(0,80);$('type').value=saved.type;$('due').value=saved.due||'';$('multi').value=saved.multi||'';$('notes').value=saved.notes||'';$('site-check').checked=!!saved.precheck;$('coordinate').checked=!!saved.coordinate;notesPanel.open=saved.notesOpen??Boolean(saved.notes||saved.coordinate);
   if(Array.isArray(saved.admin))resumeManager=saved.admin.slice(0,60);
   if(Number.isInteger(saved.layer)&&saved.layer>=0&&saved.layer<3)restoredLayer=saved.layer;
 }
}catch{}
function message(){
 const campaign=document.body.dataset.variant||'base';
 const reference=campaign.includes('_')?'Ref. '+campaign.toUpperCase().replace('_','-'):'';
 return [t.hello,$('delivery').value?t.delivery+' · '+full($('delivery').value):'',chosen?dateLabel()+' · '+interval(chosen)+' · '+t[slots.get(chosen)]:!$('due').value&&!$('delivery').value?t.noDate:'',duration?t.duration+' · '+durationText():'',urgentPage&&$('answer-by').value.trim()?t.answerBy+' '+$('answer-by').value.trim():'',$('due').value?t.deadline+' · '+full($('due').value):'',$('type').value!=='0'?t.type+' · '+$('type').selectedOptions[0].textContent:'',$('area').value.trim()?t.area+' · '+$('area').value.trim():'',$('type').value==='5'?$('multi').value.trim():'',$('notes').value.trim(),$('site-check').checked?t.checkMessage:'',$('coordinate').checked?t.coordinate:'',t.question,reference].filter(Boolean).join('\n')
}
// All handoffs use the same draft. No enquiry is stored on the calendar server.
const phoneMode=mobile();
const handoff=$('wa-send'),qrDialog=$('qr-dialog'),qrOpen=$('qr-open');
const chatUrl=body=>'https://wa.me/'+phone.slice(1)+'?text='+encodeURIComponent(body);
const browserUrl=body=>'https://web.whatsapp.com/send?phone='+phone.slice(1)+'&text='+encodeURIComponent(body);
function setLink(el,url){
 if(url){el.href=url;el.removeAttribute('aria-disabled')}
 else{el.removeAttribute('href');el.setAttribute('aria-disabled','true')}
}
const waLabel=phoneMode?t.contactWa:t.webWa;
$('wa-label').textContent=waLabel;
if(!phoneMode)$('brief-wa').textContent='WhatsApp Web';
handoff.setAttribute('aria-label',waLabel);
if(!phoneMode)handoff.setAttribute('target','_blank');
handoff.hidden=false;
$('copy-number').hidden=phoneMode;
$('copy-number').setAttribute('aria-label',t.deskWa);
qrOpen.hidden=phoneMode;
all('[data-wa]').forEach(b=>{
 const label=waLabel;
 b.setAttribute('aria-label',label);b.title=label
});
function conflictText(){
 const {first,last}=changed;
 if(first===last)return full(first)+' · '+t.changed;
 return rangeFormat.formatRange(date(first),date(last))+' · '+t.windowChanged
}
function compose(){
 $('date-label').textContent=dateLabel();
 $('chosen').textContent=chosen?interval(chosen):changed?t.chooseAgain:t.noDate;
 $('expired').hidden=!changed;
 $('conflict-reason').textContent=changed?conflictText():'';
 $('window-status').hidden=!chosen||!validLength;
 $('window-status').textContent=chosen?t[slots.get(chosen)]+(duration?' · '+t.duration+' · '+durationText():''):'';
 $('clear').hidden=!chosen;
 $('multi-field').hidden=$('type').value!=='5';
 const deadline=$('due'),delivery=$('delivery');
 deadline.min=finish(chosen&&chosen>earliest()?chosen:earliest());
 const beforeDelivery=!!(chosen&&delivery.value&&chosen<delivery.value);
 const missingDelivery=incompleteDelivery||delivery.validity.badInput;
 const wrong=missingDelivery||beforeDelivery||incompleteDue||deadline.validity.badInput||Boolean(deadline.value&&(deadline.value<deadline.min||!validDay(deadline.value)));
 $('error-reason').textContent=missingDelivery||incompleteDue||deadline.validity.badInput?t.incompleteDate:beforeDelivery?t.whenDelivered:t.invalidWindow;
 delivery.setAttribute('aria-invalid',String(!!(beforeDelivery||missingDelivery)));
 $('drop-date').hidden=!!(beforeDelivery||missingDelivery);
 deadline.setAttribute('aria-invalid',String(wrong&&!beforeDelivery&&!missingDelivery));
 for(const field of [delivery,deadline])$(field.id+'-text').setAttribute('aria-invalid',field.getAttribute('aria-invalid'));
 $('date-error').hidden=!wrong;
 const body=wrong||changed||!validLength?'':message();
 setLink($('mail'),!body?'':'mailto:artis.ai.2049@gmail.com?subject='+encodeURIComponent(t.subject)+'&body='+encodeURIComponent(body.replaceAll('\n','\r\n')));
 setLink(handoff,!body?'':phoneMode?chatUrl(body):browserUrl(body));
 qrOpen.disabled=!body;
 const offerCopy=body&&($('mail').href.length>1800||handoff.href.length>1800);
 $('long-draft').hidden=!offerCopy;
 if($('draft-body').value!==body){
   $('draft-body').value=body;$('draft-status').textContent=''
 }
 if(qrDialog.open){
   if(!body||qrDate!==chosen)qrDialog.close();
   else renderQr(body)
 }
 all('.copyhint').forEach(h=>h.hidden=true)
}
function focusDate(){($('delivery').getAttribute('aria-invalid')==='true'?$('delivery-text'):$('due-text')).focus()}
$('fix-date').onclick=focusDate;
$('drop-date').onclick=()=>{incompleteDue=false;$('due').value='';$('due-text').value='';compose();draw();$('due-text').focus()};
$('copy-draft').onclick=async()=>{
 const field=$('draft-body'),text=field.value;
 if(!text)return;
 try{
  await navigator.clipboard.writeText(text);
  if(field.value===text)$('draft-status').textContent=t.draftDone
 }catch{
  field.focus();field.select?.();$('draft-status').textContent=t.draftFail
 }
};
let qrDate='';
function clearQr(){
 $('qr-box').hidden=true;
 $('qr-ink').removeAttribute('d');
}
function renderQr(body){
 clearQr();
 const url=chatUrl(body);
 if(url.length>2953){$('qr-help').textContent=t.qrLong;return}
 try{
   const matrix=makeQrMatrix(url);
   const size=matrix.length+8; // Four blank modules on each edge.
   const runs=[];
   for(const [y,row] of matrix.entries()){
     for(let x=0;x<row.length;){
       if(!row[x]){x++;continue}
       const from=x++;
       while(row[x])x++;
       const length=x-from;
       runs.push('M'+(from+4)+' '+(y+4)+'h'+length+'v1h-'+length+'z')
     }
   }
   const svg=$('qr-image');
   svg.setAttribute('viewBox','0 0 '+size+' '+size);
   svg.style.width=(size*Math.max(3,Math.floor(440/size)))+'px';
   $('qr-ink').setAttribute('d',runs.join(''));
   $('qr-help').textContent=t.qrHelp;
   $('qr-box').hidden=false
 }catch{
   $('qr-help').textContent=t.qrError
 }
}
qrOpen.onclick=()=>{
 if(phoneMode||qrOpen.disabled||$('request').hidden)return;
 qrDate=chosen;
 renderQr(message());
 qrDialog.showModal();
 if(!$('qr-box').hidden)window.siteEvent?.('qr_opened');
 $('qr-close').focus({preventScroll:true})
};
$('qr-close').onclick=()=>qrDialog.close();
qrDialog.onclose=()=>{
 clearQr();
 if(changed)$('pick-again').focus();
 else if(!validLength)custom.focus();
 else if(!$('date-error').hidden)focusDate();
 else qrOpen.focus({preventScroll:true})
};
function openWhatsApp(){
 if(!editing&&!validLength){$('more-days').open=true;custom.focus();return}
 if(!editing&&changed){$('pick-again').focus();return}
 if(!editing&&!$('date-error').hidden){focusDate();return}
 const body=editing?t.hello:message();
 window.siteEvent?.('whatsapp_clicked');
 if(phoneMode)location.href=chatUrl(body);
 else window.open(browserUrl(body),'_blank','noopener,noreferrer')
}
function copyNumber(b){
 const note=b.parentElement.nextElementSibling;
 const report=ok=>{
   note.textContent=(ok?t.copied:t.copyMan)+' · '+phone;
   note.hidden=false;
   if(!ok&&document.createRange&&window.getSelection){const r=document.createRange(),s=window.getSelection();r.setStart(note.firstChild,note.textContent.length-phone.length);r.setEnd(note.firstChild,note.textContent.length);s.removeAllRanges();s.addRange(r)}
 };
 try{
   if(navigator.clipboard?.writeText)navigator.clipboard.writeText(phone).then(()=>report(true),()=>report(false));
   else report(false)
 }catch{report(false)}
}
all('[data-wa]').forEach(b=>b.addEventListener('click',openWhatsApp));
$('copy-number').onclick=()=>copyNumber($('copy-number'));
$('multi').addEventListener('input',compose);$('notes').addEventListener('input',compose);$('coordinate').addEventListener('change',compose);
$('site-check').addEventListener('change',compose);
$('request-check').addEventListener('click',()=>{
 if(editing){$('manage').open=false;editing=false;draw()}
 $('site-check').checked=true;notesPanel.open=true;compose();$('site-check').focus({preventScroll:true})
});
function changeLength(){indexSlots();compose();draw()}
lengthOptions.forEach(el=>el.addEventListener('change',changeLength));
custom.addEventListener('input',changeLength);
// Display the date in the page language, irrespective of the device language.
// ISO dates stay in the native controls for arithmetic and the mobile picker.
const dateSep=lang==='en'?'/':'.';
function pageDate(value){
 if(!validDay(value))return '';
 return value.split('-').reverse().join(dateSep)
}
function calendarDate(text){
 const raw=text.trim();
 if(validDay(raw)&&!raw.startsWith('0000-'))return raw;
 const parts=raw.match(/^(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})$/)||raw.match(/^(\d{2})(\d{2})(\d{4})$/);
 if(!parts)return '';
 const [,day,month,year]=parts;
 const value=year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
 return year!=='0000'&&validDay(value)?value:''
}
function connectDate(id){
 const native=$(id),text=$(id+'-text');
 function update(partial){
  if(id==='delivery')incompleteDelivery=partial;
  else incompleteDue=partial;
  compose();draw()
 }
 function fromPicker(){
  text.value=pageDate(native.value);
  update(false)
 }
 native.addEventListener('input',fromPicker);
 native.addEventListener('change',fromPicker);
 // Keep the OS default action if showPicker is unavailable or restricted.
 function launch(e){
  if(!native.showPicker)return;
  try{native.showPicker();e.preventDefault()}catch{}
 }
 native.addEventListener('click',launch);
 native.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' '||(e.altKey&&e.key==='ArrowDown'))launch(e);
  else if(e.key==='Backspace'||e.key==='Delete'){
   e.preventDefault();native.value='';fromPicker();text.focus()
  }else if(/^\d$/.test(e.key)){e.preventDefault();native.value='';text.value=e.key;update(true);text.focus()}
 });
 text.addEventListener('keydown',e=>{if(e.altKey&&e.key==='ArrowDown')launch(e)});
 text.addEventListener('input',()=>{
  const value=calendarDate(text.value);
  native.value=value;
  update(!!text.value.trim()&&!value)
 });
 text.addEventListener('blur',()=>{
  if(native.value||!text.value.trim())text.value=pageDate(native.value)
 });
}
for(const id of ['delivery','due']){
 const partial=id==='delivery'?incompleteDelivery:incompleteDue;
 const text=$(id+'-text');
 if(!partial)text.value=pageDate($(id).value);
 connectDate(id)
}
$('answer-by').addEventListener('input',compose);
$('more-days').addEventListener('toggle',()=>{
 if(!$('more-days').open&&!validLength){$('more-days').open=true;custom.focus()}
});
$('area').addEventListener('input',compose);$('type').addEventListener('change',()=>{compose();if($('type').value!=='0')window.siteEvent?.('kitchen_type_selected')});
const presses=all('[data-state]');
function adminInfo(){
 $('admin-status').textContent=pending.size? t.picked+' · '+pending.size:'';
 for(const b of [...presses,$('empty')])b.disabled=!pending.size||busy;
}
for(let i=0;i<7;i++){
 const w=document.createElement('span');const day=new Date(Date.UTC(2026,0,5+i,12));
 w.textContent=fmt(day,{weekday:'short'}).replace('.','').slice(0,2);$('week').append(w)
}
// The month takes one Tab stop. Arrows move through eligible days within it.
$('grid').addEventListener('keydown',event=>{
 const from=event.target;
 if(!from.dataset.date||event.altKey||event.metaKey||event.ctrlKey)return;
 const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:1,End:-1}[event.key];
 if(!Number.isInteger(step))return;
 event.preventDefault();
 const cells=[...$('grid').children];
 let index=event.key==='Home'?0:event.key==='End'?cells.length-1:cells.indexOf(from)+step;
 while(index>=0&&index<cells.length){
   const next=cells[index];
   if(next.dataset.date&&!next.disabled){
     from.tabIndex=-1;next.tabIndex=0;next.focus();return
   }
   index+=step
 }
});
function draw(focus=''){
 if(!focus&&$('grid').contains(document.activeElement))focus=document.activeElement?.dataset?.date||'';
 const f=date(month),stop=addMonth(month,1),offset=(f.getUTCDay()+6)%7;
 $('month').textContent=fmt(f,{month:'long',year:'numeric'});
 $('prev').disabled=month<=startOfMonth(start);$('next').disabled=stop>end;
 const enabled=[],last=chosen&&finish(chosen);
 let hasShort=false,hasHold=false,hasService=false;
 $('grid').replaceChildren();
 for(let i=0;i<offset;i++)$('grid').append(document.createElement('span'));
 while(iso(f)<stop){
   const key=iso(f),outside=key<start||key>end,s=outside?'past':dayState(key);
   const selected=editing?pending.has(key):Boolean(chosen&&key>=chosen&&key<=last);
   const short=!editing&&!outside&&!blocked(s)&&(!slots.has(key)||!fitsDeadline(key));
   hasShort||=short&&!selected;hasHold||=s==='hold';hasService||=s==='service';
   const b=document.createElement('button');b.textContent=f.getUTCDate();const rangeStart=!editing&&validLength&&span>1&&!short&&slots.has(key);
   b.className=short&&!selected?'short':rangeStart?slots.get(key):s;b.dataset.date=key;
   let label=fmt(f,{weekday:'long'})+' '+full(key)+(outside||rangeStart?'':' · '+t[s]);
   if(!editing&&selected)b.dataset.range=key===chosen?'start':key===last?'end':'inside';
   if(short)label+=' · '+t.noFit;
   else if(rangeStart)label+=' · '+interval(key)+' · '+t[slots.get(key)];
   b.setAttribute('aria-label',label);
   b.setAttribute('aria-pressed',String(selected));
   b.disabled=outside||(editing?busy||sheetMode:blocked(s)||short||!validLength);
   if(key===start)b.setAttribute('aria-current','date');
   b.addEventListener('click',()=>{
      if(editing){pending.has(key)?pending.delete(key):pending.size<60&&pending.add(key);adminInfo()}
      else{changed=false;chosen=chosen===key?'':key;if(chosen)window.siteEvent?.('date_selected');compose()}
      draw(key)
   });
   $('grid').append(b);
   b.tabIndex=-1;
   if(!b.disabled)enabled.push(b);
   f.setUTCDate(f.getUTCDate()+1);
 }
 const entry=enabled.find(b=>b.dataset.date===focus)||enabled.find(b=>b.getAttribute('aria-pressed')==='true')||enabled[0];
 if(entry){entry.tabIndex=0;if(focus)entry.focus({preventScroll:true})}
 $('manage').hidden=!manager;
 $('edit-note').hidden=!editing||sheetMode;
 $('manual-controls').hidden=sheetMode;
 $('sheet-open').hidden=!sheetMode||!manager;
 $('ask-key').hidden=sheetMode&&online;
 $('request').hidden=editing;
 $('admin-panel').hidden=!editing;
 $('more-days').hidden=editing;
 $('short-key').hidden=!hasShort;
 $('hold-key').hidden=!hasHold&&!editing;
 $('service-key').hidden=!editing||!hasService;
 const nearest=nextSlot();
 $('soon').hidden=!nearest;
 $('soon').dataset.date=nearest;
 if(nearest)$('soon').textContent=(span>1?t.nextWindow:t.soon)+' · '+interval(nearest);
 const hint=!online?t.offline:changed?(changed.first===changed.last?t.changed:t.windowChanged):span>1?(sheetMode?t.sheetStart:t.chooseStart):sheetMode||nearest?'':t.optionalDates;
 $('calinfo').textContent=hint;
 $('calinfo').hidden=editing||!validLength||!hint;
}
function apply(data){
 let nextDays=data.days;
 const fromSheet=Object.hasOwn(data,'busy');
 if(fromSheet){
  if(!validDay(data.today)||shift(data.today,365)!==data.until||!Array.isArray(data.busy)||data.busy.length>366||
     !data.busy.every(d=>validDay(d)&&d>=data.today&&d<=data.until))throw Error('calendar');
  const occupied=new Set(data.busy);
  nextDays={};
  for(let day=data.today;day<=data.until;day=shift(day,1))nextDays[day]=occupied.has(day)?'busy':'free';
 }
 if(!nextDays||typeof nextDays!=='object'||!validDay(data.today)||!validDay(data.until))throw Error('calendar');
 start=data.today;end=data.until;days=nextDays;online=true;manager=data.manager===true;sheetMode=fromSheet;
 if(sheetMode){resumeManager=null;pending.clear()}
 if(month<startOfMonth(start)||month>end)month=startOfMonth(start);
 if(!manager){editing=false;$('manage').open=false;pending.clear()}
 if(manager&&resumeManager){
   // A translation may restore the selection but never writes to the calendar.
   pending=new Set(resumeManager.filter(([d,s])=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=start&&d<=end&&s===(days[d]||'ask')).map(([d])=>d));
   editing=true;$('manage').open=true;adminInfo();
 }
 resumeManager=null;
 indexSlots();
 compose();
 draw();
 // Errors in optional reporting must not reset the calendar.
 try{if(manager)window.setupDashboard?.();window.beginStats?.(manager)}catch{}
}
function openManager(){
 if(manager&&['#sprava','#manage'].includes(location.hash)){
   $('manage').open=true;$('terminy').scrollIntoView();
   history.replaceState(null,'',location.pathname+location.search+'#terminy');localLinks();
 }
}
window.addEventListener('hashchange',openManager);
// Busy days come from the Google Sheet via the Apps Script web app (read-only, A=Od, B=Do).
const CALENDAR_URL='https://script.google.com/macros/s/AKfycbweC9LLJOVAeh0QsrghXKIUOI7xYxBPfnEFLntPRZVOrukS5omiGCJF2lvSBhkJVLtB/exec';
async function refresh(){
 if(busy||editing)return;
 const seq=++revision;
 try{
  const res=await fetch(CALENDAR_URL,{cache:'no-store'});
  if(!res.ok)throw Error();
  const data=await res.json();
  if(!data||data.error||!Object.hasOwn(data,'busy'))throw Error();
  if(seq===revision&&!editing)apply({...data,manager:false});
 }catch{
  if(seq!==revision||editing)return;
  // A failed refresh must never turn a known block into an opening.
  online=false;manager=false;resumeManager=null;
  days=Object.fromEntries(Object.entries(days).filter(([,state])=>blocked(state)));
  start=today();end=shift(start,365);
  if(month<startOfMonth(start)||month>end)month=startOfMonth(start);
  indexSlots();compose();draw()
 }
}
setInterval(()=>{if(!document.hidden&&!editing)refresh()},60000);
$('next').onclick=()=>{month=addMonth(month,1);draw()};
$('prev').onclick=()=>{month=addMonth(month,-1);draw()};
$('pick-again').onclick=()=>{
 const target=[...$('grid').children].find(day=>day.tabIndex===0&&!day.disabled);
 (target||(!$('next').disabled?$('next'):$('prev'))).focus()
};
$('accept-flex').onclick=()=>{
 changed=false;chosen='';compose();draw();
 if(!validLength){$('more-days').open=true;custom.focus()}
 else if(!$('date-error').hidden)focusDate();
 else handoff.focus({preventScroll:true})
};
$('clear').onclick=()=>{changed=false;chosen='';compose();draw();$('type').focus({preventScroll:true})};
$('soon').onclick=()=>{const key=nextSlot();if(!key)return;changed=false;chosen=key;window.siteEvent?.('date_selected');month=startOfMonth(chosen);compose();draw(chosen)};
$('manage').addEventListener('toggle',()=>{
 const next=manager&&$('manage').open;
 if(next!==editing)pending.clear();
 editing=next;adminInfo();draw();
 if(!editing&&sheetMode)refresh()
});
$('empty').onclick=()=>{pending.clear();adminInfo();draw()};
$('print').onclick=()=>window.print();
const layerButtons=all('[data-layer]');
let activeLayer=restoredLayer;
const stage=$('viewport'),dialog=$('dialog'),gallery=$('gallery');
function frameLayer(){
 if(!dialog.open)return;
 // Point C, then midpoint C–D, then pencil point D in the source SVGs.
 const x=[1023,944,865][activeLayer],y=285;
 const center=(at,full,visible)=>Math.max(0,Math.min(full-visible,full*at-visible/2));
 stage.scrollLeft=center(x/1536,stage.scrollWidth,stage.clientWidth);
 stage.scrollTop=center(y/1024,stage.scrollHeight,stage.clientHeight);
}
function showLayer(i){
 activeLayer=i;
 layerButtons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
 const b=layerButtons[i];
 all('#cap span').forEach((caption,n)=>caption.setAttribute('aria-hidden',String(n!==i)));
 $('layer').alt=b.textContent;
 $('layer').src='preview/assets/'+b.dataset.layer+'.svg';
 frameLayer()
}
layerButtons.forEach((b,i)=>b.onclick=()=>showLayer(i));
if(restoredLayer)showLayer(restoredLayer);
$('zoom').onclick=()=>{
 gallery.style.minHeight=gallery.getBoundingClientRect().height+'px';
 dialog.append($('demo'));dialog.showModal();$('close').focus();frameLayer()
};
window.addEventListener('resize',frameLayer);
$('close').onclick=()=>dialog.close();
dialog.onclose=()=>{
 gallery.append($('demo'));gallery.style.minHeight='';
 stage.scrollLeft=0;stage.scrollTop=0;$('zoom').focus({preventScroll:true})
};
indexSlots();compose();draw();$('calinfo').textContent=t.wait;refresh();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
setInterval(()=>{if(!document.hidden&&!editing)refresh()},60000);
