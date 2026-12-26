/* Transforme les lignes lues par ocr.js en recette ou en liste d'achats. Utilise plain, num, parse, guessCat (index.html). */
const Lecture=(()=>{
const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]||0};
const fix=s=>s.replace(/æ/g,'œ').replace(/Æ/g,'Œ').replace(/(?<=[A-Za-zÀ-ÿ])0(?=[A-Za-zÀ-ÿ])|\b0(?=[A-Za-zÀ-ÿ]{3})/g,'O').replace(/^1([234])(?=\s+(?:tasse|c\.|cuill))/i,'1/$1').replace(/^34(?=\s+(?:tasse|c\.|cuill))/i,'3/4').replace(/^([½¼¾⅓⅔])\s?\d(?=\s+(?:tasse|c\.|cuill))/i,'$1').replace(/\s+/g,' ').trim();
/* redresse la page */
function level(p){const t=med(p.lines.map(l=>l.t)),c=Math.cos(t),s=Math.sin(t);return p.lines.map(l=>({text:fix(l.text),score:l.score,x:l.cx*c+l.cy*s-l.w/2,y:-l.cx*s+l.cy*c,w:l.w,h:l.h})).filter(l=>l.text)}
function rows(L){const out=[];for(const l of [...L].sort((a,b)=>a.y-b.y)){let best,bd=1e9;for(const r of out){const d=Math.abs(r.y-l.y),o=r.b.some(b=>Math.min(b.x+b.w,l.x+l.w)-Math.max(b.x,l.x)>l.h);if(!o&&d<.55*Math.min(r.h,l.h)&&d<bd){bd=d;best=r}}if(best)best.b.push(l);else out.push({y:l.y,h:l.h,b:[l]})}
 return out.map(r=>{r.b.sort((a,b)=>a.x-b.x);return{...r,x:r.b[0].x,text:r.b.map(b=>b.text).join(' '),score:Math.min(...r.b.map(b=>b.score)),h:Math.max(...r.b.map(b=>b.h))}})}
/* ordre de lecture: repère le plus grand bloc en deux colonnes, puis recommence dans chaque partie */
function order(L){if(L.length<6)return rows(L);const S=[...L].sort((a,b)=>a.y-b.y),n=S.length,H=med(L.map(l=>l.h));let best;
 for(let i=0;i<n;i++)for(let j=n;j-i>=6&&(!best||j-i>best.j-best.i);j--){const B=S.slice(i,j).sort((a,b)=>a.x-b.x);let r=-1e9;for(let k=0;k<B.length;k++){if(k>=3&&B.length-k>=3&&B[k].x-r>H*.6){const A=B.slice(0,k),Z=B.slice(k);if(med(A.map(a=>a.w))>H*3.5&&med(Z.map(a=>a.w))>H*3.5){best={i,j,A,Z};break}}r=Math.max(r,B[k].x+B[k].w)}if(best?.i===i&&best.j===j)break}
 /* un titre comme « Note », seul sous la colonne de gauche, va avec le texte pleine largeur qui le suit */
 if(best){const nx=S[best.j],t=best.A.reduce((a,b)=>b.y>a.y?b:a);if(nx&&best.A.length>1&&t.text.length<28&&(isNote(t.text)||NHEAD.test(plain(t.text)))&&nx.y-t.y<H*3.5&&Math.abs(nx.x-t.x)<H*2)return[...rows(S.slice(0,best.i)),...order(best.A.filter(l=>l!==t)),...order(best.Z),...order([t,...S.slice(best.j)])]}
 return best?[...rows(S.slice(0,best.i)),...order(best.A),...order(best.Z),...order(S.slice(best.j))]:rows(L)}
/* ---------- recette ---------- */
const mins=s=>{const p=plain(s);let t=0,m;if(m=p.match(/(\d+)\s*(?:h|heures?)\b\s*(?:et\s*)?(\d+)?/))t+=m[1]*60+(+m[2]||0);else if(m=p.match(/(\d+)\s*(?:min|mn|m\b)/))t+=+m[1];return t};
const TY=[['Dessert','biscuit|gateau|tarte|brownie|muffin|mousse|pouding|croustade|galette|carre|creme glacee|cupcake|crumble|cheesecake|beigne'],['Soupe','soupe|potage|veloute|chowder|bouillon|ramen'],['Salade','salade|taboule'],['Déjeuner','crepe|gruau|omelette|pain dore|granola|gaufre|pancake'],['Sauce','sauce|vinaigrette|marinade|pesto|mayonnaise'],['Pain et pâte','pain|brioche|focaccia|pate a|baguette|bagel'],['Boisson','smoothie|jus|cocktail|limonade|chocolat chaud'],['Entrée','bruschetta|tartare|trempette|houmous']];
const NOISE=/^(\d{1,2}[:h]\d{2}|\d{1,4}|\d{1,3} ?%|j.?aime|commenter|partager|repondre|suivre|suivi\(?e?\)?|enregistrer|voir (la )?(plus|moins|traduction)|publicite|reels?|accueil|page \d+|5g|lte|like|share|comment|follow)([\s·.]+(j.?aime|commenter|partager|enregistrer|repondre))*$/;
function recipe(pages,text){
 const src=[];let source='';
 pages.forEach((p,n)=>order(level(p)).forEach(r=>src.push({t:r.text,h:r.h,n})));
 for(const l of String(text||'').split('\n'))src.push({t:l,h:0,n:99});
 const L=[];for(const o of src){let t=o.t.replace(/(\d)\uFE0F?\u20E3/g,'$1. ').replace(/#[\p{L}\p{N}_]+/gu,'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').replace(/^[^\p{L}\p{N}½¼¾⅓⅔⅛@(]+/u,'').trim();const p=plain(t);if(!t||NOISE.test(p))continue;if(/^@?[a-z0-9]+(?:[._][a-z0-9]+)+$/i.test(t)||/^@\w+$/.test(t)){source||=t;continue}L.push({...o,t,p})}
 const NS=nutSplit(L.map(l=>l.t));if(NS.nut){const K=[...NS.lines];for(let i=0;i<L.length;i++){const t=K[0],o=L[i].t.replace(/œ/g,'oe').replace(/Œ/g,'Oe').normalize('NFC');if(t!=null&&t===L[i].t)K.shift();else if(t!=null&&t.length>3&&o.includes(t)){L[i]={...L[i],t,p:plain(t)};K.shift()}else L.splice(i--,1)}}
 let serv=null,time=0,total=0;const rest=[];
 const isH=p=>/^(les )?ingredients?\b.{0,25}$/.test(p)&&!/^ingredients? (et|sec)/.test(p)?'i':/^(preparation|etapes?|methode|instructions?|directions?|marche a suivre|realisation|recette)\s*:?\s*$/.test(p)?'s':'';
 for(const l of L){const h=isH(l.p);let m;
  if(m=l.p.match(/(?:portions?|personnes|rendement|donne|serves|servings)\s*:?\s*(?:environ )?(\d+)/)||l.p.match(/(?:^|pour |quantite\s*:?\s*|:\s*)(\d+)(?:\s*(?:a|-)\s*\d+)?\s*(?:portions?|personnes|servings)/))serv??=+m[1];
  const meta=/^(portions?|pour \d|\d+ (portions?|personnes)|rendement|donne|temps|preparation\s*:?\s*\d|cuisson\s*:?\s*\d|repos\s*:?\s*\d|refrigeration\s*:?\s*\d|total\s*:?\s*\d|pret en)/.test(l.p)&&l.t.length<90;
  if(meta){for(const m of l.p.matchAll(/(preparation|cuisson|repos|refrigeration|temps total|total|temps|pret en)[^\d]{0,14}(\d+\s*(?:h|heures?)(?:\s*(?:et\s*)?\d+)?|\d+\s*min\w*)/g)){const v=mins(m[2]);/total|pret/.test(m[1])?total=v:time+=v}continue}
  rest.push({...l,k:h})}
 const firstI=rest.findIndex(l=>l.k==='i'),head=rest.slice(0,firstI<0?Math.min(rest.length,6):firstI||1).filter(l=>!l.k&&l.t.length>2);
 const isQ=l=>{const q=parse(l.t);return q.qty!=null&&!/^\d+\s*[.)]\s/.test(l.t)&&(q.unit||l.t.length<48)&&/^[\d½¼¾⅓⅔⅛]|^(une?|quelques|pincee) /i.test(l.p)};
 const cand=head.filter(l=>!isQ(l)&&!/^\d+[.)]/.test(l.t));let title=cand.length?cand.reduce((a,b)=>b.h>a.h*1.12?b:a):null,titre=title?.t||'';
 if(title){const i=rest.indexOf(title),nx=rest[i+1];if(title.h&&nx&&!nx.k&&nx.n===title.n&&Math.abs(nx.h-title.h)<title.h*.1&&nx.t.length<40&&!isQ(nx)&&title.h>1.25*med(rest.map(r=>r.h))){titre+=' '+nx.t;nx.used=1}title.used=1}
 /* étapes numérotées sans titre « Préparation »: « 1 Trancher… » puis « 2 Couper… » */
 const act=/^(?:\p{Lu}[\p{Ll}-]*(?:er|ir|ez|dre|tre|ire)|Dans|Sur|Au|À|Pour|Préchauffe\p{Ll}*)(?!\p{L})/u,at=(t,n)=>[...t.matchAll(new RegExp('(?:^|[.!?:]\\s+)'+n+'\\s*[.)-]?\\s+(.*)','gu'))].some(m=>act.test(m[1]));
 const one=rest.findIndex(l=>!l.used&&!l.k&&/^1\D/.test(l.t)&&at(l.t,1));if(one>0&&rest.slice(one,one+12).some(l=>at(l.t,2)))rest.splice(one,0,{t:'',p:'',h:0,n:rest[one].n,k:'s'});
 let mode='';const ing=[],raw=[],notes=[],side=[];
 for(const l of rest){if(l.used)continue;if(l.k){mode=l.k;continue}
  if(mode==='i'&&isNote(l.p)&&/^[\p{L} ]+$|^\p{L}+\s*(?::|\p{Lu})|^(?:se|peu\p{L}+ se) /iu.test(l.t))mode='n';
  if(mode==='n'){if(/^\d+\s*[.)]\s*\D/.test(l.t))mode='s';else if(isQ(l)&&parse(l.t).unit)mode='i';else{side.push(l.t);continue}}
  const q=isQ(l),numd=/^\d+\s*[.)]\s*\D/.test(l.t)||/^etape \d/.test(l.p),cook=/°|\bminutes?\b|\bfour\b|\bmin\b/.test(l.p);
  if(mode==='s'||numd||(mode!=='i'&&!q&&(ing.length||l.t.length>60))||(mode==='i'&&!q&&(l.t.length>62&&!/,/.test(l.t)||cook&&l.t.length>14))){if(!(mode==='s'&&!raw.length&&!l.t))raw.push(l.t);if(!mode||mode==='i')if(numd||l.t.length>62)mode='s';continue}
  if(mode==='i'||q){const pr=ing.length-1;if(!q&&pr>=0&&/^[a-zà-ÿ(]/.test(l.t)&&!/:$/.test(ing[pr]))ing[pr]+=' '+l.t;else ing.push(l.t.replace(/[\s–—-]+$/,''));continue}
  notes.push(l.t)}
 {const o=[];let k=1;for(let t of raw){let m;if(k>2&&/^1\s*[.)-]?\s+\p{Lu}/u.test(t))k=1;while(m=t.match(new RegExp('(^|[.!?:]\\s+)'+k+'(?:\\s*[.)-]?\\s+(?=\\p{Lu})|\\s*[.)]?$)','u'))){const a=t.slice(0,m.index+m[1].length).trim();if(a)o.push(a);t=k+'. '+t.slice(m.index+m[0].length);k++;if(/^\d+\. $/.test(t))break;const h=t.match(/^\d+\. /)[0];if(!new RegExp('[.!?:]\\s+'+k+'\\s*[.)-]?\\s+\\p{Lu}','u').test(t.slice(h.length)))break}o.push(t)}if(k>2)raw.splice(0,raw.length,...o)}
 let inN=false;const steps=[],nb=raw.filter(t=>/^\d+\s*[.)]/.test(t)).length>1;
 for(const t of raw){const n=/^\d+\s*[.)]\s*/.test(t),c=t.replace(/^(\d+\s*[.)]|[ée]tape \d+\s*[:.-]?)\s*/i,''),pv=steps[steps.length-1];
  if(n)inN=false;const nt=!n&&steps.length&&isNote(c);if(!pv||nt||(inN?false:nb?n:/[.!?:]$/.test(pv)&&/^[A-ZÀ-ÝŒ]/.test(c))){steps.push(c);if(nt)inN=/^(notes?|conseils?|astuces?|trucs?|variantes?|remarques?|conservation)\b/.test(plain(c))}else steps[steps.length-1]=pv.replace(/(\p{L})-$/u,'$1')+(/\p{Ll}-$/u.test(pv)&&/^\p{Ll}/u.test(c)?'':' ')+c}
 const TD=tidy(steps);
 const ty=TY.find(([,r])=>new RegExp('\\b(?:'+r+')').test(plain(titre)));
 return{nutrition:NS.nut&&{...NS.nut,par:NS.par},trouve:!!(ing.length||steps.filter(s=>s.length>25).length),titre:titre.replace(/^(.)(.*)$/,(m,a,b)=>m===m.toUpperCase()?a+b.toLowerCase():m),portions:serv,minutes:total||time||null,type:ty?ty[0]:'Plat principal',ingredients:ing,etapes:TD.steps,source,notes:[...(pages.length?[]:notes),...TD.notes,...(side.length?tidy(['',side.join(' ')]).notes:[])].join('\n'),a_verifier:!ing.length?'je n’ai pas repéré les ingrédients.':!steps.length?'je n’ai pas repéré les étapes.':'compare les quantités avec l’original.'}}
/* ---------- facture ---------- */
const STOPR=/sous.?total|sub.?total|^total\b|montant du|solde (du|a payer)/;
const SKIP=/\b(tps|tvq|tvh|gst|qst|hst|taxes?|visa|mastercard|debit|interac|credit|carte|rabais|consigne|cons|depot|economi\w*|epargn\w*|points?|scene|air miles|monnaie|comptant|caiss\w*|merci|remise|arrondi|change|approb\w*|autoris\w*|escompte|coupon|telephone|tel|rue|boul\w*|facture|transaction|client|membre|succ|sac recycl\w*|sacs? (reutil\w*|plast\w*|papier|epicerie|ordure\w*|poubelle)|papier|essuie\w*|mouchoir\w*|savon|shampo\w*|dentifrice|deodorant|lessive|detergent|adoucissant|javel|nettoyant|eponge\w*|couches?|litiere|nourr\w* (chat|chien)|piles?|ampoules?|serviettes?|aluminium|pellicule|cadeau|revue|journal)\b/;
const HEADS=/^(fruits?( et |\/| & )legumes?|legumes?|viandes?|volailles?|poissonnerie|boucherie|boulangerie|prod(uits?)?\.? laitiers?|epicerie|charcuterie|surgeles?|congeles?|mets prepares|pret a manger|bieres?( et |\/)?vins?|sante( et )?beaute|general|divers|fromagerie|boissons|patisserie)$/;
const BR=/\b(quebon|natrel|lactantia|beatrice|sealtest|black diamond|p'?tit quebec|selection|irresistibles?|compliments?|liberte|oikos|iogo|activia|danone|yoplait|catelli|barilla|primo|robin hood|five roses|heinz|kraft|great value|sans nom|no name|choix du president|pc|maple leaf|olymel|lafleur|lilydale|exceldor|flamingo|burnbrae|nutri|unico|aylmer|hunts?|campbells?|del monte|gattuso|gadoua|st.?methode|pom|bon matin|dempsters?|weston|christie|quaker|kelloggs?|tropicana|oasis|minute maid|kirkland|mccain|cavendish|knorr|maille|hellmanns?|saputo|schneiders?|clover leaf|ocean s|ducros|mccormick|redpath|lantic|magic|cracker barrel|mrj|qc|quebec|canada|can|cat ?[a1]|biol)\b/g;
const AB={plt:'poulet',poul:'poulet',plet:'poulet',poitr:'poitrine',poit:'poitrine',ptr:'poitrine',cuis:'cuisse',filt:'filet',bf:'bœuf',boeuf:'bœuf',hach:'haché',hache:'haché',mgr:'maigre',mgre:'maigre',xmaigre:'extra-maigre',ched:'cheddar',chedd:'cheddar',mozz:'mozzarella',moz:'mozzarella',parm:'parmesan',from:'fromage',frmg:'fromage',yog:'yogourt',yogt:'yogourt',yogourt:'yogourt',brre:'beurre',ber:'beurre',marg:'margarine',creme:'crème',crm:'crème',cr:'crème',oeuf:'œuf',oeufs:'œufs',lt:'lait',tom:'tomates',tomat:'tomates',pdt:'pommes de terre',pat:'patates',car:'carottes',carot:'carottes',oign:'oignons',oig:'oignons',ognon:'oignons',jne:'jaunes',rge:'rouge',rg:'rouge',vrt:'vert',blc:'blanc',poiv:'poivron',conc:'concombre',champ:'champignons',champi:'champignons',cel:'céleri',celeri:'céleri',broc:'brocoli',epin:'épinards',epinard:'épinards',epinards:'épinards',lait:'lait',laitue:'laitue',rom:'romaine',ban:'bananes',ora:'oranges',orng:'oranges',citr:'citron',frai:'fraises',frais:'fraises',framb:'framboises',bleu:'bleuets',ananas:'ananas',avoc:'avocats',saus:'saucisses',sauc:'saucisses',sciss:'saucisses',jamb:'jambon',bac:'bacon',saum:'saumon',crev:'crevettes',spag:'spaghetti',macar:'macaroni',far:'farine',suc:'sucre',cass:'cassonade',cer:'céréales',cereales:'céréales',bisc:'biscuits',craq:'craquelins',conf:'confiture',ket:'ketchup',mout:'moutarde',mayo:'mayonnaise',vin:'vin',vinaig:'vinaigre',hle:'huile',hui:'huile',cafe:'café',the:'thé',mais:'maïs',legumes:'légumes',leg:'légumes',peche:'pêches',peches:'pêches',pates:'pâtes',pate:'pâte',cote:'côte',cotelettes:'côtelettes',cotelette:'côtelette',cotel:'côtelettes',roti:'rôti',sale:'salé',fume:'fumé',tranche:'tranché',tr:'tranché',des:'en dés',surg:'surgelés',surgeles:'surgelés',rape:'râpé',legere:'légère',leger:'léger',entier:'entier',ail:'ail',usage:'usage',tusage:'tout usage',ble:'blé',erable:'érable',lentil:'lentilles',feves:'fèves',haric:'haricots',grl:'grillé',vegetale:'végétale',arach:'arachides',choc:'chocolat',van:'vanille',vanil:'vanille',nat:'nature',echalote:'échalote',echalotes:'échalotes',puree:'purée',desosse:'désossé',peau:'peau',os:'os'};
const DE=/^(poitrines?|cuisses?|hauts?|filets?|côtelettes?|rôti|ailes?|pilons?|jus|longe|côtes?|sirop|graines?|soupe|sauce)$/,NOUN=/^(poulet|porc|bœuf|dinde|veau|agneau|saumon|pomme|orange|oranges|citron|raisin|érable|tomates?|cuisse|légumes|morue|truite|sole|tilapia|lime)$/;
const U={kg:'kg',g:'g',gr:'g',lb:'lb',lbs:'lb',ml:'ml',l:'l',oz:'oz'};
function item(s){let p=' '+plain(s)+' ',qty=null,unit='',m;
 p=p.replace(/\s\d{5,}\b/g,' ').replace(/\s\d+[.,]\d{2}(?=\s+[a-z]{1,4}\s*$)/,' ').replace(/\s[$]?-?\d+[.,]\s?\d{2}\s*[a-z]{0,2}\s*$/,' ').replace(/\s\*+/g,' ');
 if(m=p.match(/\b(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(kg|gr?|lbs?|ml|l|oz)\b/)){qty=m[1]*num(m[2]);unit=U[m[3]];p=p.replace(m[0],' ')}
 else if(m=p.match(/(\d+(?:[.,]\d+)?)\s*(kg|gr?|lbs?|ml|l|oz)\b/)){qty=num(m[1]);unit=U[m[2]];p=p.replace(m[0],' ')}
 else if(m=p.match(/\b(\d{1,2})\s*(?:un|ct|pk|pqt|mcx?|pcs?|x)\b/)||p.match(/^\s*(\d{1,2})\s+(?=[a-z]{3})/)||(/oeuf/.test(p)&&p.match(/\b(\d{1,2})\b(?!\s*%)/))){qty=+m[1];p=p.replace(m[0],' ')}
 const base=p;p=p.replace(/\bs\/\s*(peau|os|gras|sel|sucre)\b/g,' ~$1 ').replace(/\ba\/\s*(peau|os)\b/g,' ').replace(/\bt[-. ]?usage\b|\btout usage\b/g,' tusage ').replace(/\bgros(ses?)?\b(?=\s*$)|\b(gros|gr|moyens?|petits?|frais|fraiche)\b/g,' ').replace(BR,' ');
 if(!/[a-z]{3}/.test(p))p=base;
 let bad=0;let w=p.replace(/[^a-z0-9%~' -]/g,' ').split(/[\s]+/).filter(x=>x&&!/^-+$/.test(x)&&!/^[a-z]$/.test(x)).map(x=>{if(x[0]==='~')return'sans '+x.slice(1);if(AB[x])return AB[x];if(/^[a-z]+$/.test(x)&&!/^(de|du|la|le|au|en|et)$/.test(x)&&(x.length<3||!/[aeiouy]/.test(x)))bad=1;return x});
 const o=[];w.forEach((x,i)=>{o.push(x);if(DE.test(x)&&w[i+1]&&NOUN.test(w[i+1]))o.push(/^[aeiouœéh]/.test(w[i+1])?"d'"+w[i+1]:'de '+w[i+1]),w[i+1]='\0'});
 const name=o.filter(x=>x!=='\0').join(' ').replace(/(\d) %/,'$1%').trim();return{name:name&&name[0].toUpperCase()+name.slice(1),qty,unit,bad}}
function receipt(pages){const out=[],seen=new Set();
 for(const p of pages){const R=rows(level(p));let last=null,pend=null,end=false;const page=[];
  for(const r of R){const t=r.text,q=plain(t).replace(/\s+/g,' ').trim();if(STOPR.test(q)){end=true}if(end){if(/^(fruits|viande|epicerie)/.test(q))end=false;else continue}
   const pm=t.match(/(-?)\s?(\d{1,3}[.,]\s?\d{2})\s*-?\s*[A-Z*]{0,3}\s*$/),price=pm&&!/kg|\/|@/.test(t.slice(pm.index))?num(pm[2].replace(/\s/,'')):null;
   const wm=q.match(/(\d+[.,]\d+)\s*(kg|lb)\b.{0,6}?(?:@|a|x)?\s*[$]?(\d+[.,]\d{2})?/),mm=q.match(/^(\d{1,2})\s*(?:@|x|a)\s*[$]?(\d+[.,]\d{2})/);
   const letters=q.replace(/\b(kg|lb|net|poids|brut|ch|un)\b/g,'').replace(/[^a-z]/g,'').length;
   if((wm&&letters<4)||(mm&&letters<4)){const d=wm?{q:num(wm[1]),u:wm[2],pu:wm[3]&&num(wm[3])}:{q:+mm[1],n:1,pu:num(mm[2])},v=d.pu?d.q*d.pu:null;const ok=i=>v!=null&&i?.price!=null&&Math.abs(i.price-v)<.06;
    if(last&&!last.d&&(ok(last)||(wm&&last.price!=null&&v==null)))use(last,d);else pend={d,v};continue}
   if(SKIP.test(q)||HEADS.test(q.replace(/\s*\d.*$/,'').trim())||pm?.[1]==='-'||/-\s*$/.test(t)&&price!=null){if(price!=null)pend=null;continue}
   if(/\d{4}-\d\d-\d\d|\d{3}[- ]\d{3}[- ]\d{4}|https?|www\.|\d\d:\d\d/.test(q)||letters<3)continue;
   const it=item(t);if(!it.name||it.name.replace(/[^\p{L}]/gu,'').length<3)continue;let cat=guessCat(it.name);if(it.unit==='ml'&&/^(Légumes frais|Légumineuses)$/.test(cat)||/^lait de coco/i.test(it.name))cat=cat==='Légumineuses'?cat:'Conserves de légumes';
   if(price==null&&!(cat!=='Autre'&&(it.unit||page.length)))continue;
   const e={nom:it.name,qte:it.qty??1,unite:it.unit,categorie:cat,texte:t,price,sur:cat!=='Autre'&&!it.bad&&r.score>.8&&price!=null,had:it.qty!=null};
   if(pend){if(pend.v==null||price==null||Math.abs(price-pend.v)<.06)use(e,pend.d);else if(last&&!last.d)use(last,pend.d);pend=null}
   page.push(e);last=e}
  /* photos qui se chevauchent: retire les premières lignes déjà lues à la fin de la photo précédente */
  const key=e=>plain(e.nom)+e.price,tail=out.slice(-page.length).map(key);let k=0;for(let n=Math.min(tail.length,page.length);n>0;n--){const a=tail.slice(-n),b=page.slice(0,n).map(key);if(a.every((x,i)=>x===b[i])&&(n>1||pages.length>1)){k=n;break}}
  out.push(...page.slice(k))}
 return{aliments:out.map(({price,d,had,...e})=>e)}}
function use(e,d){e.d=1;if(d.n)e.qte=+(e.qte*d.q).toFixed(3);else{e.qte=d.q;e.unite=d.u}}
return{recipe,receipt,order,level}})();
