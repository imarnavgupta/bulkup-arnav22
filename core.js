'use strict';
const metricKeys=['kcal','protein','carbs','fat'];
const round=n=>Math.round(n*10)/10;
const dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const blank=()=>({version:1,goals:null,profile:null,meals:[],weights:[],workouts:[]});
function parseMeal(raw){
  const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const text=raw.toLowerCase().replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>words.indexOf(w))
    .replace(/\b(?:i|ate|had|drank|plan(?:ning)?|will|eat|later|today|actually|only|to)\b/g,' ').replace(/([a-z])\s+(?=\d)/g,'$1,');
  const notes=[],items=[];
  for(const part of text.split(/\s*(?:[,;+]|\band\b|\bwith\b)\s*/).map(s=>s.trim()).filter(Boolean)){
    let matched=false;
    for(const [name,alias,base,serving,k,p,c,f] of FOODS){
      const hit=part.match(new RegExp('\\b(?:'+alias+')\\b')); if(!hit)continue;
      matched=true;
      const rest=part.replace(hit[0],' ').replace(/\bof\b/g,'').trim();
      const quantity=rest.match(/^(?:(\d+(?:\.\d+)?|half|a|an)\s*)?(kg|grams?|g|ml|litres?|liters?|l|cups?|bowls?|katoris?|tbsp|tablespoons?|tsp|teaspoons?|scoops?|slices?)?$/);
      if(!quantity){notes.push('Check “'+part+'” and add its nutrition manually.');break;}
      const q=quantity[1], u=quantity[2]||'';
      let amount= q==='half'?.5:!q||q==='a'||q==='an'?1:Number(q);
      if(amount<=0){notes.push('Check the quantity for '+name+'.');break;}
      if(base==='g'||base==='ml'){
        if(!u)amount*=base==='g'?100:250;
        else if(/^(cups?|bowls?|katoris?)$/.test(u))amount*=base==='g'?150:240;
        else if((base==='g'&&u==='kg')||(base==='ml'&&/^(l|litres?|liters?)$/.test(u)))amount*=1000;
        else if(!(u===base||(base==='g'&&/^grams?$/.test(u)))){notes.push('Check units for '+name+'.');break;}
      }else if(base==='tbsp'&&/^(g|grams?)$/.test(u))amount/=16;
      else if(u&&!(base==='tbsp'&&/^(tbsp|tablespoons?)$/.test(u))&&!(base==='tsp'&&/^(tsp|teaspoons?)$/.test(u))&&u.replace(/s$/,'')!==base){notes.push('Check units for '+name+'.');break;}
      items.push({name,portion:round(amount)+' '+base,kcal:round(k*amount/serving),protein:round(p*amount/serving),carbs:round(c*amount/serving),fat:round(f*amount/serving)});break;
    }
    if(!matched)notes.push('Add “'+part+'” manually.');
  }
  return {items,notes,planned:/\b(plan|planning|will|later|tomorrow)\b/i.test(raw)};
}
function totals(items){return Object.fromEntries(metricKeys.map(k=>[k,round(items.reduce((s,i)=>s+i[k],0))]));}
function intake(data,day){return totals(data.meals.filter(m=>m.day===day&&!m.planned).flatMap(m=>m.items));}
function energy({height,weight,age,sex,activity,mode,offset}){
 const rest=10*weight+6.25*height-5*age+(sex==='male'?5:-161);
 const maintenance=Math.round(rest*activity/10)*10;
 return {maintenance,kcal:maintenance+(mode==='maintain'?0:mode==='gain'?offset:-offset)};
}
function validBackup(data){
 const short=(v,max=180)=>typeof v==='string'&&v.length>0&&v.length<=max;
 const number=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
 const day=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const goal=g=>g&&number(g.kcal,500,12000)&&['protein','carbs','fat'].every(k=>number(g[k],1,2000))&&['gain','lose','maintain'].includes(g.mode)&&number(g.target,20,400);
 const item=i=>i&&short(i.name)&&short(i.portion)&&metricKeys.every(k=>number(i[k],0,20000));
 const row=r=>r&&short(r.id)&&day(r.day);
 if(!data||data.version!==1||!(data.goals===null||goal(data.goals)))return false;
 if(data.profile!==null){
  const p=data.profile;if(!p||!number(p.age,18,100)||!number(p.height,120,230)||!number(p.weight,30,300)||!['male','female'].includes(p.sex)||![1.2,1.375,1.55,1.725].includes(p.activity)||!number(p.offset,0,500)||!['gain','lose','maintain'].includes(p.mode))return false;
 }
 const rows=(a,fn)=>Array.isArray(a)&&a.length<=50000&&a.every(fn)&&new Set(a.map(r=>r.id)).size===a.length;
 return rows(data.meals,m=>row(m)&&short(m.title,1000)&&typeof m.planned==='boolean'&&Array.isArray(m.items)&&m.items.length>0&&m.items.length<=100&&m.items.every(item))&&
 rows(data.weights,w=>row(w)&&number(w.kg,20,400))&&new Set(data.weights.map(x=>x.day)).size===data.weights.length&&
 rows(data.workouts,w=>row(w)&&short(w.name)&&number(w.kg,0,1000)&&Number.isInteger(w.reps)&&number(w.reps,1,1000)&&Number.isInteger(w.sets)&&number(w.sets,1,100));
}

