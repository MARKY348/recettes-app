/* Lecture de texte hors ligne: PP-OCRv6 (Apache 2.0) avec onnxruntime-web (MIT).
   Fonctionne dans un Worker ou, à défaut, dans la page. */
const OCR=(()=>{
 let det,rec,chars;
 async function init(m){
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths={mjs:m.mjs,wasm:m.wasmUrl};ort.env.wasm.wasmBinary=m.wasm;ort.env.logLevel='error';
  const o={executionProviders:['wasm'],graphOptimizationLevel:'all'};
  det=await ort.InferenceSession.create(m.det,o);rec=await ort.InferenceSession.create(m.rec,o);
  chars=['',...m.chars.split('\n'),' ']}
 const cv=(w,h)=>{const c=new OffscreenCanvas(w,h);return[c,c.getContext('2d',{willReadFrequently:true})]};
 function tensor(x,w,h){const p=x.getImageData(0,0,w,h).data,n=w*h,f=new Float32Array(n*3);for(let i=0;i<n;i++){f[i]=p[i*4+2]/127.5-1;f[n+i]=p[i*4+1]/127.5-1;f[2*n+i]=p[i*4]/127.5-1}return new ort.Tensor('float32',f,[1,3,h,w])}
 function turn(b,r){if(!r)return b;const s=r%180?[b.height,b.width]:[b.width,b.height],[c,x]=cv(...s);x.translate(s[0]/2,s[1]/2);x.rotate(r*Math.PI/180);x.drawImage(b,-b.width/2,-b.height/2);return c}
 const hull=P=>{P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=Q=>{const h=[];for(const p of Q){while(h.length>1&&cr(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();return h};return[...half(P),...half([...P].reverse())]};
 function minRect(P){const H=hull(P);let best;for(let i=0;i<H.length;i++){const a=H[i],b=H[(i+1)%H.length];let t=Math.atan2(b[1]-a[1],b[0]-a[0]);const c=Math.cos(t),s=Math.sin(t);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const p of H){const u=p[0]*c+p[1]*s,v=-p[0]*s+p[1]*c;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}const A=(u1-u0)*(v1-v0);if(!best||A<best.A){const u=(u0+u1)/2,v=(v0+v1)/2;best={A,cx:u*c-v*s,cy:u*s+v*c,w:u1-u0,h:v1-v0,t}}}
  if(!best)return null;let{t}=best;while(t>Math.PI/4){t-=Math.PI/2;[best.w,best.h]=[best.h,best.w]}while(t<=-Math.PI/4){t+=Math.PI/2;[best.w,best.h]=[best.h,best.w]}best.t=t;return best}
 async function detect(img){
  const W=img.width,H=img.height,mn=Math.min(W,H),mx=Math.max(W,H);let k=mn<736?736/mn:mn>960?960/mn:1;if(mx*k>2400)k=2400/mx;
  const w=Math.max(32,Math.round(W*k/32)*32),h=Math.max(32,Math.round(H*k/32)*32),[,x]=cv(w,h);x.imageSmoothingQuality='high';x.drawImage(img,0,0,w,h);
  const r=await det.run({[det.inputNames[0]]:tensor(x,w,h)}),p=r[det.outputNames[0]].data,seen=new Uint8Array(w*h),out=[],st=[];
  for(let i=0;i<p.length;i++){if(seen[i]||p[i]<=.3)continue;st.push(i);seen[i]=1;let n=0,sum=0;const L={},R={};
   while(st.length){const j=st.pop(),a=j%w,b=(j-a)/w;n++;sum+=p[j];if(!(b in L)||a<L[b])L[b]=a;if(!(b in R)||a>R[b])R[b]=a;
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const c=a+dx,d=b+dy;if(c<0||d<0||c>=w||d>=h)continue;const q=d*w+c;if(!seen[q]&&p[q]>.3){seen[q]=1;st.push(q)}}}
   if(n<12||sum/n<.5)continue;const P=[];for(const b in L){const y=+b;P.push([L[b],y],[R[b]+1,y],[L[b],y+1],[R[b]+1,y+1])}
   const q=minRect(P);if(!q||Math.min(q.w,q.h)<3)continue;const e=q.w*q.h*1.6/(2*(q.w+q.h));q.w+=2*e;q.h+=2*e;
   out.push({cx:q.cx*W/w,cy:q.cy*H/h,w:q.w*W/w,h:q.h*H/h,t:q.t})}
  return out}
 async function recog(img,b){
  const w=Math.min(3200,Math.max(24,Math.ceil(48*b.w/b.h))),[,x]=cv(w,48);x.fillStyle='#fff';x.fillRect(0,0,w,48);x.imageSmoothingQuality='high';x.scale(w/b.w,48/b.h);x.translate(b.w/2,b.h/2);x.rotate(-b.t);x.drawImage(img,-b.cx,-b.cy);
  const r=await rec.run({[rec.inputNames[0]]:tensor(x,w,48)}),o=r[rec.outputNames[0]],[,T,C]=o.dims,d=o.data;let s='',last=0,sc=0,n=0;
  for(let t=0;t<T;t++){let m=0,v=-1;for(let c=0,i=t*C;c<C;c++,i++)if(d[i]>v){v=d[i];m=c}if(m&&m!==last){s+=chars[m]??'';sc+=v;n++}last=m}
  return{text:s.trim(),score:n?sc/n:0}}
 async function read(img,tick){
  let boxes=await detect(img);const tall=boxes.filter(b=>b.h>b.w*1.5).length;
  if(boxes.length>3&&tall>boxes.length*.6){img=turn(img,90);boxes=await detect(img)}
  const top=[...boxes].sort((a,b)=>b.w-a.w).slice(0,5),test=async(i,B)=>{let s=0;for(const b of B)s+=(await recog(i,b)).score;return s/(B.length||1)};
  if(top.length){const s=await test(img,top);if(s<.7){const f=turn(img,180),fb=top.map(b=>({...b,cx:img.width-b.cx,cy:img.height-b.cy}));if(await test(f,fb)>s+.1){boxes=boxes.map(b=>({...b,cx:img.width-b.cx,cy:img.height-b.cy}));img=f}}}
  const lines=[];let n=0;for(const b of boxes){if(b.h>b.w*2.5){n++;continue}const r=await recog(img,b);n++;tick?.(n/boxes.length);if(r.text&&r.score>.45)lines.push({...r,...b})}
  return{lines,w:img.width,h:img.height}}
 return{init,read}})();
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=async e=>{const{id,op,arg}=e.data;try{const r=op==='init'?await OCR.init(arg):await OCR.read(arg,p=>postMessage({id,tick:p}));postMessage({id,ok:r??null})}catch(x){postMessage({id,err:String(x?.message||x)})}};
