'use strict';
const legacyNames = new RegExp('^(?:'+FOODS.map(r=>r[1]).concat(SNACKS.map(r=>r[1])).join('|')+')$','i');
function phraseKey(text) {
 return (text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').replace(/yoghurt/g,'yogurt').match(/[a-z0-9]+/g)||[]).sort().join(' ');
}
function recognizeLibraryMeal(raw) {
 const groups=[],remaining=[],words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
 const units='kilograms?|kg|grams?|g|millilit(?:er|re)s?|ml|lit(?:er|re)s?|l|ounces?|oz|cups?|tbsp|tablespoons?|tsp|teaspoons?|slices?|pieces?|servings?';
 const quantity='(?:\\d+(?:\\.\\d+)?|half|an?|'+words.join('|')+')';
 const front=new RegExp('^('+quantity+')\\s*('+units+')?(?:\\s+of)?\\s+','i');
 const back=new RegExp('\\s+(\\d+(?:\\.\\d+)?)\\s*('+units+')$','i');
 function attempt(chunk){
   let phrase=chunk.trim().replace(/[.!?]+$/,'').replace(/^(?:(?:i|we|ate|had|drank|eat|will|plan|planning|to|today|yesterday|actually|only|some|for breakfast|for lunch|for dinner)\b[\s,:]*)+/i,'').replace(/\s+(?:today|for (?:breakfast|lunch|dinner))$/i,'').trim();
   let match=phrase.match(front),suffix=false;
   // Try the complete name first because some catalogue names start with a number.
   const whole=recognitionData.names[phraseKey(phrase)];
   if(!whole){if(!match){match=phrase.match(back);suffix=true;}
     if(match)phrase=suffix?phrase.slice(0,match.index):phrase.slice(match[0].length);
   }else match=null;
   const ids=recognitionData.names[phraseKey(phrase)];
   if(legacyNames.test(phrase)){remaining.push(chunk);return true;}
   if(!Array.isArray(ids)||!ids.length)return false;
   let qty=match?.[1]?.toLowerCase()||'',unit=match?.[2]?.toLowerCase()||'';
   const n=qty==='half'?.5:qty==='one'||qty==='a'||qty==='an'?1:words.includes(qty)?words.indexOf(qty):Number(qty||1);
   if(!(n>0&&n<=10000)){remaining.push(chunk);return true;}
   groups.push({phrase,ids,n,unit,counted:!!qty});return true;
 }
 // For a list without commas, accept a split only if every word is accounted for.
 function adjacent(text){
   const tokens=text.trim().split(/\s+/);
   if(tokens.length<2||tokens.length>40)return false;
   const failed=new Set();
   function cover(start){
     if(start===tokens.length)return true;
     if(failed.has(start))return false;
     for(let end=tokens.length;end>start;end--){
       if(!start&&end===tokens.length)continue;
       const g=groups.length,r=remaining.length;
       if(attempt(tokens.slice(start,end).join(' '))&&cover(end))return true;
       groups.length=g;remaining.length=r;
     }
     failed.add(start);return false;
   }
   return cover(0);
 }
 // Keep punctuation inside a catalogue name. Split only after trying the longer phrase.
 const bits=raw.split(/(\s*(?:[,;+]|\band\b|\bwith\b)\s*|\s+(?=\d+(?:\.\d+)?\s*(?:g|kg|ml|cups?)?\s+[a-z]))/i);
 for(let i=0;i<bits.length;){
   if(!bits[i].trim()){i+=2;continue;}
   let end=Math.min(bits.length,i+41),found=false;
   if((end-i)%2===0)end--;
   for(;end>i;end-=2){
     if(attempt(bits.slice(i,end).join(''))){found=true;break;}
   }
   if(found)i=end+1;
   else{if(!adjacent(bits[i]))remaining.push(bits[i]);i+=2;}
 }
 for(const g of groups){
   const plain=recognitionData.plain[phraseKey(g.phrase)];
   if(g.ids.includes(plain))g.ids=[plain];
   g.options=g.ids.map(id=>({id,amount:libraryAmount(g,id,[null,...recognitionData.servings[id]])}));
   delete g.ids;
 }
 return {rest:groups.length?remaining.join(', '):raw,groups};
}
function libraryAmount(group,id,row){
 const {unit,n,counted}=group,measures=recognitionData.weights[id]||{};
 if(!unit){
   if(!counted||id<recognitionData.curated)return n*row[1];
   const each=measures.medium||measures.fruit||measures.berry||measures.nut||measures.piece;
   return each?n*each:null;
 }
 if(/^(g|grams?|kg|kilograms?|oz|ounces?)$/.test(unit)){
   return row[2]==='g'?n*(/^(k)/.test(unit)?1000:/^(oz|ounce)/.test(unit)?28.3495:1):null;
 }
 if(/^(ml|millilit|l$|lit)/.test(unit))return row[2]==='ml'?n*(/^(l)/.test(unit)?1000:1):null;
 if(unit.startsWith('serving'))return n*row[1];
 const k=unit.replace(/s$/,'').replace('tablespoon','tbsp').replace('teaspoon','tsp');
 return measures[k]?n*measures[k]:null;
}
