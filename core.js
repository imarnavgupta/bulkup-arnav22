'use strict';
const metricKeys=['kcal','protein','carbs','fat'];
const round=n=>Math.round(n*10)/10;
const dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const blank=()=>({version:1,goals:null,profile:null,meals:[],weights:[],workouts:[]});
const snackNumber='(?:\\d+(?:\\.\\d+)?|half|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const snackUnit='(?:kilograms?|kg|grams?|g|millilit(?:er|re)s?|ml|lit(?:er|re)s?|l|pack(?:et)?s?|bottles?|biscuits?|pieces?|rolls?|bowls?|plates?|cups?|glasses|glass|servings?|percent|kcal|calories|cal|bites?|cans?|bags?|slices?|tablespoons?|tbsp|spoons?|scoops?|nuts?|pizzas?|waffles?|pancakes?)';
const snackAliases=SNACKS.map(f=>new RegExp('^(?:'+f[1]+')$'));
const snackPattern=new RegExp('\\b(?:('+snackNumber+')\\s*('+snackUnit+')?\\s*(?:of\\s+)?)?('+SNACKS.map(f=>'(?:'+f[1]+')').join('|')+')\\b(?:\\s*\\(?\\s*(\\d+(?:\\.\\d+)?)\\s*(g|grams?|ml|kg)\\b\\)?(?=\\s*(?:$|[,;.!?+]|and\\b|with\\b|today\\b)))?','g');
function extractSnacks(text,items,notes){
  text=text.replace(/(\d+(?:\.\d+)?)\s*%\s*(?:of )?(?:a |an |the )?/g,'$1 percent ').replace(/[’']/g,'').replace(/\b(?:at |from )?(?:mcdonalds?|mc ?ds?|kfc|dominos?)\b/g,' ').replace(/\b(\d+)(?=[a-z])/g,'$1 ').replace(/\b(?:table spoons?|tbsps?)\b/g,'tablespoon').replace(/\b(?:rupees|rs)\.?\s*\d+|\b\d+\s*(?:rupees|rs)\b|₹\s*\d+/g,' ').replace(/\bfull (?:a )?/g,'').replace(/\s+/g,' ').trim();
  text=text.replace(/(\d+(?:\.\d+)?\s*(?:kg|grams?|g|ml))\s+(?:pack(?:et)?|bottle)(?:\s+of)?\b/g,'$1');
  return text.replace(snackPattern,(hit,n,unit,name,suffix,suffixUnit,index)=>{
    const f=SNACKS[snackAliases.findIndex(re=>re.test(name))];
    const word=['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'].indexOf(n);
    const qty=n==='half'?.5:word>=0?word+1:!n||n==='an'||n==='a'?1:Number(n);
    const mass=/^(kg|kilograms?|g|grams?)$/.test(unit),volume=/^(ml|millilit(?:er|re)s?|lit(?:er|re)s?|l)$/.test(unit);
    let amount=qty*f[4],label=f[2];
    if(unit==='percent')amount=qty*f[4]/100;
    else if(/^(kcal|calories|cal)$/.test(unit))amount=f[5]>0?qty*100/f[5]:0;
    else if(unit?.startsWith('bite'))amount=0;
    else if(unit?.startsWith('plate')&&f[0].toLowerCase().includes('momo'))amount=qty*6*f[4];
    else if(mass)amount=f[3]==='g'?qty*(unit.startsWith('k')?1000:1):0;
    else if(volume)amount=f[3]==='ml'?qty*(unit.startsWith('l')?1000:1):0;
    else if(unit&&/^(spoons?|tablespoons?|tbsp)$/.test(unit))amount=qty*(f[2]==='spoon'?f[4]:15);
    else if(unit&&/^(glasses|glass|cans?|bottles?|cups?)$/.test(unit)&&f[3]==='ml')amount=qty*(unit.startsWith('can')?300:unit.startsWith('cup')?240:f[4]);
    else if(((unit?.startsWith('slice')&&['pizza','loaf'].includes(f[2]))||(unit?.startsWith('piece')&&f[2]==='loaf')))amount=qty*f[4]/4;
    else if(unit?.startsWith('piece')&&f[0].includes('French fries'))amount=qty*4;
    else if(unit?.startsWith('pack')&&f[0].startsWith('Chocos'))amount=qty*30;
    else if(unit?.startsWith('pack')&&label==='biscuit'){amount=qty*50;label='pack';}
    else if(unit&&!unit.startsWith(label)&&!unit.startsWith('piece')&&!unit.startsWith('serving'))amount=0;
    if(suffix)amount=((suffixUnit==='ml')===(f[3]==='ml'))?qty*Number(suffix)*(suffixUnit==='kg'?1000:1):0;
    if(index>0&&'-/.'.includes(text[index-1]))amount=0;
    if(amount<=0||amount>10000)notes.push('Check the amount or unit for '+f[0]+'. Enter grams or ml.');
    else{
      const portion=round(amount)+' '+f[3]+(!suffix&&!mass&&!volume?' (assumed '+qty+' '+(unit||label)+(qty===1||unit?'':'s')+')':'');
      items.push({name:f[0],portion,...Object.fromEntries(metricKeys.map((k,i)=>[k,round(amount*f[i+5]/100)]))});
    }
    return ',';
  });
}

function parseMeal(raw, remembered=new Map()){
  const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const notes=[],items=[];
  if(/\b(?:mcd(?:onalds?)?|kfc)\b/i.test(raw)&&!new RegExp(snackPattern.source,'i').test(raw))notes.push('Which menu item? Search the food library for McDonald’s or KFC.');
  const text=extractSnacks(raw.toLowerCase(),items,notes).replace(/\b(?:my ?fitness )?peanut butter\b/g,'peanut butter').replace(/\b(\d+(?:\.\d+)?)\s+(?:table ?spoons?|spoons?)\s+(?:of )?peanut butter/g,'$1 tbsp peanut butter').replace(/\b(?:glasses|glass)(?: of)? milk/g,'cups milk').replace(/\bbadam\b/g,'almonds').replace(/[!?]|\.(?!\d)/g,' ').replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>words.indexOf(w))
    .replace(/\b(?:i|ate|had|drank|plan(?:ning)?|will|eat|later|today|actually|only|then|also|some|for|breakfast|lunch|dinner|to)\b/g,' ').replace(/([a-z])\s+(?=\d)/g,'$1,');
  for(const part of text.split(/\s*(?:[,;+]|\band\b|\bwith\b)\s*/).map(s=>s.trim()).filter(Boolean)){
    let matched=false;
    for(const [name,alias,base,serving,k,p,c,f] of FOODS){
      const hit=part.match(new RegExp('\\b(?:'+alias+')\\b')); if(!hit)continue;
      matched=true;
      const rest=part.replace(hit[0],' ').replace(/\bof\b/g,'').trim();
      const quantity=rest.match(/^(?:(\d+(?:\.\d+)?|half|a|an)\s*)?(kg|grams?|g|ml|litres?|liters?|l|cups?|bowls?|katoris?|tbsp|tablespoons?|tsp|teaspoons?|scoops?|slices?|spoons?|tablespoons?)?$/);
      if(!quantity){notes.push('Check “'+part+'” and add its nutrition manually.');break;}
      const q=quantity[1], u=quantity[2]||'';
      let amount= q==='half'?.5:!q||q==='a'||q==='an'?1:Number(q);
      if(amount<=0){notes.push('Check the quantity for '+name+'.');break;}
      if(base==='g'||base==='ml'){
        if(base==='g'&&/^(?:table)?spoons?$/.test(u))amount*=15;
        else if(!u)amount*=base==='g'?100:250;
        else if(/^(cups?|bowls?|katoris?)$/.test(u))amount*=base==='g'?150:240;
        else if((base==='g'&&u==='kg')||(base==='ml'&&/^(l|litres?|liters?)$/.test(u)))amount*=1000;
        else if(!(u===base||(base==='g'&&/^grams?$/.test(u)))){notes.push('Check units for '+name+'.');break;}
      }else if(base==='tbsp'&&/^(g|grams?)$/.test(u))amount/=16;
      else if(u&&!(base==='tbsp'&&/^(tbsp|tablespoons?)$/.test(u))&&!(base==='tsp'&&/^(tsp|teaspoons?)$/.test(u))&&u.replace(/s$/,'')!==base){notes.push('Check units for '+name+'.');break;}
      items.push({name,portion:round(amount)+' '+base,kcal:round(k*amount/serving),protein:round(p*amount/serving),carbs:round(c*amount/serving),fat:round(f*amount/serving)});break;
    }
    if(!matched && remembered.has(part)){const food=remembered.get(part); items.push({...food});notes.push(food.name+' uses your last saved portion ('+food.portion+').');continue;}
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

