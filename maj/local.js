/* Version téléphone: données et photos dans IndexedDB, lecture de photos sur l'appareil, sauvegarde par fichier. */
{const req=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
const C=['recipes','pantry','grocery'],mem={},subs={},urls={};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const bad=e=>({code:e?.name==='QuotaExceededError'?'quota_exceeded':'erreur',message:String(e?.message||e)});
const opened=(async()=>{const r=indexedDB.open('recettes',1);r.onupgradeneeded=()=>{for(const c of[...C,'photos'])r.result.createObjectStore(c)};const db=await req(r);
 for(const c of C){const o=db.transaction(c).objectStore(c),[k,v]=await Promise.all([req(o.getAllKeys()),req(o.getAll())]);mem[c]=new Map(k.map((x,i)=>[x,v[i]]))}
 {const o=db.transaction('photos').objectStore('photos'),[k,v]=await Promise.all([req(o.getAllKeys()),req(o.getAll())]);
  let draft='';try{draft=localStorage.getItem('rgm-draft')||''}catch{}const used=new Set([...mem.recipes.values()].map(r=>r.photo));const old=[];
  k.forEach((x,i)=>{if(used.has(x)||draft.includes(x))urls[x]=URL.createObjectURL(v[i]);else old.push(x)});
  if(old.length){const t=db.transaction('photos','readwrite').objectStore('photos');old.forEach(x=>t.delete(x))}}
 navigator.storage?.persist?.().catch(()=>{});return db})();
const write=async(c,f)=>{try{const db=await opened;await new Promise((a,b)=>{const t=db.transaction(c,'readwrite',{durability:'strict'});f(t.objectStore(c));t.oncomplete=a;t.onerror=t.onabort=()=>b(t.error)})}catch(e){throw bad(e)}};
const tell=c=>{const s={empty:!mem[c].size,metadata:{fromCache:false},docs:[...mem[c]].map(([id,d])=>({id,data:()=>d}))};(subs[c]||[]).forEach(f=>f(s))};
const db={collection:c=>({doc:(id=uid())=>({id,set:async d=>{d=JSON.parse(JSON.stringify(d));await write(c,o=>o.put(d,id));mem[c].set(id,d);tell(c)},delete:async()=>{await write(c,o=>o.delete(id));mem[c].delete(id);tell(c)}}),onSnapshot:f=>{(subs[c]??=[]).push(f);tell(c)}})};
const assets={upload:async b=>{const id=uid();await write('photos',o=>o.put(b,id));urls[id]=URL.createObjectURL(b);return{id}}};
window.claude={use:async n=>n==='db'?(await opened,db):n==='assets'?assets:null};
/* ---------- lecture ---------- */
let eng;const url=f=>new URL(f,location.href).href,buf=f=>fetch(f).then(r=>{if(!r.ok)throw Error(f);return r.arrayBuffer()});
function engine(){return eng??=(async()=>{
 const[ortjs,ocrjs,mjs,wasm,det,rec,chars]=await Promise.all([fetch('ort.wasm.min.js').then(r=>r.text()),fetch('ocr.js').then(r=>r.text()),fetch('ort-wasm-simd-threaded.mjs').then(r=>r.text()),buf('ort-wasm-simd-threaded.wasm'),buf('det.onnx'),buf('rec.onnx'),fetch('chars.txt').then(r=>r.text())]);
 const js=t=>URL.createObjectURL(new Blob([t],{type:'text/javascript'})),arg={mjs:js(mjs.replaceAll('import.meta.url',JSON.stringify(url('ort-wasm-simd-threaded.mjs')))),wasmUrl:url('ort-wasm-simd-threaded.wasm'),wasm,det,rec,chars};
 try{const w=new Worker(js(ortjs+'\n;'+ocrjs)),jobs={};let n=0;
  const call=(op,arg,tick)=>new Promise((ok,no)=>{const id=++n;jobs[id]={ok,no,tick};w.postMessage({id,op,arg})});
  w.onmessage=({data:d})=>{const j=jobs[d.id];if(!j)return;if('tick'in d)return j.tick?.(d.tick);delete jobs[d.id];'err'in d?j.no(Error(d.err)):j.ok(d.ok)};
  w.onerror=e=>{e.preventDefault?.();for(const k in jobs){jobs[k].no(Error(e.message||'worker'));delete jobs[k]}};
  await call('init',arg);return{read:(b,t)=>call('read',b,t),stop(){w.terminate();for(const k in jobs)jobs[k].no({code:'cancelled'});eng=null}}
 }catch(e){console.warn('worker',e?.message);
  if(!window.OCR){for(const t of[ortjs,ocrjs+'\n;window.OCR=OCR']){const s=document.createElement('script');s.textContent=t;document.head.append(s)}}
  await OCR.init(arg);return{read:(b,t)=>OCR.read(b,t),stop(){}}}
})().catch(e=>{eng=null;throw e})}
async function prep(f){let b;try{b=await createImageBitmap(f)}catch{throw{code:'image_rejected'}}
 const k=Math.min(1,1500/Math.min(b.width,b.height),4200/Math.max(b.width,b.height));if(k<1){const s=await createImageBitmap(b,{resizeWidth:Math.round(b.width*k),resizeHeight:Math.round(b.height*k),resizeQuality:'high'});b.close();b=s}return b}
async function read(kind,files,text,signal,tick){
 const pages=[];if(files.length){const e=await engine();if(signal.aborted)throw{code:'cancelled'};signal.addEventListener('abort',()=>e.stop(),{once:true});
  for(let i=0;i<files.length;i++){const b=await prep(files[i]);pages.push(await e.read(b,p=>tick((i+p)/files.length)));b.close()}}
 if(signal.aborted)throw{code:'cancelled'};return kind==='recipe'?Lecture.recipe(pages,text):Lecture.receipt(pages)}
/* ---------- sauvegarde ---------- */
const b64=b=>new Promise((a,n)=>{const r=new FileReader;r.onload=()=>a(r.result);r.onerror=()=>n(r.error);r.readAsDataURL(b)});
const unb64=u=>{const[h,d]=u.split(','),s=atob(d),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new Blob([a],{type:/image\/\w+/.exec(h)?.[0]||'image/jpeg'})};
async function backup(){const d=await opened,o={app:'recettes',version:1};for(const c of C)o[c]=Object.fromEntries(mem[c]);o.photos={};
 for(const r of mem.recipes.values())if(r.photo&&urls[r.photo]){const b=await req(d.transaction('photos').objectStore('photos').get(r.photo));if(b)o.photos[r.photo]=await b64(b)}
 const s=JSON.stringify(o),t=new Date,p=n=>String(n).padStart(2,'0'),name=`recettes-${t.getFullYear()}-${p(t.getMonth()+1)}-${p(t.getDate())}.json`;
 if(!window.Telephone)throw Error('pont absent');if(!Telephone.begin())throw Error('fichier');for(let i=0;i<s.length;i+=250000)if(!Telephone.append(s.slice(i,i+250000)))throw Error('fichier');Telephone.finish(name)}
async function restore(f){const o=JSON.parse(await f.text());if(o?.app!=='recettes'||o.version!==1)throw Error('format');let n=0;
 const ph=Object.entries(o.photos||{}).filter(([k,v])=>/^[\w-]+$/.test(k)&&/^data:image\//.test(v)).map(([k,v])=>[k,unb64(v)]);
 await write('photos',s=>ph.forEach(([k,b])=>s.put(b,k)));ph.forEach(([k,b])=>{urls[k]=URL.createObjectURL(b)});
 for(const c of C){const E=Object.entries(o[c]||{}).filter(([,d])=>d&&typeof(d.name??d.title)==='string');await write(c,s=>E.forEach(([k,d])=>s.put(d,k)));E.forEach(([k,d])=>mem[c].set(k,d));n+=E.length;tell(c)}
 return n}
const copy=async s=>{if(window.Telephone)Telephone.copy(s);else await navigator.clipboard.writeText(s)};
window.local={photo:id=>urls[id]||'',read,backup,restore,copy}}
