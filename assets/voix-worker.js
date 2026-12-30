/* HomeSoon — voix de SoonAi (Siwis, Pierre), calculées sur le téléphone, dans un worker pour ne pas figer l'écran.
   Le texte ne quitte jamais le téléphone : seuls les fichiers de voix sont téléchargés une fois (Hugging Face), puis
   gardés dans le cache « hs-voix-1 ». Messages : {op:'prep',voix} → {op:'prog',p} … {op:'pret'} ;
   {op:'dire',id,voix,texte} → {op:'son',id,pcm,sr} ; erreur → {op:'err',id,msg}. Voir CONVENTIONS.md, « Parler à SoonAi ». */
const DIR=new URL('vendor/piper-1/',self.location).href;
importScripts(DIR+'ort.wasm-core.min.js',DIR+'piper_phonemize.js');
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=DIR;
const HF='https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/';
const VOIX={siwis:{f:'siwis/medium/fr_FR-siwis-medium.onnx',sp:0},pierre:{f:'upmc/medium/fr_FR-upmc-medium.onnx',sp:1}};
const CACHE='hs-voix-1';
const prets={};let data=null;
async function charge(url,prog){const c=await caches.open(CACHE);let r=await c.match(url);if(r)return r.arrayBuffer();
  r=await fetch(url);if(!r.ok)throw new Error('téléchargement '+r.status);
  const tot=+r.headers.get('content-length')||0,rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;if(prog&&tot)prog(n/tot)}
  const b=new Blob(parts);await c.put(url,new Response(b));return b.arrayBuffer()}
function voix(v,prog){const V=VOIX[v];if(!V)return Promise.reject(new Error('voix inconnue'));
  return prets[V.f]||(prets[V.f]=(async()=>{
    const cfg=JSON.parse(new TextDecoder().decode(await charge(HF+V.f+'.json')));
    if(!data)data=await (await fetch(DIR+'piper_phonemize.data')).arrayBuffer();
    const s=await ort.InferenceSession.create(await charge(HF+V.f,prog),{executionProviders:['wasm']});return{cfg,s}})().catch(e=>{delete prets[V.f];throw e}))}
function phonemes(cfg,texte){return new Promise((ok,ko)=>{createPiperPhonemize({
    print:d=>{try{ok(JSON.parse(d).phoneme_ids)}catch(e){ko(e)}},printErr:m=>ko(new Error(m)),
    locateFile:u=>DIR+u.split('/').pop(),getPreloadedPackage:()=>data
  }).then(m=>m.callMain(['-l',cfg.espeak.voice,'--input',JSON.stringify([{text:texte}]),'--espeak_data','/espeak-ng-data'])).catch(ko)})}
async function dire(v,texte){const{cfg,s}=await voix(v),ids=await phonemes(cfg,texte),I=cfg.inference;
  const feeds={input:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.from([ids.length],BigInt)),
    scales:new ort.Tensor('float32',Float32Array.from([I.noise_scale,I.length_scale,I.noise_w]))};
  if(Object.keys(cfg.speaker_id_map||{}).length)feeds.sid=new ort.Tensor('int64',BigInt64Array.from([VOIX[v].sp],BigInt));
  const out=await s.run(feeds);return{pcm:out.output.data,sr:cfg.audio.sample_rate}}
let file=Promise.resolve();
onmessage=e=>{const m=e.data;
  if(m.op==='prep')voix(m.voix,p=>postMessage({op:'prog',voix:m.voix,p})).then(()=>postMessage({op:'pret',voix:m.voix}),x=>postMessage({op:'err',voix:m.voix,msg:String(x&&x.message||x)}));
  if(m.op==='a')caches.open(CACHE).then(c=>c.match(HF+VOIX[m.voix].f)).then(r=>postMessage({op:'a',voix:m.voix,a:!!r}));
  if(m.op==='dire')file=file.then(()=>dire(m.voix,m.texte)).then(r=>postMessage({op:'son',id:m.id,pcm:r.pcm,sr:r.sr},[r.pcm.buffer]),x=>postMessage({op:'err',id:m.id,msg:String(x&&x.message||x)}))};
