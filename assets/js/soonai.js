/* HomeSoon — SoonAi : l’assistant, SoonAi en grand (accueil du chantier), « SoonAi t’emmène », signaler une réponse.
   Fichier 4 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Assistant ---------- */
/* L'assistant ne modifie rien lui-même : la fonction serveur « assistant » (supabase/functions/assistant) renvoie un texte et
   des propositions ; HomeSoon les vérifie, les montre en cartes, et ne les écrit qu'au clic sur « Appliquer » (annulable). */
const ASSIST_FN='rapid-action'; /* nom de la fonction dans Supabase › Edge Functions */
let aiLog=[],aiProps=[],aiBusy=false;
/* Pendant que SoonAi réfléchit : trois points qui dansent et une phrase qui change toutes les 2,5 s,
   pour qu'on voie qu'il travaille (même quand le téléphone coupe les animations). */
const AI_PENSE=['Je réfléchis','Je regarde ton chantier','Je fais le point sur le planning','Je prépare ma réponse','Encore un petit instant'],
  AI_PENSE_PH=['Je regarde ta photo','Je cherche ce qu’on y voit','Je prépare ma réponse','Encore un petit instant'];
let aiPi=0,aiPt=null,aiPPh=false;
const aiPense=()=>{const l=aiPPh?AI_PENSE_PH:AI_PENSE;return l[Math.min(aiPi,l.length-1)]};
const aiPenseH=()=>`<span class="sothink">${aiPense()}</span><span class="sodots" aria-hidden="true"><i></i><i></i><i></i></span>`;
function aiPenseGo(ph){clearInterval(aiPt);aiPi=0;aiPPh=!!ph;aiPt=setInterval(()=>{if(!aiBusy){clearInterval(aiPt);return}aiPi++;document.querySelectorAll('.sothink').forEach(e=>e.textContent=aiPense())},2500)}
/* Ce que SoonAi a le droit de proposer : un réglage par utilisateur (métadonnées de son compte Supabase). */
const AI_FAM=[['taches','Tâches','ajouter, modifier, décaler, marquer comme fait'],['fournitures','Fournitures','ajouter ce qu’il faut acheter pour une tâche'],['achats','Achats','statut, prix estimé, magasin, délai de livraison'],['heures','Heures des Homies','absences, journées de rattrapage'],['argent','Argent','argent disponible, rentrées par mois, plafond, marge']];
const AI_DEF={taches:true,fournitures:true,achats:true,heures:true,argent:false};
let aiCfg={...AI_DEF};
const AI_OP={ajouter_tache:'taches',modifier_tache:'taches',marquer_fait:'taches',ajouter_fourniture:'fournitures',statut_achat:'achats',modifier_achat:'achats',exception_heures:'heures',regler_argent:'argent'};
const aiOk=op=>!!aiCfg[AI_OP[op]];
const aiAchStat=a=>a.sa==='recu'||a.fait?'reçu':a.sa==='commande'?'commandé':'à acheter';
function aiCtx(){const P=plan(cur).res,p=curProj()||{},fin=[...tasks].filter(t=>!t.fait).map(t=>(planFin(cur).res.get(t.id)||{}).end||'').sort().pop()||'';
  const tk=tasks.filter(t=>t.cat!=='Achat'),ac=tasks.filter(t=>t.cat==='Achat');
  return{fonctions_homesoon:repCtx(),aides:typeof prmCtx==='function'?prmCtx():undefined,prix_indicatifs:typeof prixCtx==='function'?prixCtx():undefined,aujourdhui:today(),chantier:p.nom||'',piece_ouverte:pieceOpen||'',fin_estimee:fin,peut_proposer:AI_FAM.filter(f=>aiCfg[f[0]]).map(f=>f[1]),
    argent:{disponible:num(p.argent),rentrees_par_mois:num(p.rentree),plafond:num(p.plafond),marge_imprevus_pct:margeOf(p),budget_probable:budgetOf(cur).prob,deja_paye:budgetOf(cur).paid},
    personnes:people().map(x=>({nom:x.nom,heures_lun_dim:x.h})),exceptions_heures:dsp().exc||[],
    etapes:etapes(cur).map(e=>e.n),pieces:rooms().map(r=>r.n),
    taches:tk.map(t=>{const r=P.get(t.id)||{},e=etapeOf(t);return{id:t.id,piece:t.piece,titre:t.titre,etape:e>=0?etapeNom(e):'',heures:[num(t.min),num(t.max)],qui:t.art?'Un artisan':t.qui||'',
      fait:!!t.fait,fait_le:t.fait?t.faitLe||'':'',jour_fixe:t.date||'',pas_avant:t.debut||'',fournitures:besoins(t),debut_prevu:t.fait?'':r.start||'',fin_prevue:t.fait?'':r.end||'',sechage_jours:sechJ(t)||undefined,sec_apres_le:sechFin(t,r)||undefined,dehors:METEO_ON&&dehors(t)||undefined,pluie_prevue:METEO_ON&&!t.fait&&dehors(t)&&[...new Set((r.parts||[]).map(p=>p.d))].filter(metPluie).join(', ')||undefined,note:t.note||''}}),
    achats:ac.map(a=>({id:a.id,piece:a.piece,titre:a.titre,statut:aiAchStat(a),livraison:a.liv||'',prix_estime:num(a.pe),paye:num(a.pp),magasin:a.mag||'',delai_jours:delai(a),a_commander_avant:cmdAvant(a)||'',pour:tk.filter(t=>needs(t,a.id)).map(t=>t.id)}))}}
/* Vérifie une proposition et prépare son application. Renvoie null si elle n'est pas valable. */
function aiCheck(o){const T=id=>tasks.find(t=>t.id===id),isD=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||''),H=x=>{const v=num(x);return v>0&&v<=200?v:0},
  why=o.pourquoi?String(o.pourquoi).slice(0,200):'',noms=people().map(p=>p.nom);
  const qui=q=>!q?'':norm(q)==='un artisan'?'art':noms.find(n=>norm(n)===norm(q))||null;
  if(!aiOk(o.op))return null;
  switch(o.op){
  case'ajouter_tache':{const titre=String(o.titre||'').trim().slice(0,120),piece=String(o.piece||'').trim().slice(0,60);if(!titre||!piece)return null;
    const mn=H(o.min)||1,mx=Math.max(mn,H(o.max)||mn),q=qui(o.qui);if(q===null)return null;
    const fs=(Array.isArray(o.fournitures)?o.fournitures:[]).slice(0,8).map(f=>({titre:String(f&&f.titre||'').trim().slice(0,120),pe:Math.max(0,Math.min(100000,num(f&&f.prix)))})).filter(f=>f.titre);
    return{why,fs,lbl:`Ajouter « ${titre} » dans ${piece} (${fmtH(mn,mx)}${q&&q!=='art'?', '+q:q==='art'?', artisan':''}${isD(o.jour_fixe)?', le '+fmtD(o.jour_fixe):''})${fs.length?' avec '+fs.map(f=>f.titre+(f.pe?' (≈ '+eur(f.pe)+')':'')).join(', '):''}`,
      mk:()=>{const r=rooms().find(x=>norm(x.n)===norm(piece)),n=tasks.filter(t=>norm(t.piece)===norm(piece));
        return{id:newId('t'),projet:cur,piece:r?r.n:piece,pieceOrdre:r?r.o:Math.max(0,...tasks.map(t=>num(t.pieceOrdre)))+1,titre,cat:guessCat(titre),min:mn,max:mx,qui:q&&q!=='art'?q:'',art:q==='art',
          date:isD(o.jour_fixe)?o.jour_fixe:'',debut:isD(o.pas_avant)?o.pas_avant:'',note:'',hr:0,attend:'',attends:[],mag:'',sa:'',pe:0,pp:0,liv:'',fait:false,faitLe:'',ordre:Math.max(0,...n.map(t=>num(t.ordre)))+1}}}}
  case'modifier_tache':{const t=T(o.id);if(!t||t.cat==='Achat')return null;const nx={},d=[];
    if(H(o.min)||H(o.max)){nx.min=H(o.min)||num(t.min);nx.max=Math.max(nx.min,H(o.max)||num(t.max));d.push(fmtH(nx.min,nx.max))}
    if(o.qui!==undefined){const q=qui(o.qui);if(q===null)return null;nx.qui=q==='art'?'':q;nx.art=q==='art';d.push(q==='art'?'confiée à un artisan':q?'pour '+q:'n’importe qui')}
    if(o.jour_fixe!==undefined&&(isD(o.jour_fixe)||o.jour_fixe===''||o.jour_fixe===null)){nx.date=isD(o.jour_fixe)?o.jour_fixe:'';d.push(nx.date?'le '+fmtD(nx.date):'sans jour fixé')}
    if(o.pas_avant!==undefined&&(isD(o.pas_avant)||o.pas_avant===''||o.pas_avant===null)){nx.debut=isD(o.pas_avant)?o.pas_avant:'';d.push(nx.debut?'pas avant le '+fmtD(nx.debut):'sans date de début')}
    if(o.titre){nx.titre=String(o.titre).trim().slice(0,120);d.push(`renommée « ${nx.titre} »`)}
    if(!d.length)return null;return{why,t,nx,lbl:`« ${t.titre} » : ${d.join(', ')}`}}
  case'ajouter_fourniture':{const t=T(o.tache_id),titre=String(o.titre||'').trim().slice(0,120);if(!t||t.cat==='Achat'||!titre)return null;const pe=Math.max(0,Math.min(100000,num(o.prix)));
    return{why,t,lbl:`Fourniture pour « ${t.titre} » : ${titre}${pe?' (≈ '+eur(pe)+')':''}`,
      mk:()=>({id:newId('t'),projet:cur,piece:t.piece,pieceOrdre:t.pieceOrdre,titre,cat:'Achat',min:0,max:0,qui:'',art:false,date:'',debut:'',note:'',hr:0,attend:'',attends:[],mag:'',sa:'',pe,pp:0,liv:'',fait:false,faitLe:'',ordre:num(t.ordre)-.5})}}
  case'statut_achat':{const a=T(o.id);if(!a||a.cat!=='Achat')return null;const s={commande:'commande',recu:'recu',a_acheter:''}[o.statut];if(s===undefined)return null;
    const nx={sa:s,fait:s==='recu',faitLe:s==='recu'?today():''};if(s==='commande')nx.liv=isD(o.livraison)?o.livraison:a.liv||'';
    return{why,t:a,nx,lbl:`« ${a.titre} » : ${s==='recu'?'reçu':s==='commande'?'commandé'+(nx.liv?', livraison le '+fmtD(nx.liv):''):'à acheter'}`}}
  case'modifier_achat':{const a=T(o.id);if(!a||a.cat!=='Achat')return null;const nx={},d=[];
    if(o.prix!==undefined){const v=Math.max(0,Math.min(100000,num(o.prix)));nx.pe=v;d.push('prix estimé '+eur(v))}
    if(o.magasin!==undefined){nx.mag=String(o.magasin||'').trim().slice(0,60);d.push(nx.mag?'chez '+nx.mag:'sans magasin')}
    if(o.delai_jours!==undefined){const v=Math.round(num(o.delai_jours));if(v<0||v>365)return null;nx.del=v;d.push('délai '+v+' j')}
    if(o.livraison!==undefined&&a.sa==='commande'){nx.liv=isD(o.livraison)?o.livraison:'';d.push(nx.liv?'livraison le '+fmtD(nx.liv):'livraison inconnue')}
    if(!d.length)return null;return{why,t:a,nx,lbl:`Achat « ${a.titre} » : ${d.join(', ')}`}}
  case'regler_argent':{const p=curProj();if(!p)return null;const nx={},d=[],m=x=>Math.max(0,Math.min(10000000,num(x)));
    if(o.disponible!==undefined){nx.argent=m(o.disponible);d.push('argent disponible '+eur(nx.argent))}
    if(o.rentrees_par_mois!==undefined){nx.rentree=m(o.rentrees_par_mois);d.push(eur(nx.rentree)+' de rentrées par mois')}
    if(o.plafond!==undefined){nx.plafond=m(o.plafond);d.push(nx.plafond?'plafond '+eur(nx.plafond):'sans plafond')}
    if(o.marge_pct!==undefined){nx.marge=Math.min(100,Math.round(m(o.marge_pct)));d.push('marge '+nx.marge+' %')}
    if(!d.length)return null;return{why,proj:p,nx,lbl:`Argent du chantier : ${d.join(', ')}`}}
  case'marquer_fait':{const t=T(o.id);if(!t||t.fait)return null;const a=t.cat==='Achat';return{why,t,nx:a?{fait:true,faitLe:today(),sa:'recu'}:{fait:true,faitLe:today()},lbl:`« ${t.titre} » : ${a?'reçu':'fait'}`}}
  case'exception_heures':{if(!isD(o.du)||num(o.h)>16)return null;const au=isD(o.au)&&o.au>=o.du?o.au:o.du,q=qui(o.qui);if(q===null||q==='art')return null;const h=Math.max(0,Math.min(24,num(o.h)));
    return{why,exc:{du:o.du,au,qui:q,h},lbl:`Heures ${au===o.du?'le '+fmtD(o.du):'du '+fmtD(o.du)+' au '+fmtD(au)} : ${h} h par jour pour ${q||'tout le monde'}`}}}
  return null}
function aiDraw(){const L=$('aiLog');$('aiFace').innerHTML=mascot(aiBusy?'reflechit':'content',false);$('aiFace').classList.toggle('busy',aiBusy);
  L.innerHTML=aiLog.map((m,i)=>`${aiSep(m,i)}<div class="aim ${m.r}">${m.img?`<img src="${esc(m.img)}" alt="Ta photo">`:''}${m.r==='u'?esc(m.t):esc(m.t).replace(/\n/g,'<br>')}${m.q?`<button type="button" class="aisig" data-aisig="${i}" ${m.sig?'disabled':''}>${m.sig?'Signalée, merci':'Signaler cette réponse'}</button>`:''}${aiGoH(m,i)}</div>`).join('')+(aiBusy?`<div class="aim a busy" role="status">${aiPenseH()}</div>`:'')
    +(aiProps.length?`<div class="aiprops"><p class="hint">Propositions : rien n’est changé tant que tu n’appliques pas.</p>${aiProps.map((p,i)=>`<label class="aip"><input type="checkbox" data-aip="${i}" ${p.on?'checked':''}><span><b>${esc(p.lbl)}</b>${p.why?`<small>${esc(p.why)}</small>`:''}</span></label>`).join('')}
      <div class="aiact"><button type="button" class="pri" id="aiApply">Appliquer (${aiProps.filter(p=>p.on).length})</button><button type="button" id="aiDrop">Ignorer</button></div></div>`:'');
  $('aiEx').hidden=aiLog.length>0;L.scrollTop=L.scrollHeight;if(view()==='soonai'&&!$('vSoon').hidden)renderSoon(plan(cur))}
function openAI(){if(!canWrite)return;aiPeekHide();aiDraw();$('aiDlg').hidden=false;$('aiBtn').hidden=true;document.body.classList.add('aiopen');$('aiIn').focus()}
function closeAI(){$('aiDlg').hidden=true;document.body.classList.remove('aiopen');render()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('aiDlg').hidden&&!document.querySelector('dialog[open]'))closeAI()});
/* Photo pour SoonAi : réduite (1280 px), envoyée avec le message, jamais enregistrée. */
let aiImg=null;
const AI_BILAN='Fais-moi le bilan de la semaine : ce qu’on a fait ces 7 derniers jours, ce qui a glissé et pourquoi, et les 3 choses les plus importantes pour la semaine qui vient.';
const AI_PHOTO_Q='Qu’est-ce que tu vois sur cette photo, et qu’est-ce que je dois faire ?';
function aiImgDraw(){const el=$('aiImg');el.hidden=!aiImg;el.innerHTML=aiImg?`<img src="${esc(aiImg.url)}" alt="Photo à envoyer"><span>Photo prête : écris ta question ou envoie directement.</span><button type="button" data-aiimgx>Retirer</button>`:'';
  {const so=$('soImg');so.hidden=!aiImg;so.innerHTML=aiImg?`<img src="${esc(aiImg.url)}" alt="Photo à envoyer"><span>Photo prête : écris ta question ou envoie directement.</span><button type="button" data-soimgx>Retirer</button>`:''}
  $('aiIn').placeholder=aiImg?'C’est grave ?':'Ta question…'}
async function aiPhoto(f){if(!f||!/^image\//.test(f.type))return;const blob=await shrink(f,1280);
  if(blob.size>3.5e6){toast('Photo trop lourde : essaie une photo plus petite.');return}
  const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=ko;r.readAsDataURL(blob)}).catch(()=>'');
  if(!data)return;if(aiImg)URL.revokeObjectURL(aiImg.url);aiImg={data,type:blob.type||'image/jpeg',url:URL.createObjectURL(blob)};aiImgDraw();$('aiIn').focus()}
async function aiSend(msg){msg=msg.trim();const img=aiImg;if(!msg&&img)msg=AI_PHOTO_Q;if(!msg||aiBusy)return;aiLog.push({r:'u',t:msg,img:img&&img.url,ou:aiOu()});aiImg=null;aiImgDraw();aiProps=[];aiBusy=true;aiPenseGo(img);$('aiIn').value='';aiDraw();
  let res=null,err='';
  try{const body={outils:Object.keys(AI_OP).filter(aiOk),message:msg,historique:aiLog.slice(-9,-1).map(m=>({role:m.r==='u'?'user':'assistant',content:m.img?'(photo envoyée) '+m.t:m.t})),contexte:aiCtx()};if(img)body.image={media_type:img.type,data:img.data};
    const r=sb&&sb.functions?await sb.functions.invoke(ASSIST_FN,{body}):{error:{message:'indisponible'}};
    if(r.error){const s=r.error.context&&r.error.context.status;let d='';try{d=s?((await r.error.context.json()).error||''):''}catch(e){}console.error('assistant',s,r.error.message,d);
      err=s===404||/indisponible/i.test(r.error.message||'')?'SoonAi n’est pas encore branché sur ce site.'
        :!s?'SoonAi est injoignable : vérifie ta connexion, puis réessaie.'
        :s===401?'SoonAi ne te reconnaît pas : déconnecte-toi puis reconnecte-toi.'
        :s===429?(/limite du jour/i.test(d)?'Tu as atteint la limite de SoonAi pour aujourd’hui (60 demandes). Il sera de retour demain.':'SoonAi est très sollicité : réessaie dans quelques minutes.')
        :'SoonAi n’est pas disponible pour l’instant. Réessaie dans un moment.'}
    else res=r.data}catch(e){console.error(e);err='SoonAi n’a pas pu répondre. Vérifie ta connexion.'}
  aiBusy=false;clearInterval(aiPt);
  if(res){const np=Array.isArray(res.propositions)&&res.propositions.length;aiLog.push({r:'a',q:msg,ph:!!img,t:String(res.texte||'').slice(0,3000)||(np?'Voici ce que je propose :':'Oups, je n’ai pas réussi à formuler ma réponse. Peux-tu reposer ta question autrement ?')});
    const ps=(Array.isArray(res.propositions)?res.propositions:[]).slice(0,15).map(o=>{const c=aiCheck(o);return c&&Object.assign(c,{op:o.op,raw:o})}).filter(Boolean);ps.forEach(p=>p.on=true);aiProps=ps;
    const drop=(res.propositions||[]).length-ps.length;if(drop>0)aiLog.push({r:'a',t:`(${drop} proposition${drop>1?'s':''} écartée${drop>1?'s':''} car incohérente${drop>1?'s':''} avec ton chantier.)`})}
  else aiLog.push({r:'a e',t:err});
  let go=null;if(res)for(let i=aiLog.length-1;i>=0;i--)if(aiLog[i].q===msg){const a=aiLog[i];a.go=aiGo(msg,a.t);if(!aiProps.length&&a.go.auto&&!(typeof prmSansGo==='string'&&prmSansGo===msg))go={a,g:a.go[0]};break}
  aiDraw();if(go)aiGoOpen(go.g,go.a)}
async function aiApply(){const ps=aiProps.filter(p=>p.on);if(!ps.length)return;
  const made=[],touched=new Map(),excs=[];
  let projPrev=null,projP=null;
  for(const p of ps){
    if(p.exc){excs.push(p.exc);continue}
    if(p.proj){projP=p.proj;if(!projPrev)projPrev=clean(p.proj);Object.assign(p.proj,p.nx);continue}
    if(p.mk){const o=p.mk();made.push(o);all.push(o);
      if(p.fs&&p.fs.length){const fa=p.fs.map((f,i)=>({...o,id:newId('t'),titre:f.titre,cat:'Achat',min:0,max:0,qui:'',art:false,date:'',debut:'',pe:f.pe,ordre:num(o.ordre)-.5+i*.01}));
        made.push(...fa);all.push(...fa);o.attends=fa.map(a=>a.id);o.attend=o.attends[0]}
      if(p.t){if(!touched.has(p.t))touched.set(p.t,clean(p.t));const ids=[...besoins(p.t),o.id];p.t.attends=ids;p.t.attend=ids[0]}}
    else if(p.t){if(!touched.has(p.t))touched.set(p.t,clean(p.t));Object.assign(p.t,p.nx)}}
  const prevD=dispo;
  if(excs.length){const d=JSON.parse(JSON.stringify(dsp()));delete d.defaut;delete d.ancien;d.exc=[...(d.exc||[]),...excs].sort((a,b)=>a.du.localeCompare(b.du));dispo={...d,g:true}}
  aiProps=[];render();aiDraw();
  const list=[...made,...touched.keys()];
  const okT=list.length?await writeMany(list):true,okD=excs.length&&okT?await save('reglages','dispo',dispo):true,okP=projP&&okT&&okD?await save('projets',projP.id,clean(projP)):true;
  const back=async()=>{all=all.filter(t=>!made.includes(t));for(const[t,o]of touched)remet(t,o);if(excs.length)dispo=prevD;render();
    if(touched.size)await writeMany([...touched.keys()]);for(const t of made)await write(t.id,null,true);if(excs.length&&prevD)await save('reglages','dispo',prevD);if(projP&&projPrev){for(const k of Object.keys(projP))if(k!=='id')delete projP[k];Object.assign(projP,projPrev);render();await save('projets',projP.id,projPrev)}};
  if(!okT||!okD||!okP){await back();return}
  aiLog.push({r:'a',t:`C’est appliqué : ${ps.length} changement${ps.length>1?'s':''}. Le planning est recalculé.`});aiDraw();
  toast(`SoonAi : ${ps.length} changement${ps.length>1?'s':''} appliqué${ps.length>1?'s':''}`,back)}
$('aiFrm').addEventListener('submit',e=>{e.preventDefault();aiSend($('aiIn').value)});
$('aiPh').addEventListener('change',e=>{aiPhoto(e.target.files[0]);e.target.value=''});
$('aiIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();aiSend($('aiIn').value)}});
$('aiDlg').addEventListener('click',e=>{const b=e.target.closest('button,input[data-aip]');if(!b)return;
  if(b.dataset.aip!==undefined){aiProps[b.dataset.aip].on=b.checked;$('aiApply').textContent=`Appliquer (${aiProps.filter(p=>p.on).length})`}
  else if(b.dataset.aiex!==undefined)aiSend(b.textContent);
  else if(b.dataset.aibilan!==undefined)aiSend(AI_BILAN);else if(b.dataset.aiphoto!==undefined)$('aiPh').click();
  else if(b.dataset.aiimgx!==undefined){URL.revokeObjectURL(aiImg.url);aiImg=null;aiImgDraw()}
  else if(b.dataset.aisig!==undefined)aiSignaler(aiLog[b.dataset.aisig]);
  else if(b.id==='aiApply')aiApply();else if(b.id==='aiDrop'){aiProps=[];aiDraw()}else if(b.id==='aiClose')closeAI()});
$('aiBtn').addEventListener('click',openAI);
/* ---------- SoonAi en grand : l'accueil du chantier (#soonai) ----------
   SoonAi au centre pose devant lui des cartes : celles du jour (calculées ici, sans IA, donc sans coût), ou, après une demande,
   ses propositions à cocher. Rien ne change sans un clic : « Garder » applique les cartes cochées (annulable, comme dans la
   fenêtre SoonAi, qui partage la même conversation). */
let soRep=false,soHi=0,soKey='';
const SO_OP={ajouter_tache:['t','cal','Nouvelle tâche'],modifier_tache:['t','cal','Tâche à changer'],marquer_fait:['g','cal','C’est fait'],ajouter_fourniture:['a','achat','À acheter'],
  statut_achat:['a','achat','Achat'],modifier_achat:['a','achat','Achat'],exception_heures:['g','clock','Heures des Homies'],regler_argent:['a','eur','Argent']};
const SO_VIDE=['Refaire la salle de bain','Repeindre le salon','Rénover la cuisine'];
/* [question, ce qui part à SoonAi si différent, mot court affiché sous l'icône, icône] */
const SO_SUG=[['Le bilan de ma semaine',AI_BILAN,'Mon bilan','graph'],COACH_ON?['Qu’est-ce que je peux faire aujourd’hui ?','','Quoi faire ?','cal']:['On a pris du retard : que faire ?','','Un retard ?','alerte'],['Qu’est-ce que je dois commander ?','','Quoi commander ?','achat']];
const soAFaire=a=>isAchat(a)&&!a.fait&&a.sa!=='recu'&&a.sa!=='commande';
/* La première tâche à débloquer (la plus tôt dans le planning si tout était commandé) et ses achats, ou null si ce n'est pas un achat à faire maintenant qui bloque. */
function soPremier(td){const pl=plan(null,{dispo:true}),L=tasks.filter(t=>t.cat!=='Achat'&&!t.fait).map(t=>({t,r:pl.res.get(t.id),ach:tasks.filter(a=>soAFaire(a)&&needs(t,a.id))}))
    .filter(x=>x.r&&x.r.start&&x.ach.length).sort((a,b)=>a.r.start.localeCompare(b.r.start)||num(a.t.pieceOrdre)-num(b.t.pieceOrdre)||num(a.t.ordre)-num(b.t.ordre));
  const x=L[0];return x&&!x.ach.some(a=>(f=>f&&(f.manque||f.d>td))(fondsDe(a.id)))?x:null}
/* Les cartes du jour : la prochaine tâche, les commandes urgentes, un retard, l'artisan qui vient, le budget. */
function soJour(pl){const td=pl.td,me=moi(),out=[],W=tasks.filter(t=>t.cat!=='Achat'),todo=W.filter(t=>!t.fait);
  const dl=d=>jourDit(d,td),n0=prochaines(pl,me,1)[0];
  if(n0){const r=pl.res.get(n0.t.id);out.push({k:'t',ic:'cal',h:`À faire ${dl(n0.d)} · ${r&&r.est?'≈ 2 h':hh(r?r.h:mid(n0.t))}`,n:n0.t.titre,d:n0.t.piece||'',ed:n0.t.id,
    b:canWrite?`<button type="button" class="pri" data-ck="${esc(n0.t.id)}">${ic('ok')}C’est fait</button><button type="button" data-later="${esc(n0.t.id)}">${ic('tard')}Pas maintenant</button>`:''})}
  out.push(...metSoon(pl));
  const av=tasks.filter(a=>isAchat(a)&&!a.fait&&a.sa!=='recu'&&a.sa!=='commande'&&!(f=>f&&(f.manque||f.d>td))(fondsDe(a.id))&&(cmdUrg(a)||((x=>x&&x<=td)(cmdAvant(a)))))
    .map(a=>({a,deb:tasks.filter(t=>!t.fait&&needs(t,a.id)),c:cmdAvant(a)})).filter(x=>x.deb.length).sort((x,y)=>(x.c||'').localeCompare(y.c||''));
  /* Rien à faire parce que tout attend un achat : on ne montre que ce qu'il faut pour la première tâche. */
  const n1=n0||prochaines(pl,'',1)[0]?null:soPremier(td);
  if(n1){for(const a of n1.ach)out.push({k:'t',ic:'achat',h:neuf(cur)?'Pour démarrer':'Pour continuer',n:a.titre,d:`pour pouvoir « ${n1.t.titre} »${num(a.pe)?' · ≈ '+eur(num(a.pe)):''}`,ed:a.id,
      b:canWrite?`<button type="button" class="pri" data-acmd="${esc(a.id)}">${ic('camion')}C’est commandé</button><button type="button" data-arecu="${esc(a.id)}">${ic('boite')}Je l’ai déjà</button>`:''});
    const r=tasks.filter(a=>soAFaire(a)&&!n1.ach.includes(a)&&todo.some(t=>needs(t,a.id))).length;
    if(r)out.push({suite:r})}
  else for(const{a,deb,c}of av.slice(0,2))out.push({k:c&&c<td&&!neuf(cur)&&!COACH_ON?'r':'a',ic:'achat',h:c&&c<td?(COACH_ON?'N’oublie pas':neuf(cur)?'À commander dès que possible':'À commander, en retard'):c===td?'À commander aujourd’hui':c?'À commander avant le '+fmtJ(c).replace(/^\S+ /,''):'À commander',
    n:a.titre,d:`pour pouvoir « ${deb[0].titre} »${num(a.pe)?' · ≈ '+eur(num(a.pe)):''}`,ed:a.id,
    b:canWrite?`<button type="button" class="pri" data-acmd="${esc(a.id)}">${ic('camion')}C’est commandé</button><button type="button" data-arecu="${esc(a.id)}">${ic('boite')}Je l’ai déjà</button>`:''});
  for(const a of alertsOf(pl,todo,tasks.filter(isAchat),7,false).filter(a=>a.k==='r'&&a.l!=='Bloquée'&&!out.some(o=>o.ed===a.t.id)).slice(0,1))
    out.push({k:'r',ic:'clock',h:a.l,n:a.t.titre,d:a.txt,ed:a.t.id,b:`<button type="button" data-ed="${esc(a.t.id)}">Ouvrir</button>`});
  for(let i=0;i<7;i++){const d=addD(td,i),x=(pl.days.get(d)||[]).find(x=>x.t.projet===cur&&x.who==='Artisan'&&!x.t.fait);
    if(x){out.push({k:'g',ic:'tool',h:'Un artisan · '+dl(d),n:x.t.titre,d:'Pense à confirmer qu’il vient.',ed:x.t.id,b:`<button type="button" data-ed="${esc(x.t.id)}">Ouvrir</button>`});break}}
  if(!tasks.length&&canWrite){out.push({k:'t',ic:'piece',h:'Ou à ta façon',n:'Ajoute tes pièces',d:'Pour chaque pièce, HomeSoon propose les tâches et les achats, dans le bon ordre.',b:'<button type="button" data-newroom2>+ Ajouter une pièce</button>'});
    if(!dispo&&!Object.keys(dispoBy).length)out.push({k:'g',ic:'clock',h:'Tes Homies',n:'Qui travaille, et combien d’heures ?',d:`Pour l’instant, je compte ${people().map(x=>x.nom).join(' et ')} : 2 h en semaine, 6 h le week-end.`,b:'<button type="button" data-dispo>Régler les heures</button>'})}
  const p=curProj()||{},B=budgetOf(cur),pf=num(p.plafond);
  if(pf&&B.prob>pf)out.push({k:'a',ic:'eur',h:'Budget dépassé',n:`${eur(B.prob)} prévus pour ${eur(pf)}`,d:'Regarde ce qui peut attendre.',b:`<button type="button" data-sogo="#achats">Voir le budget</button>`});
  return{out,n0,n1,todo}}
function soBonjour(j){const P=people(),me=moi(),nm=me||(P.length===1?P[0].nom:''),hi=`Salut${nm&&norm(nm)!=='moi'?' '+esc(nm):''} !`;
  if(!tasks.length)return`${hi} Ce chantier est encore vide. Dis-moi ce que tu veux faire, par exemple « refaire la salle de bain » : je te propose les tâches dans l’ordre, avec ce qu’il faut acheter.`;
  if(!j.todo.length)return`${hi} Tout est fait sur ce chantier, bravo ! Une nouvelle idée ? Dis-la-moi.`;
  if(j.n1){const T=j.todo.length,quoi=j.n1.ach.length===1?`un achat : <b>${esc(j.n1.ach[0].titre)}</b>`:`${j.n1.ach.length} achats`;
    return`${neuf(cur)?`${hi} C’est prêt : <b>${T} tâche${T>1?'s':''}</b>. On commence par`:`${hi} La suite attend un achat. La prochaine tâche, c’est`} <b>${esc(j.n1.t.titre)}</b>. Il te faut d’abord ${quoi}.`}
  const c=j.out.length-(j.n0?1:0);
  return`${hi} ${j.n0?`Prochaine étape : <b>${esc(j.n0.t.titre)}</b>.`:'Rien de prévu prochainement : vérifie les heures de tes Homies.'}${c>0?` Et ${c===1?'une chose':c+' choses'} à ne pas oublier.`:''}`}
const soCard=(c,i)=>c.suite?`<button type="button" class="ib sosuite" data-sogo="#achats">${ic('liste')}<span>Ensuite : ${c.suite} autre${c.suite>1?'s':''} achat${c.suite>1?'s':''}</span><b aria-hidden="true">›</b></button>`:`<div class="socd" style="--i:${i}"><div class="sok ${c.k}">${ic(c.ic)}<span>${esc(c.h)}</span></div>${c.ed?`<button type="button" class="son" data-ed="${esc(c.ed)}" title="Ouvrir">${esc(c.n)}</button>`:`<span class="son">${esc(c.n)}</span>`}${c.d?`<div class="sod">${esc(c.d)}</div>`:''}${c.b?`<div class="sob">${c.b}</div>`:''}</div>`;
function soProp(p,i){const k=SO_OP[p.op]||['t','cal','Proposition'],o=p.raw||{};let n=p.lbl,d=p.why||'';
  if(p.op==='ajouter_tache'){n=String(o.titre||'').trim();const mn=num(o.min)>0?num(o.min):1;d=[o.piece,fmtH(mn,Math.max(mn,num(o.max))),o.qui].filter(Boolean).map(esc).join(' · ')+(p.fs&&p.fs.length?` · <span class="c">${p.fs.map(f=>'🛒 '+esc(f.titre)+(f.pe?' ≈ '+eur(f.pe):'')).join(', ')}</span>`:'')+(p.why?`<br>${esc(p.why)}`:'')}
  else d=esc(d);
  return`<label class="socd${p.on?'':' off'}" style="--i:${i}"><input type="checkbox" data-sop="${i}" ${p.on?'checked':''}><span><span class="sok ${k[0]}">${ic(k[1])}<span>${esc(k[2])}</span></span><span class="son">${esc(n)}</span>${d?`<span class="sod">${d}</span>`:''}</span></label>`}
function renderSoon(pl){
  const st=$('soStage'),cd=$('soCards'),iu=aiLog.map(m=>m.r).lastIndexOf('u'),q=iu>=0&&(soRep||aiBusy||aiProps.length)?aiLog[iu]:null,
    rep=q?aiLog.slice(iu+1).filter(m=>m.r!=='u'):[],err=rep.some(m=>m.r.includes('e')),fete=Date.now()-soHi<8000;
  const face=aiBusy?'reflechit':err?'inquiet':fete?'bravo':'content';
  const pose=aiBusy?'reflechit':err?'inquiet':fete?'bravo':aiProps.length?'tend':'salut';
  let bub,bb='';
  if(aiBusy)bub=aiPenseH();
  else if(q&&rep.length){const l=rep[rep.length-1],vu=/^C’est appliqué/.test(l.t)?[l]:rep;bub=vu.map(m=>esc(m.t).replace(/\n/g,'<br>')).join('<br>');const a=vu.find(m=>m.q);
    bb=`${aiProps.length?'':'<button type="button" data-sook>C’est noté</button>'}${a?`<button type="button" class="aisig" data-sosig="${aiLog.indexOf(a)}" ${a.sig?'disabled':''}>${a.sig?'Signalée, merci':'Signaler cette réponse'}</button>`:''}`}
  else bub=null;
  const j=soJour(pl);if(bub===null)bub=soBonjour(j);
  st.innerHTML=`${q?`<div class="soq">${q.img?`<img src="${esc(q.img)}" alt="Ta photo">`:''}${esc(q.t===AI_BILAN?'Le bilan de ma semaine':q.t)}</div>`:''}<div class="sobub${err?' e':''}" aria-live="polite"><div>${bub}</div>${bb?`<div class="sobb">${bb}</div>`:''}</div><div class="somasc${aiBusy?' busy':''}">${mascotAssis(face,pose,fete?2:1)}</div>`;
  let html,key;
  if(aiProps.length){const n=aiProps.filter(p=>p.on).length,nt=aiProps.filter(p=>p.op==='ajouter_tache').length;
    const N=aiProps.length,mot=nt===N?'tâche':'changement';html=`<p class="sohd">Je te propose <b>${N} ${mot}${N>1?'s':''}</b>${nt>1?', dans l’ordre':''}. Décoche ce que tu ne veux pas.</p>`+aiProps.map(soProp).join('')
      +`<div class="sokeep"><button type="button" class="pri" id="soKeep" ${n?'':'disabled'}>${soKeepTxt()}</button><small>Rien n’est changé tant que tu ne cliques pas. Tout reste annulable.</small><button type="button" class="lk" id="soDrop">Tout écarter</button></div>`;
    key='p'+aiLog.length}
  else{const ga=q?rep.find(m=>m.go&&m.go.length):null,gi=ga?aiLog.indexOf(ga):-1;
    html=(ga?ga.go.map((g,k)=>`<div class="socd sogo" style="--i:${k}"><div class="sok">${ic(g.k==='ecran'?'aide':g.k==='budget'?'eur':g.k==='achat'?'achat':g.k==='piece'?'piece':'cal')}<span>${g.k==='ecran'?'Dans HomeSoon':g.k==='budget'?'Budget':g.k==='achat'?'Achat':g.k==='piece'?'Pièce':'Tâche'}</span></div><div class="sogr"><span class="son">${esc(g.lbl)}</span><button type="button" class="pri" data-aigo="${gi}:${k}">Ouvrir</button></div></div>`).join(''):'')+j.out.map(soCard).join('');key='j'+gi+j.out.map(c=>c.ed||c.h||'suite').join()}
  cd.innerHTML=html;cd.classList.toggle('anim',key!==soKey);soKey=key;
  $('soBot').hidden=!canWrite||aiProps.length>0;$('soFrm').querySelector('.pri').disabled=aiBusy;
  $('soSug').innerHTML=aiBusy||aiProps.length?'':(tasks.length?SO_SUG:SO_VIDE.map(x=>[x,'',x,RIC.some(([r])=>r.test(norm(x)))?'':'piece'])).map(([t,m,c,i])=>`<button type="button" data-sosug="${esc(m||t)}" title="${esc(t)}">${i?ic(i):icP(t)}<span>${esc(c)}</span></button>`).join('')}
function soKeepTxt(){const ps=aiProps.filter(p=>p.on),n=ps.length,t=ps.filter(p=>p.op==='ajouter_tache').length;
  return!n?'Rien de coché':t===n?`Garder ${n>1?'ces '+n+' tâches':'cette tâche'}`:`Garder ${n>1?'ces '+n+' changements':'ce changement'}`}
function soAsk(m){if(!canWrite||aiBusy)return;soRep=true;$('soIn').value='';soFit();return aiSend(m)}
function soFit(){const t=$('soIn');t.style.height='';t.style.height=Math.min(140,t.scrollHeight)+'px'}
$('soFrm').addEventListener('submit',e=>{e.preventDefault();soAsk($('soIn').value)});
$('soIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();soAsk($('soIn').value)}});
$('soIn').addEventListener('input',soFit);
$('soPh').addEventListener('change',e=>{aiPhoto(e.target.files[0]);e.target.value=''});
$('vSoon').addEventListener('change',e=>{const c=e.target.closest('[data-sop]');if(!c)return;const p=aiProps[c.dataset.sop];if(!p)return;p.on=c.checked;
  c.closest('.socd').classList.toggle('off',!c.checked);const k=$('soKeep');k.textContent=soKeepTxt();k.disabled=!aiProps.some(p=>p.on)});
$('vSoon').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.sosug!==undefined)soAsk(b.dataset.sosug);
  else if(b.dataset.sogo)location.hash=b.dataset.sogo;
  else if(b.dataset.sook!==undefined){soRep=false;render()}
  else if(b.dataset.sosig!==undefined)aiSignaler(aiLog[b.dataset.sosig]);
  else if(b.dataset.soimgx!==undefined&&aiImg){URL.revokeObjectURL(aiImg.url);aiImg=null;aiImgDraw()}
  else if(b.id==='soDrop'){aiProps=[];soRep=false;render()}
  else if(b.id==='soKeep'){if(!aiProps.some(p=>p.on))return;b.disabled=true;
    const on=[...document.querySelectorAll('#soCards label.socd:not(.off)')];on.forEach((c,i)=>{c.style.animationDelay=i*60+'ms';c.classList.add('fly')});
    const go=async()=>{soHi=Date.now();await aiApply();soRep=true;render();setTimeout(()=>{if(view()==='soonai')render()},8100)};
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)go();else setTimeout(go,380+on.length*60)}});

/* ---------- SoonAi t'emmène au bon endroit ----------
   Après une réponse, HomeSoon repère dans la question et la réponse la pièce, la tâche, l'achat ou le budget dont parle SoonAi,
   ouvre tout seul l'écran qui le montre (l'élément est entouré), et SoonAi continue en petit : « ← Revenir » ramène où l'on était
   (le bouton retour du téléphone aussi). Rien n'est écrit, rien n'est demandé au serveur. */
let aiBack=null,aiNav=false;
const aiOu=()=>{const v=view();return v==='soonai'?'sur l’accueil':v==='taches'?(pieceOpen?'dans '+pieceOpen:'dans Pièces'):v==='bord'?'dans Ma semaine':v==='achats'?'dans Budget':v==='reglages'?'dans Réglages':''};
const AI_BUD=/(^|[^a-z])(budget|couts?|couter|coute|coutera|combien|prix|depenses?|euros?)([^a-z]|$)|€/;
function aiHas(s,x){const n=norm(x);if(n.length<2)return false;if(n.length>=4)return s.includes(n);return new RegExp('(^|[^a-z0-9])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z0-9]|$)').test(s)}
function aiGo(q,t){const Q=norm(q),T=norm(t),out=[],add=g=>{if(!out.some(o=>o.k===g.k&&o.id===g.id))out.push(g)};
  const ec=repGo(Q);if(ec){const l=[ec];l.auto=true;return l} /* « où est… ? » : l'endroit lui-même (reperes.js) */
  const it=x=>x.cat==='Achat'?{k:'achat',id:x.id,lbl:x.titre}:{k:'tache',id:x.id,lbl:x.titre};
  const items=tasks.filter(x=>x.titre&&norm(x.titre).length>=6).sort((a,b)=>b.titre.length-a.titre.length);
  const qR=rooms().filter(r=>r.n&&aiHas(Q,r.n)),tR=rooms().filter(r=>r.n&&aiHas(T,r.n)),qI=items.filter(x=>aiHas(Q,x.titre)),tI=items.filter(x=>aiHas(T,x.titre));
  if(AI_BUD.test(Q))add({k:'budget',lbl:'Budget'});
  for(const x of qI)add(it(x));
  for(const r of qR)add({k:'piece',id:r.n,lbl:r.n});
  for(const x of tI)if(!qR.length||qR.some(r=>r.n===x.piece))add(it(x));
  for(const r of tR)add({k:'piece',id:r.n,lbl:r.n});
  if(AI_BUD.test(T))add({k:'budget',lbl:'Budget'});
  const r=out.slice(0,3);r.auto=!!r.length&&(AI_BUD.test(Q)||qI.length>0||qR.length>0||tI.length+tR.length===1);return r}
function aiGoOpen(g,a){if(!g)return;if(g.k==='ecran')return repOpen(g,a);const t=g.id&&g.k!=='piece'?tasks.find(x=>x.id===g.id):null;if((g.k==='tache'||g.k==='achat')&&!t)return;
  const gs=a&&a.go||[],hl=g.k==='piece'?(gs.find(o=>(o.k==='tache'||o.k==='achat')&&(tasks.find(x=>x.id===o.id)||{}).piece===g.id)||{}).id:g.k==='budget'?(gs.find(o=>o.k==='achat')||{}).id:g.id;
  const h=g.k==='budget'||g.k==='achat'?'#achats':'#taches',pc=g.k==='piece'?g.id:g.k==='tache'?t.piece:pieceOpen;
  if(!aiBack||aiBack.done)aiBack={hash:location.hash||'#soonai',piece:pieceOpen,moved:location.hash!==h};
  if(!$('aiDlg').hidden){$('aiDlg').hidden=true;document.body.classList.remove('aiopen')}
  if(a)a.ouvert=g.lbl;pieceOpen=pc;
  if(location.hash===h){render();scrollTo(0,0)}else{aiNav=true;location.hash=h}
  setTimeout(()=>{const box=h==='#achats'?$('vAchats'):$('list');let el=null;
    if(hl)for(const b of box.querySelectorAll('[data-ed]'))if(b.dataset.ed===hl){el=b.closest('.lr,.it,.pa,.task')||b;break}
    for(const o of document.querySelectorAll('.aihl'))o.classList.remove('aihl');
    if(el){el.classList.add('aihl');el.scrollIntoView({block:'center',behavior:'smooth'})}
    aiPeek(a,g,!!el)},280)}
function aiPeek(a,g,vu){const p=$('aiPeek');if(!a){p.hidden=true;return}
  $('aiPkT').innerHTML=(g?`<span class="aipo">${g.k==='budget'?'Voici le budget.':`Voici « ${esc(g.lbl)} ».`}${vu&&g.k==='piece'?' J’ai entouré ce dont je parle.':vu&&g.k==='ecran'?' J’ai entouré l’endroit.':''}</span> `:'')+esc(a.t).replace(/\n/g,'<br>');
  $('aiPkBack').hidden=!aiBack;p.hidden=false;document.body.classList.add('aipeek');$('aiPkT').scrollTop=0}
function aiPeekHide(){$('aiPeek').hidden=true;document.body.classList.remove('aipeek')}
function aiRetour(){const b=aiBack;aiPeekHide();for(const o of document.querySelectorAll('.aihl'))o.classList.remove('aihl');if(!b)return;b.done=true;
  if(b.moved&&location.hash!==b.hash)history.back();else{pieceOpen=b.piece;if(location.hash!==b.hash)location.hash=b.hash;else render()}}
addEventListener('hashchange',()=>{if(aiNav){aiNav=false;return}
  if(aiBack&&!aiBack.done&&location.hash===aiBack.hash){aiBack.done=true;pieceOpen=aiBack.piece;render()}
  aiPeekHide()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-aigo]');if(!b)return;const[i,j]=b.dataset.aigo.split(':').map(Number),a=aiLog[i];if(a&&a.go)aiGoOpen(a.go[j],a)});
$('aiPkX').addEventListener('click',aiPeekHide);
$('aiPkBack').addEventListener('click',aiRetour);
$('aiPkMore').addEventListener('click',()=>{aiPeekHide();openAI()});
function aiSep(m,i){if(m.r!=='u'||!m.ou)return'';for(let k=i-1;k>=0;k--)if(aiLog[k].r==='u')return aiLog[k].ou===m.ou?'':`<span class="aisep">${esc(m.ou)}</span>`;return`<span class="aisep">${esc(m.ou)}</span>`}
const aiGoH=(m,i)=>m.go&&m.go.length?`<span class="aigo">${m.go.map((g,j)=>`<button type="button" data-aigo="${i}:${j}">↗ ${esc(g.lbl)}${m.ouvert===g.lbl?' (ouvert)':''}</button>`).join('')}</span>`:'';

/* Signaler une réponse de SoonAi (choquante, fausse, dangereuse) : gardée dans docs/signalements pour être relue. */
async function aiSignaler(m){if(!m||m.sig)return;
  const ok=await save('signalements',newId('s'),{le:new Date().toISOString(),question:String(m.q).slice(0,2000),reponse:String(m.t).slice(0,3000),photo:!!m.ph});
  if(ok){m.sig=true;aiDraw();toast('Merci : la réponse est signalée, elle sera relue.')}}
/* ---------- Parler à SoonAi (VOIX_ON : version d'essai) ----------
   Bouton micro à côté des deux champs (SoonAi en grand et fenêtre SoonAi). La dictée du navigateur (Web Speech API, fr-BE)
   écrit ce qui est dit dans le champ, puis l'envoie comme si on avait appuyé sur Envoyer. Une question posée à voix haute
   reçoit sa réponse lue à voix haute (speechSynthesis) ; toucher le micro pendant la lecture l'arrête. Rien n'est enregistré :
   le son part au service de dictée du navigateur (Google sur Android/Chrome), seul le texte arrive à SoonAi. */
const VX_SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const VX_LANG='fr-BE';
/* Icônes au trait, comme celles de l'app (ic()) : micro, et carré pour arrêter la lecture */
const VX_SVG=d=>`<svg viewBox="0 0 16 16" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const VX_MIC=VX_SVG('<rect x="5.75" y="1.75" width="4.5" height="8" rx="2.25"/><path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.25"/>');
const VX_STOP=VX_SVG('<rect x="4.5" y="4.5" width="7" height="7" rx="1.5" fill="currentColor"/>');
let vxRec=null,vxBtn=null,vxLit=false;
const vxOk=()=>VOIX_ON&&!!VX_SR;
function vxEtat(){for(const b of document.querySelectorAll('[data-mic]')){const ec=b===vxBtn&&!!vxRec,li=vxLit;
  b.classList.toggle('on',ec);b.classList.toggle('lit',li&&!ec);b.innerHTML=li&&!ec?VX_STOP:VX_MIC;
  const l=ec?'J’écoute… (toucher pour arrêter)':li?'Arrêter la lecture':'Parler à SoonAi';b.setAttribute('aria-label',l);b.title=l;b.setAttribute('aria-pressed',ec)}}
/* Ce que SoonAi écrit n'est pas ce qu'il doit dire : « 8h » se dit « 8 heures », « LED » se dit « lède ». vxDit réécrit la réponse
   pour l'oreille, juste avant la lecture (les trois voix) ; le texte à l'écran ne change pas.
   Un mot mal dit : l'ajouter à VX_MOTS, écrit comme il s'entend. Un sigle en majuscules avec une voyelle, dit lettre par lettre : VX_SIG
   (sans voyelle, il l'est déjà d'office). Jamais de (?<…) ici : les anciens iPhone refuseraient tout le fichier. */
const VX_MOTS={LED:'lède',LEDs:'lèdes',WC:'vécé',SoonAi:'Soune A I',HomeSoon:'Haume Soune',IKEA:'Ikéa',Ikea:'Ikéa',
  env:'environ',max:'maximum',min:'minimum',ex:'exemple',cf:'voir',qté:'quantité',réf:'référence',tél:'téléphone',rdv:'rendez-vous',RDV:'rendez-vous',Mme:'madame'};
const VX_SIG=new Set('OSB PER RGIE PEB EPDM PIR PUR PU EPS PSE IPE IPN HEA HEB IP IK UE IA USB BA CO CE AEP PEHD PE'.split(' '));
const VX_U={mm:'millimètre',cm:'centimètre',dm:'décimètre',m:'mètre',km:'kilomètre',ml:'millilitre',cl:'centilitre',l:'litre',L:'litre',g:'gramme',kg:'kilo',
  W:'watt',kW:'kilowatt',kWh:'kilowattheure',kWc:'kilowatt-crête',V:'volt',A:'ampère',dB:'décibel',h:'heure',H:'heure',min:'minute',j:'jour','€':'euro',euros:'euro'};
const VX_UR=Object.keys(VX_U).sort((a,b)=>b.length-a.length).join('|'),VX_FIN='(?![\\p{L}\\d’\'])',VX_AV='(^|[^\\p{L}\\d])';
const VX_MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
/* « 1 » et « 21 » s'accordent avec un mot féminin : une heure, vingt et une minutes */
const vxFem=n=>({1:'une',21:'vingt et une',31:'trente et une',41:'quarante et une',51:'cinquante et une'})[+n]||String(+n);
const vxH=(h,m)=>`${vxFem(h)} heure${+h>1?'s':''}${+m?' '+vxFem(m):''}`;
const vxJour=(j,m,a,tout)=>+j>=1&&+j<=31&&+m>=1&&+m<=12?`${+j===1?'1er':+j} ${VX_MOIS[m-1]}${a?' '+a:''}`:tout;
function vxNb(n,u,e){const x=parseFloat(n.replace(',','.')),nom=VX_U[u],s=x>=2?'s':'',c=e?(e==='2'||e==='²'?' carré':' cube')+s:'';
  if(nom==='heure'||nom==='jour'){if(x===.5)return nom==='heure'?'une demi-heure':'une demi-journée';
    if(x>1&&x%1===.5)return `${nom==='heure'?vxFem(Math.floor(x)):Math.floor(x)} ${nom}${x>=2?'s':''} et demi${nom==='heure'?'e':''}`}
  if((nom==='heure'||nom==='minute')&&x%1===0)n=vxFem(x);
  const p=nom==='euro'&&n.match(/^(\d+),(\d\d)$/);if(p)return `${p[1]} euro${s}${+p[2]?' '+(+p[2]):''}`;
  return `${n} ${nom==='kilowatt-crête'?`kilowatt${s}-crête`:nom+s}${c}`}
function vxDit(t){const R=(m,o='gu')=>new RegExp(m,o);
  t=t.replace(/[\u00a0\u202f\u2009]/g,' ')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g,'$1')
    .replace(/https?:\/\/(?:www\.)?([^\s/)]+)[^\s)]*/g,(_,d)=>d.replace(/[.,;:]+$/,'').replace(/\./g,' point '))
    /* nombres : 1 200 et 1.200 d'un bloc, 2.5 comme 2,5 (le point couperait la phrase) */
    .replace(/(^|[^\d.,/])(\d{1,3}(?:[ .]\d{3})+)(?![\d.]\d|\d)/g,(_,a,n)=>a+n.replace(/[ .]/g,''))
    /* dates : 2027-03-14, 14/03/2027, 14/03 */
    .replace(/(^|[^\d-])(\d{4})-(\d\d)-(\d\d)(?![\d-])/g,(x,a,y,m,j)=>a+vxJour(j,m,y,x.slice(a.length)))
    .replace(/(^|[^\d/])(\d{1,2})\/(\d{1,2})\/(\d{4})(?![\d/])/g,(x,a,j,m,y)=>a+vxJour(j,m,y,x.slice(a.length)))
    .replace(/(^|[^\d/])(\d{1,2})\/(\d\d)(?![\d/])/g,(x,a,j,m)=>a+vxJour(j,m,'',x.slice(a.length)))
    .replace(/(^|[^\d/])1\/2 (heure|journée|h(?![\p{L}\d]))/gu,(_,a,u)=>a+'une demi-'+(u==='h'?'heure':u)).replace(/(^|[^\d/])3\/4 ?(?:d[’']heure|heure|h)(?![\p{L}\d])/gu,'$1trois quarts d’heure').replace(/(\d ?h) ?\/ ?24/g,'$1 sur 24').replace(/(\d ?j) ?\/ ?7/g,'$1 sur 7')
    .replace(/(^|[^\d/])([13])\/([24])(?![\d/])/g,(x,a,n,d)=>a+({'1/2':'un demi','1/4':'un quart','3/4':'trois quarts'}[n+'/'+d]||x.slice(a.length)))
    .replace(/(\d)\.(\d)/g,'$1,$2')
    /* environ, intervalles, dimensions */
    .replace(/[~≈]\s*(?=\d)/g,'environ ').replace(/±\s*/g,'plus ou moins ').replace(/≤\s*/g,'maximum ').replace(/≥\s*/g,'minimum ')
    .replace(R('(^|[^\\d-])(\\d{1,4}(?:,\\d+)?(?: ?(?:'+VX_UR+'|%))?(?:\\d\\d)?) ?[-–—] ?(?=\\d{1,4}(?:,\\d+)?(?![\\d-]))'),'$1$2 à ')
    .replace(R('(\\d) ?[x×] ?(?=\\d+(?:,\\d+)? ?(?:kg|g|L|l|€|h|min|mm²|mm2)'+VX_FIN+')'),'$1 fois ').replace(/(\d) ?[x×] ?(?=\d)/g,'$1 sur ').replace(/(\d) ?[x×](?![\p{L}\d])/gu,'$1 fois')
    /* heures : 8h, 8 h 30, 08:30 */
    .replace(R(VX_AV+'(\\d{1,2}) ?[hH] ?(\\d\\d)'+VX_FIN),(_,a,h,m)=>a+vxH(h,m))
    .replace(R(VX_AV+'([01]?\\d|2[0-3]):([0-5]\\d)'+VX_FIN),(_,a,h,m)=>a+vxH(h,m))
    /* « 12 €/m² » : par, puis le nombre et son unité */
    .replace(R('(€|euros?|'+VX_UR+') ?/ ?(?=\\p{L})'),'$1 par ')
    .replace(R('(^|[^\\p{L}\\d,])(\\d+(?:,\\d+)?) ?('+VX_UR+')([²³23])?'+VX_FIN),(_,a,n,u,e)=>a+vxNb(n,u,e))
    .replace(R(VX_AV+'(mm|cm|m|km)([²³])'),(_,a,u,e)=>a+VX_U[u]+(e==='²'?' carré':' cube'))
    .replace(R('( par )(kg|kWh|h|j|L|m)'+VX_FIN),(_,a,u)=>a+VX_U[u])
    .replace(/€/g,' euros').replace(/°C?/g,' degrés').replace(/Ø\s*/g,'diamètre ').replace(/(^|[^\p{L}])n° ?/gu,'$1numéro ').replace(/(^|[^\p{L}])n degrés ?/gu,'$1numéro ')
    .replace(/(\d)(?:e|ème)(?![\p{L}\d])/gu,'$1ième').replace(/ ?(?:→|⇒|->|=>) ?/g,', ').replace(/ & /g,' et ').replace(/ \+ (?=\d)/g,' plus ').replace(/ \+ /g,' et ').replace(/ = /g,' égale ')
    .replace(/p\. ?ex\./gi,'par exemple').replace(/(^|[^\p{L}])ex\. ?:?/giu,'$1exemple : ')
    .replace(/(^|[^\p{L}])(env|max|min|cf|qté|réf|tél)\.(?= ?[\p{Ll}\d:,)])/gu,'$1$2');
  /* mots et sigles : le dictionnaire, puis les sigles lettre par lettre ; collés à un nombre aussi (BA13, IP44, CO2) */
  return t.replace(R(VX_AV+'(\\p{L}+)(?=(\\d*)(?!\\p{L}))'),(x,a,m,d)=>{
    if(!d&&Object.prototype.hasOwnProperty.call(VX_MOTS,m))return a+VX_MOTS[m];
    if(/^[A-Z]{2,5}$/.test(m)&&(VX_SIG.has(m)||!/[AEIOUY]/.test(m)))return a+m.split('').join(' ')+(d?' ':'');
    return x})}
function vxTxt(t){return vxDit(String(t||'').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu,'').replace(/^\s*(?:[-•–]|\d+[.)])\s+/gm,'').replace(/~~/g,'').replace(/[*_#>`]/g,(c,i,s)=>c==='>'&&/[-=]/.test(s[i-1]||'')?c:''))
  .replace(/~/g,'').replace(/\s*\n+\s*/g,'\n').replace(/([.!?…:;,])\n/g,(_,c)=>c===':'||c===';'||c===','?', ':c+' ').replace(/\n/g,'. ').replace(/ +([,.])/g,'$1').replace(/\s{2,}/g,' ').replace(/^[\s,.]+/,'').trim()}
/* Lecture par la voix du téléphone (speechSynthesis) : la prod, et la version d'essai tant que Siwis ou Pierre n'est pas téléchargée. */
function vxLireTel(t){if(!('speechSynthesis' in window))return;try{speechSynthesis.cancel()}catch(e){}
  const vs=speechSynthesis.getVoices(),v=vs.find(x=>x.lang==='fr-BE')||vs.find(x=>/^fr[-_]FR/i.test(x.lang))||vs.find(x=>/^fr/i.test(x.lang));
  /* phrase par phrase : Chrome coupe parfois les longues lectures */
  const P=t.match(/[^.!?…]+[.!?…]*/g)||[t];vxLit=true;vxEtat();
  P.forEach((x,i)=>{x=x.trim();if(!x)return;const u=new SpeechSynthesisUtterance(x);u.lang=v?v.lang:VX_LANG;if(v)u.voice=v;u.rate=1.05;
    if(i===P.length-1){u.onend=u.onerror=()=>{vxLit=false;vxEtat()}}speechSynthesis.speak(u)})}
/* Voix de SoonAi (VOIX_CHOIX, version d'essai) : Siwis (par défaut) ou Pierre, calculées sur le téléphone par assets/voix-worker.js.
   Le texte ne quitte pas le téléphone ; la voix se télécharge une fois. Choix gardé sur l'appareil (hs_voix). */
const VX_VOIX=[['siwis','Siwis','voix de femme, claire et posée','60 Mo'],['pierre','Pierre','voix d’homme, plus grave','75 Mo']];
const vxQui=()=>{const k=LS.get('hs_voix');return VX_VOIX.some(v=>v[0]===k)?k:'siwis'};
let vxW=null,vxAc=null,vxSrc=null,vxN=0,vxId=0;const vxAtt={},vxPret={},vxDl={},vxApres={};
const VX_WURL=(()=>{try{return new URL('../voix-worker.js',document.querySelector('script[src*="js/soonai.js"]').src).href}catch(e){return 'assets/voix-worker.js'}})();
function vxWk(){if(vxW||!window.Worker)return vxW;try{vxW=new Worker(VX_WURL)}catch(e){return null}
  vxW.onmessage=e=>{const m=e.data;
    if(m.op==='a'){if(m.a)vxPret[m.voix]=true;drawVoix()}
    if(m.op==='prog'){vxDl[m.voix]=m.p;drawVoix()}
    if(m.op==='pret'){vxPret[m.voix]=true;delete vxDl[m.voix];drawVoix();const f=vxApres[m.voix];delete vxApres[m.voix];if(f)f()}
    if(m.op==='err'){if(m.id&&vxAtt[m.id]){vxAtt[m.id][1](new Error(m.msg));delete vxAtt[m.id]}
      else if(m.voix){delete vxDl[m.voix];delete vxApres[m.voix];drawVoix();toast('La voix n’a pas pu se télécharger. Vérifie ta connexion, puis réessaie.')}}
    if(m.op==='son'&&vxAtt[m.id]){vxAtt[m.id][0](m);delete vxAtt[m.id]}};return vxW}
function vxAudio(){try{vxAc=vxAc||new (window.AudioContext||window.webkitAudioContext)();if(vxAc.state==='suspended')vxAc.resume()}catch(e){}return vxAc} /* à appeler sur un toucher */
function vxPrep(v,apres){const w=vxWk();if(!w)return;if(apres)vxApres[v]=apres;if(vxDl[v]!==undefined)return;vxDl[v]=0;drawVoix();w.postMessage({op:'prep',voix:v})}
function vxSon(v,x){return new Promise((ok,ko)=>{const id=++vxId;vxAtt[id]=[ok,ko];vxW.postMessage({op:'dire',id,voix:v,texte:x})})}
function vxJoue(r,n){return new Promise(ok=>{const ac=vxAudio();if(!ac||n!==vxN)return ok();
  const b=ac.createBuffer(1,r.pcm.length,r.sr);b.copyToChannel(r.pcm,0);const s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.onended=()=>{if(vxSrc===s)vxSrc=null;ok()};vxSrc=s;s.start()})}
function vxCoupe(){vxN++;if(vxSrc){try{vxSrc.stop()}catch(e){}vxSrc=null}try{speechSynthesis.cancel()}catch(e){}}
function vxStop(){vxCoupe();vxLit=false;vxEtat()}
function vxLire(t,v){t=vxTxt(t);if(!t)return;vxCoupe();
  if(!VOIX_CHOIX||!vxWk()){vxLireTel(t);return}
  v=v||vxQui();if(!vxPret[v]){vxPrep(v);vxLireTel(t);return} /* la première fois : voix du téléphone pendant le téléchargement */
  const n=vxN,P=(t.match(/[^.!?…]+[.!?…]*/g)||[t]).map(x=>x.trim()).filter(Boolean),S=P.map(x=>vxSon(v,x));S.forEach(p=>p.catch(()=>{}));
  vxLit=true;vxEtat();
  (async()=>{for(const p of S){let r;try{r=await p}catch(e){if(n===vxN)vxLireTel(P.slice(S.indexOf(p)).join(' '));return}if(n!==vxN)return;await vxJoue(r,n)}if(n===vxN){vxLit=false;vxEtat()}})()}
async function vxEnvoyer(qui,t){const ok=qui==='so'?soAsk(t):aiSend(t);await ok;
  const iu=aiLog.map(m=>m.r).lastIndexOf('u');if(iu<0||aiLog[iu].t!==t)return;
  const rep=aiLog.slice(iu+1).filter(m=>m.r!=='u').map(m=>m.t).join(' ');let s=rep;
  if(aiProps.length){const n=aiProps.length;s+=` Je te propose ${n} changement${n>1?'s':''}. Regarde l’écran : rien n’est changé tant que tu ne valides pas.`}
  vxLire(s)}
function vxEcoute(b){if(VOIX_CHOIX)vxAudio();if(vxLit){vxStop();return}if(vxRec){vxRec.stop();return}
  const qui=b.dataset.mic,ta=$(qui==='so'?'soIn':'aiIn');if(aiBusy||!canWrite)return;
  const r=new VX_SR();r.lang=VX_LANG;r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  const avant=ta.value.trim(),ph=ta.placeholder;let fin='',err='';
  r.onresult=e=>{let f='',p='';for(const x of e.results)(x.isFinal?(f+=x[0].transcript):(p+=x[0].transcript));fin=f;
    ta.value=((avant?avant+' ':'')+f+p).replace(/\s{2,}/g,' ');if(qui==='so')soFit()};
  r.onerror=e=>{err=e.error};
  r.onend=()=>{vxRec=null;vxBtn=null;ta.placeholder=ph;vxEtat();
    if(err==='not-allowed'||err==='service-not-allowed'){toast('HomeSoon n’a pas accès au micro. Autorise-le dans les réglages du navigateur, puis réessaie.');return}
    if(err==='network'){toast('La dictée a besoin d’Internet. Vérifie ta connexion.');return}
    if(err&&err!=='no-speech'&&err!=='aborted'){toast('La dictée n’a pas marché. Réessaie, ou écris ta question.');return}
    const t=((avant?avant+' ':'')+fin).trim();if(!fin.trim()){ta.value=avant;if(err==='no-speech'||!err)toast('Je n’ai rien entendu. Touche le micro et parle.');return}
    ta.value=t;vxEnvoyer(qui,t)};
  try{r.start()}catch(e){toast('La dictée n’a pas pu démarrer. Réessaie.');return}
  vxRec=r;vxBtn=b;ta.placeholder='Je t’écoute…';vxEtat()}
if(vxOk()){for(const[f,q]of[['soFrm','so'],['aiFrm','ai']]){const fm=$(f),s=fm&&fm.querySelector('.pri');if(!s)continue;
    const b=document.createElement('button');b.type='button';b.className='aimic';b.dataset.mic=q;fm.insertBefore(b,s);b.addEventListener('click',()=>vxEcoute(b))}
  vxEtat();if('speechSynthesis' in window)try{speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>{}}catch(e){}
  for(const id of['soIn','aiIn'])$(id).addEventListener('input',()=>{if(vxLit&&!vxRec)vxStop()});
  $('aiClose').addEventListener('click',()=>{if(vxRec)vxRec.abort();vxStop()})}
/* Réglages › Voix de SoonAi (VOIX_CHOIX) : Siwis ou Pierre, « Écouter », téléchargement la première fois. */
const VX_ESSAI='Salut ! J’ajoute trois sacs de colle à ta liste. Pense à les commander avant jeudi.';
function drawVoix(){const el=$('vxReg');if(!el)return;const q=vxQui();
  el.querySelector('.vxl').innerHTML=VX_VOIX.map(([k,n,d,mo])=>{const dl=vxDl[k],st=vxPret[k]?'prête':dl!==undefined?`téléchargement ${Math.round(dl*100)} %`:`${mo} à télécharger`;
    return `<div class="vxr"><label><input type="radio" name="vxv" value="${k}" ${k===q?'checked':''}><span><b>${n}</b><small>${d} · ${st}</small></span></label><button type="button" data-vxe="${k}" ${dl!==undefined?'disabled':''}>Écouter</button></div>`}).join('')}
if(VOIX_CHOIX){const ai=document.querySelector('.regf.aireg');
  if(ai){const d=document.createElement('div');d.className='regf vxreg';d.id='vxReg';
    d.innerHTML='<h2>Voix de SoonAi</h2><p class="hint">Quand tu parles à SoonAi au micro, il te répond avec cette voix. Elle est calculée sur ton téléphone : ce qu’il dit ne part nulle part. La première fois, elle se télécharge, de préférence en Wi-Fi. Le choix vaut pour cet appareil.</p><div class="vxl"></div>';
    ai.after(d);
    d.addEventListener('click',e=>{const b=e.target.closest('[data-vxe]');if(!b)return;const k=b.dataset.vxe;vxAudio();
      if(vxPret[k])vxLire(VX_ESSAI,k);else vxPrep(k,()=>vxLire(VX_ESSAI,k))});
    d.addEventListener('change',e=>{const r=e.target.closest('input[name="vxv"]');if(!r)return;LS.set('hs_voix',r.value);
      toast(`SoonAi parlera avec la voix de ${r.value==='pierre'?'Pierre':'Siwis'} sur cet appareil.`);if(!vxPret[r.value])vxPrep(r.value)});
    drawVoix();const w=vxWk();if(w)for(const[k]of VX_VOIX)w.postMessage({op:'a',voix:k})}}
