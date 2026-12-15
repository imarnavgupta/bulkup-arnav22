'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const key='bulkup.journal.v1', nav=['Today','Gym','Progress','Settings'];
let state=blank(),section='Today',date=dayKey(),draft='',saveForm,offline=false,readError=false;
try{const saved=localStorage.getItem(key);if(saved){state=JSON.parse(saved);if(!validBackup(state))throw Error();}}catch{readError=true;state=blank();}
function commit(edit){
 if(readError)throw Error('Storage is unavailable. Your existing journal has been left untouched.');
 const next=JSON.parse(JSON.stringify(state));edit(next);
 if(!validBackup(next))throw Error('Check names, portions, dates and numeric values before saving.');
 try{localStorage.setItem(key,JSON.stringify(next));}catch{throw Error('Could not save on this device. Export a backup and check available space.');}
 state=next;render();
}
function notify(message){const t=$('#toast');t.textContent=message;t.hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.hidden=true,3200);}
const num=(name,label,value,min,max,step='any')=>`<label>${label}<input name="${name}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" required value="${esc(value)}"></label>`;
const txt=(name,label,value,max=180)=>`<label>${label}<input name="${name}" required maxlength="${max}" value="${esc(value)}"></label>`;
const select=(name,label,options,value)=>`<label>${label}<select name="${name}">${options.map(([v,l])=>`<option value="${v}" ${String(v)===String(value)?'selected':''}>${l}</option>`).join('')}</select></label>`;
const dateInput=d=>`<label>Date<input type="date" required name="date" value="${esc(d)}"></label>`;
const button=(action,label,cls='',rid='')=>`<button type="button" class="${cls}" data-act="${action}" data-id="${esc(rid)}">${label}</button>`;
const dateName=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
function modal(title,html,handler,action='Save'){
 $('#heading').textContent=title;$('#fields').innerHTML=html;$('#error').textContent='';$('#submit').textContent=action;saveForm=handler;
 const d=$('#modal');if(!d.open)d.showModal();
}
$('#close').onclick=()=>$('#modal').close();
$('#form').onsubmit=e=>{e.preventDefault();try{const keep=saveForm(new FormData(e.target));if(keep!==false)$('#modal').close();}catch(err){$('#error').textContent=err.message;}};
function render(){
 $('#day').value=date;$('#dayLabel').textContent=dateName(date);$('nav').innerHTML=nav.map((n,i)=>`<button data-page="${n}" ${section===n?'aria-current="page"':''}><span aria-hidden="true">${['◉','⊞','⌁','☷'][i]}</span>${n}</button>`).join('');
 $('#main').innerHTML=({Today:today,Gym:gym,Progress:progress,Settings:settings}[section])();
 if(readError)$('#main').insertAdjacentHTML('afterbegin','<p role="alert">Cannot read this journal. Saving is disabled to protect existing data.</p>');
}
function today(){
 const t=intake(state,date),g=state.goals,pct=g?Math.round(t.kcal/g.kcal*100):0;
 const meals=state.meals.filter(m=>m.day===date).reverse();
 return `<h1>${date===dayKey()?'Today':'Food journal'}</h1><section class="hero"><div class="herohead"><div><span class="meta">Confirmed energy</span><b class="number">${Math.round(t.kcal)}</b><span class="muted">${g?'of '+g.kcal+' kcal':'kcal logged'}</span></div><div class="ring" style="--pct:${Math.min(pct,100)}%"><b>${g?pct+'%':'kcal'}</b></div></div><div class="macros">${['protein','carbs','fat'].map(k=>`<div><small>${k[0].toUpperCase()+k.slice(1)}</small><b>${t[k]} g</b></div>`).join('')}</div></section>
 <section class="card"><h2>Log a meal</h2><textarea id="mealText" maxlength="1000" aria-label="Meal description" placeholder="2 pancakes, 6 chicken momos and a Coke">${esc(draft)}</textarea><p class="sub">Type or use the microphone on your iPhone keyboard.</p><div class="pair">${button('review','Review food','primary')}${button('manual','Manual entry')}</div>${button('library','Search food library','wide')}</section>
 ${!g?`<div class="card row"><div><h3>Set your daily goal</h3><small>Gain, lose or maintain</small></div>${button('calculator','Set up')}</div>`:''}
 <div class="section row"><h2>Food journal</h2><small>${meals.length} ${meals.length===1?'meal':'meals'}</small></div><section class="card">${meals.length?meals.map(m=>`<div class="entry"><div class="row"><strong>${esc(m.title)}</strong>${button('editMeal','Edit','',m.id)}</div><small>${m.planned?'Planned':'Confirmed'} · ${totals(m.items).kcal} kcal · ${totals(m.items).protein} g protein</small>${m.planned&&m.day<=dayKey()?button('confirm','Mark as eaten','link',m.id):''}</div>`).join(''):'<p class="empty">Meals you save for this date appear here.</p>'}</section>`;
}
function gym(){
 const list=state.workouts.filter(w=>w.day===date).reverse(), best=new Map();
 for(const w of state.workouts){const k=w.name.toLowerCase(),b=best.get(k);if(!b||w.kg>b.kg||(w.kg===b.kg&&w.reps>b.reps))best.set(k,w);}
 return `<h1>Gym</h1>${button('workout','Log workout','primary wide')}<h2 class="section">Session · ${dateName(date)}</h2><div class="card">${list.map(w=>`<div class="entry row"><div><b>${esc(w.name)}</b><small>${w.sets} sets × ${w.reps} reps · ${w.kg} kg</small></div>${button('workout','Edit','',w.id)}</div>`).join('')||'No exercises logged for this date.'}</div><h2 class="section">Personal records</h2><div class="card">${[...best.values()].map(w=>`<div class="entry"><b>${esc(w.name)}</b><small>${w.kg} kg × ${w.reps} reps · ${dateName(w.day)}</small></div>`).join('')||'Log an exercise to record your first lift.'}</div>`;
}
function progress(){
 const days=Array.from({length:7},(_,i)=>{let d=new Date(date+'T12:00:00');d.setDate(d.getDate()-6+i);return dayKey(d);});
 const sums=days.map(d=>intake(state,d).kcal), high=Math.max(...sums,1), w=[...state.weights].sort((a,b)=>b.day.localeCompare(a.day)),last=w[0];
 const vals=w.slice(0,30).reverse();const low=Math.min(...vals.map(i=>i.kg)),max=Math.max(...vals.map(i=>i.kg));const points=vals.map((v,i)=>`${6+288*i/Math.max(1,vals.length-1)},${max===low?48:88-76*(v.kg-low)/(max-low)}`).join(' ');
 const sessions=state.workouts.filter(w=>days.includes(w.day));
 return `<h1>Progress</h1><section class="card"><div class="row"><h2>Weekly intake</h2><small>kcal</small></div><div class="bars">${sums.map((v,i)=>`<div class="bar" aria-label="${days[i]}, ${v} kcal"><i style="height:${v/high*80}%"></i><small>${new Date(days[i]+'T12:00:00').toLocaleDateString(undefined,{weekday:'narrow'})}</small></div>`).join('')}</div><p>${Math.round(sums.reduce((a,b)=>a+b,0))} kcal logged over 7 days</p><small>Through ${dateName(date)} · ${new Set(sessions.map(w=>w.day)).size} training days · ${round(sessions.reduce((s,w)=>s+w.kg*w.reps*w.sets,0))} kg lifted</small></section>
 <section class="card"><div class="row"><h2>Body weight</h2>${button('weight','Log weight')}</div>${last?`<b class="number">${last.kg} <small style="font-size:18px">kg</small></b><small>${dateName(last.day)}${state.goals?' · Goal '+state.goals.target+' kg':''}</small>${vals.length>1?`<svg class="chart" viewBox="0 0 300 96" aria-label="Trend of latest weight entries"><polyline points="${points}" fill="none" stroke="#ff8277" stroke-width="3"/></svg>`:''}<p>${round(last.kg-w[w.length-1].kg)} kg since first entry</p>`:'<p class="empty">Add your first weight to start a trend.</p>'}</section>
 ${w.length?`<h2 class="section">Weight history</h2><section class="card">${w.map(v=>`<div class="entry row"><span>${esc(v.day)} · <b>${v.kg} kg</b></span>${button('weight','Edit','',v.id)}</div>`).join('')}</section>`:''}`;
}
function settings(){
 const g=state.goals;
 return `<h1>Settings</h1><section class="card"><h2>Your goals</h2><p>${g?`${esc(g.mode)} · ${g.kcal} kcal · ${g.target} kg target`:'Choose a goal when you’re ready.'}</p>${g?`<p class="sub">${g.protein} g protein · ${g.carbs} g carbs · ${g.fat} g fat</p>`:''}${state.profile?`<p class="sub">Last maintenance estimate: ${energy(state.profile).maintenance} kcal/day</p>`:''}<div class="pair">${button('calculator','Calculate target','primary')}${button('goals','Edit manually')}</div></section>
 <section class="card"><h2>Daily reminder</h2><p class="sub">Add a repeating check-in to your calendar. Your calendar controls alerts.</p>${button('reminder','Create calendar reminder')}</section>
 <section class="card"><h2>Food library</h2><p class="sub">Includes USDA SR Legacy foods and McDonald’s India (North and East) menu nutrition. Other restaurant dishes and packaged foods use estimated portions and recipes.</p></section>
 <section class="card"><h2>Journal backup</h2><p class="sub">Entries stay in this browser or Home Screen app. Export before removing it or clearing website data.</p><div class="pair">${button('export','Export backup')}${button('import','Restore backup')}</div><input hidden id="backup" type="file" accept=".json,application/json"></section>
 <section class="card"><h2>Home Screen</h2><p class="sub">Open in Safari, tap Share, then Add to Home Screen. Open the new icon before logging your first meal.</p><p class="sub" id="cacheState">${offline?'Ready for offline use':'Preparing offline access. Keep this screen online until ready.'}</p></section>`;
}
function editMeal(existing,items,notes=[],planned=false,title=''){
 const m=existing??{id:id(),day:date,title,planned};items=items.map(i=>({...i}));
 function draw(){
 modal(existing?'Edit meal':'Review meal',txt('title','Meal',m.title||'Meal',1000)+dateInput(m.day)+select('status','Status',[['confirmed','Confirmed · eaten'],['planned','Planned']],m.planned?'planned':'confirmed')+
 '<p class="sub">Review the estimated portions and edit any values from your food label.</p>'+notes.map(n=>`<p class="sub">${esc(n)}</p>`).join('')+
 items.map((v,i)=>`<fieldset class="card" data-item="${i}"><legend>Food ${i+1}</legend>${txt('name','Food name',v.name)}${txt('portion','Portion',v.portion)}<div class="pair">${metricKeys.map(k=>num(k,k==='kcal'?'Calories (kcal)':k+' (g)',v[k],0,20000)).join('')}</div>${button('removeItem','Remove food','link',String(i))}</fieldset>`).join('')+
 button('addItem','Add another food')+button('findFood','Search food library')+'<div id="libraryPanel"></div>'+(existing?button('deleteMeal','Delete meal','danger'):''),()=>{
 capture();if(!items.length)throw Error('Add at least one food.');if(!m.planned&&m.day>dayKey())throw Error('Future meals must stay planned.');
 commit(d=>{const idx=d.meals.findIndex(x=>x.id===m.id),record={...m,items};if(idx<0)d.meals.push(record);else d.meals[idx]=record;});draft='';render();notify('Meal saved');},'Save meal');
 }
 function capture(){const f=$('#form').elements;m.title=f.title.value.trim();m.day=f.date.value;m.planned=f.status.value==='planned';items=[...document.querySelectorAll('[data-item]')].map(el=>{let val=k=>el.querySelector('[name="'+k+'"]').value;return {name:val('name').trim(),portion:val('portion').trim(),...Object.fromEntries(metricKeys.map(k=>[k,+val(k)]))};});}
 draw();
 $('#fields').onclick=e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.act==='deleteMeal'&&confirm('Delete this meal?')){commit(d=>{d.meals=d.meals.filter(v=>v.id!==m.id);});$('#modal').close();return;}
 if(b.dataset.act==='findFood')showLibrary($('#libraryPanel'),item=>{capture();items=items.filter(v=>v.name||v.kcal);items.push(item);if(!m.title||m.title==='Meal')m.title=item.name;draw();});
 if(['addItem','removeItem'].includes(b.dataset.act)){capture();if(b.dataset.act==='removeItem')items.splice(+b.dataset.id,1);else items.push(emptyFood());draw();}};
}
const emptyFood=()=>({name:'',portion:'1 serving',kcal:'',protein:0,carbs:0,fat:0});
let libraryCache;
async function showLibrary(panel, add) {
 panel.textContent='Opening food library…';
 try {
   if(!libraryCache){
     const response=await fetch('./food-library.json');
     if(!response.ok)throw Error();
     libraryCache=await response.json();
   }
 }catch{panel.textContent='Could not open the library. Reopen BulkUp online once to download it.';return;}
 if(!panel.isConnected)return;
 panel.innerHTML='<label>Find a food or brand<input type="search" autocomplete="off" placeholder="e.g. KFC, rajma, almond"></label><small role="status"></small><div class="libraryResults"></div><div class="libraryPortion"></div>';
 const input=panel.querySelector('input'),results=panel.querySelector('.libraryResults'),status=panel.querySelector('small'),portion=panel.querySelector('.libraryPortion');
 function choose(row){
   const [name,serving,unit]=row;
   portion.innerHTML='<label>'+esc(name)+' · Amount ('+unit+')<input type="number" step="any" min="0.1" max="10000" inputmode="decimal"></label><button type="button">Add to meal</button>';
   const quantity=portion.querySelector('input');
   quantity.value=serving;
   portion.querySelector('button').onclick=()=>{
     const amount=quantity.valueAsNumber;
     if(!(amount>0&&amount<=10000)){quantity.focus();status.textContent='Enter an amount above 0 and up to 10000.';return;}
     add({name,portion:amount+' '+unit,...Object.fromEntries(metricKeys.map((k,i)=>[k,round(row[3+i]*amount/100)]))});
   };
   quantity.scrollIntoView({block:'nearest'});
 }
 const key=s=>s.toLowerCase().replace(/[’']/g,'');
 function filter(){
   portion.replaceChildren(); results.replaceChildren();
   const terms=key(input.value).trim().split(/\s+/); let count=0;
   for(const row of libraryCache){
     const name=key(row[0]);if(!terms.every(t=>name.includes(t)))continue;
     const button=document.createElement('button');button.type='button';button.textContent=row[0];
     button.onclick=()=>choose(row);results.append(button);if(++count===40)break;
   }
   status.textContent=count===40?'First 40 matches. Type to narrow the list.':count?count+' matches':'No matches. Try a simpler name.';
 }
 input.oninput=filter;filter();input.focus();
}
function record(kind,rid){
 let isWeight=kind==='weight',collection=isWeight?'weights':'workouts',old=state[collection].find(x=>x.id===rid);
 modal(isWeight?'Log body weight':'Log workout',dateInput(old?.day||date)+(isWeight?num('kg','Weight (kg)',old?.kg??'',20,400):txt('name','Exercise',old?.name||'')+num('kg','Load (kg) · 0 for bodyweight',old?.kg??'',0,1000)+`<div class="pair">${num('sets','Sets',old?.sets??1,1,100,1)}${num('reps','Reps per set',old?.reps??'',1,1000,1)}</div>`)+(old?button('deleteRecord','Delete entry','danger'):''),
 f=>{const day=f.get('date');if(day>dayKey())throw Error('Choose today or a past date.');const kg=+f.get('kg'),r={id:old?.id||id(),day,kg};
 if(!isWeight)Object.assign(r,{name:f.get('name').trim(),sets:+f.get('sets'),reps:+f.get('reps')});
 if(isWeight&&state.weights.some(v=>v.day===day&&v.id!==r.id)&&!confirm('Replace the weight already saved on this date?'))return false;
 commit(d=>{d[collection]=d[collection].filter(v=>v.id!==r.id&&!(isWeight&&v.day===day));d[collection].push(r);});notify('Entry saved');});
 $('#fields').onclick=e=>{if(e.target.dataset.act==='deleteRecord'&&confirm('Delete this entry?')){commit(d=>{d[collection]=d[collection].filter(v=>v.id!==rid);});$('#modal').close();}};
}
const modes=[['maintain','Maintain weight'],['gain','Gain weight'],['lose','Lose weight']];
function goals(profile=null,estimate=null){
 const g=state.goals||{};
 modal(estimate?'Review estimate':'Edit goals',(estimate?`<p>Estimated maintenance <b>${estimate.maintenance} kcal/day</b>. Your adjusted target is editable below.</p>`:'')+
 select('mode','Goal',modes,profile?.mode||g.mode||'maintain')+num('kcal','Daily calorie target (kcal)',estimate?.kcal??g.kcal??'',500,12000)+num('target','Target weight (kg)',g.target??profile?.weight??'',20,400)+
 `<p class="sub">Choose your own macro targets. Initial macro values are examples.</p><div class="grid">${['protein','carbs','fat'].map((k,i)=>num(k,k+' (g)',g[k]??[90,275,70][i],1,2000)).join('')}</div>`,
 f=>{commit(d=>{d.goals={mode:f.get('mode'),...Object.fromEntries(['target',...metricKeys].map(k=>[k,+f.get(k)]))};if(profile){d.profile=profile;d.weights=d.weights.filter(w=>w.day!==dayKey());d.weights.push({id:id(),day:dayKey(),kg:profile.weight});}});notify('Goals saved');},profile?'Save goals and today’s weight':'Save goals');
}
function calculator(){
 const p=state.profile||{},last=[...state.weights].sort((a,b)=>b.day.localeCompare(a.day))[0];
 modal('Maintenance calculator',`<p class="sub">An adult estimate from Mifflin–St Jeor resting energy and activity. Use manual targets for pregnancy, breastfeeding or a clinician’s plan.</p>`+
 select('mode','Goal',modes,state.goals?.mode||'maintain')+`<div class="pair">${num('height','Height (cm)',p.height??'',120,230)}${num('weight','Current weight (kg)',last?.kg??p.weight??'',30,300)}</div>`+num('age','Age (years)',p.age??'',18,100,1)+
 select('sex','Formula coefficient',[['','Choose coefficient'],['female','Female'],['male','Male']],p.sex||'')+select('activity','Activity level',[[1.2,'Mostly seated'],[1.375,'Light activity'],[1.55,'Moderate activity'],[1.725,'Very active']],p.activity||1.2)+num('offset','Adjustment for gain or loss (kcal/day)',p.offset??250,0,500)+`<small>Maintenance uses zero adjustment. Review the result before saving.</small>`,
 f=>{const profile={mode:f.get('mode'),sex:f.get('sex'),...Object.fromEntries(['height','weight','age','activity','offset'].map(k=>[k,+f.get(k)]))};if(!profile.sex)throw Error('Choose a formula coefficient.');const e=energy(profile);if(e.kcal<1200||e.kcal>10000)throw Error('Estimate outside the supported range. Use individual targets instead.');goals(profile,e);return false;},'Calculate');
}
function download(name,body,type){let url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function reviewLibrarySentence(raw,remembered){
 const plan=recognizeLibraryMeal(raw);
 if(plan.groups.length&&!libraryCache){
   try{
     const response=await fetch('./food-library.json');
     if(!response.ok)throw Error();
     libraryCache=await response.json();
   }catch{notify('Library unavailable. Reopen online once for offline recognition.');}
 }
 const usable=libraryCache&&plan.groups.length;
 const result=parseMeal(usable?plan.rest:raw,remembered);
 const planned=/\b(plan|planning|will|later|tomorrow)\b/i.test(raw);
 function finish(){editMeal(null,result.items.length?result.items:[emptyFood()],result.notes,planned,raw);}
 function resolve(index){
   if(!usable||index>=plan.groups.length){finish();return;}
   const group=plan.groups[index],options=group.options;
   function add(option,amount){
     if(!(amount>0&&amount<=10000))throw Error('Enter a portion above 0 and up to 10000.');
     const row=libraryCache[option.id];
     result.items.push({name:row[0],portion:round(amount)+' '+row[2],...Object.fromEntries(metricKeys.map((k,i)=>[k,round(amount*row[3+i]/100)]))});
     resolve(index+1);
   }
   if(options.length===1&&options[0].amount>0&&options[0].amount<=10000){add(options[0],options[0].amount);return;}
   const field=options.length>1?select('variant','Which food did you mean?',options.map((o,i)=>[i,esc(libraryCache[o.id][0])]),0):'';
   function portion(i){const o=options[i],row=libraryCache[o.id];return num('weight','Amount ('+row[2]+')',o.amount>0&&o.amount<=10000?round(o.amount):'',0.01,10000);}
   modal(group.phrase,field+'<div id="matchPortion">'+portion(0)+'</div>',f=>{add(options[Number(f.get('variant')||0)],Number(f.get('weight')));return false;},'Continue');
   const dropdown=$('#fields select');if(dropdown)dropdown.onchange=()=>{$('#matchPortion').innerHTML=portion(+dropdown.value);};
 }
 resolve(0);
}
function action(act,rid){
 $('#fields').onclick=null;
 if(act==='review'){
   const raw=draft.trim();if(!raw){$('#mealText').focus();notify('Describe your meal first');return;}
   const remembered=new Map();
   for(const meal of state.meals.filter(m=>!m.planned).slice(-200))for(const item of meal.items)remembered.set(item.name.toLowerCase(),item);
   reviewLibrarySentence(raw,remembered).catch(err=>notify(err.message));
 }else if(act==='manual')editMeal(null,[emptyFood()]);
 else if(act==='library'){editMeal(null,[]);$('#fields [data-act="findFood"]').click();}
 else if(act==='editMeal'){const m=state.meals.find(v=>v.id===rid);editMeal({...m},m.items);}
 else if(act==='confirm')commit(d=>{d.meals.find(m=>m.id===rid).planned=false;});
 else if(act==='goals')goals();else if(act==='calculator')calculator();
 else if(act==='weight'||act==='workout')record(act,rid);
 else if(act==='export')download('BulkUp-iPhone-'+dayKey()+'.json',JSON.stringify(state,null,2),'application/json');
 else if(act==='import')$('#backup').click();
 else if(act==='reminder')modal('Calendar reminder','<label>Daily check-in time<input type="time" name="time" required value="21:00"></label><small>Open the downloaded event in a compatible calendar and accept it to enable the daily reminder.</small>',f=>{
   const time=f.get('time').replace(':','')+'00',d=dayKey().replace(/-/g,''),stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');download('BulkUp-daily.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BulkUp//Journal//EN','BEGIN:VEVENT','UID:'+id()+'@bulkup','DTSTAMP:'+stamp,'DTSTART:'+d+'T'+time,'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Log your meal in BulkUp','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:Food journal check-in','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n'),'text/calendar');},'Download event');
}
$('#main').onclick=e=>{const b=e.target.closest('[data-act]');if(b)try{action(b.dataset.act,b.dataset.id);}catch(err){notify(err.message);}};
$('nav').onclick=e=>{const b=e.target.closest('[data-page]');if(b){section=b.dataset.page;render();window.scrollTo(0,0);}};
$('#main').oninput=e=>{if(e.target.id==='mealText')draft=e.target.value;};
$('#day').onchange=e=>{if(e.target.value){date=e.target.value;render();}};
$('#main').onchange=async e=>{if(e.target.id!=='backup')return;const f=e.target.files[0];if(!f)return;try{if(f.size>10000000)throw Error();const data=JSON.parse(await f.text());if(!validBackup(data))throw Error();if(confirm('Replace this iPhone journal with the backup?')){commit(d=>Object.assign(d,data));notify('Backup restored');}}catch{notify('Could not restore this BulkUp iPhone backup.');}e.target.value='';};
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue)try{const data=JSON.parse(e.newValue);if(validBackup(data)){state=data;render();}}catch{}});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline=true;if($('#cacheState'))$('#cacheState').textContent='Ready for offline use';}).catch(()=>{if($('#cacheState'))$('#cacheState').textContent='Offline setup unavailable. Open this page in Safari while online.';});
render();

