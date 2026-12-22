/* ---------- Ma maison › Entretiens (version d'essai seulement tant que ENT_ON est faux en prod) ----------
   Stocké dans reglages/maison : ent = [{id, q, p, k, src, n, u, sai, art, h, dep, rep, f:[{d,qui,pp,note}]}], entNon = [clés refusées].
   q quoi · p pièce ('' = toute la maison) · k clé du catalogue · src tâche ou achat d'origine · n et u ('m' mois, 'a' ans) la fréquence ·
   sai mois préféré (1 à 12, 0 = aucun) · art un artisan · h durée en heures · dep suivi depuis · rep reporté au · f les fois faites à la main.
   Tout le reste est calculé : prochaine date, état, fois faites par une tâche cochée (t.ent = id de l'entretien). */
const ENT_CAT=[
  {k:'chaudiere',re:/chaudiere/,q:'Entretien de la chaudière',n:1,u:'a',sai:9,art:true,h:2},
  {k:'gouttieres',re:/gouttiere|cheneau/,q:'Nettoyer les gouttières',n:1,u:'a',sai:11,h:2,tout:true},
  {k:'fumee',re:/detecteur|fumee/,q:'Tester les détecteurs de fumée',n:1,u:'a',sai:0,h:.25,tout:true},
  {k:'hotte',re:/hotte/,q:'Nettoyer le filtre de la hotte',n:3,u:'m',sai:0,h:.5},
  {k:'vmc',re:/\bvmc\b|ventilation|extracteur/,q:'Nettoyer les bouches de ventilation',n:1,u:'a',sai:0,h:1},
  {k:'radiateurs',re:/radiateur/,q:'Purger les radiateurs',n:1,u:'a',sai:10,h:.5},
  {k:'adoucisseur',re:/adoucisseur/,q:'Remettre du sel dans l’adoucisseur',n:3,u:'m',sai:0,h:.25},
  {k:'chauffeeau',re:/chauffe.?eau|boiler|ballon d.?eau/,q:'Contrôler le chauffe-eau',n:1,u:'a',sai:0,h:.5},
  {k:'silicone',re:/silicone|joints? (de |du |d.)?(la )?(baignoire|douche|evier|lavabo)/,q:'Refaire les joints silicone',n:5,u:'a',sai:0,h:3},
  {k:'boiseries',re:/(peindre|peinture|lasure|vernir).*(exterieur|facade|volet|chassis|chassis)|lasure/,q:'Repeindre les boiseries extérieures',n:7,u:'a',sai:5,h:16,tout:true},
  {k:'terrasse',re:/terrasse/,q:'Huiler la terrasse',n:2,u:'a',sai:5,h:8,tout:true},
  {k:'toiture',re:/toiture|\btoit\b|tuile|ardoise|corniche/,q:'Faire contrôler la toiture',n:3,u:'a',sai:4,art:true,h:2,tout:true},
  {k:'ramonage',re:/chemin[eé]e|poele|insert|conduit de fumee/,q:'Ramonage',n:1,u:'a',sai:9,art:true,h:1},
  {k:'pac',re:/pompe a chaleur|\bpac\b|climatis|\bclim\b/,q:'Entretien de la pompe à chaleur',n:1,u:'a',sai:4,art:true,h:2}];
const ENT_J=30; /* « bientôt » : 30 jours ou moins */
const entReg=()=>(maisonReg||{});
const entList=()=>Array.isArray(entReg().ent)?entReg().ent:[];
const pad2=n=>String(n).padStart(2,'0');
const addM=(s,n)=>{const d=D(s),dd=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(dd,last));return d.toISOString().slice(0,10)};
const entFreq=e=>e.u==='m'?(e.n===12?'tous les ans':`tous les ${e.n} mois`):e.n===1?'tous les ans':`tous les ${e.n} ans`;
const MOIS_L=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const moisLong=d=>MOIS_L[+d.slice(5,7)-1]+' '+d.slice(0,4);
const entMsg=(q,d)=>d<today()?`Suivi : ${q}, à faire dès que possible (prévu en ${moisLong(d)})`:`Suivi : ${q}, prochaine fois ${moisLong(d)}`;
function entMatch(t){const s=norm((t.titre||'')+' '+(t.ref||''));return ENT_CAT.find(c=>c.re.test(s))||null}
/* les fois où c'est fait : notées à la main, ou une tâche « Planifier » cochée */
function entFaits(e){const L=(e.f||[]).map(x=>({...x}));
  for(const t of all)if(t.ent===e.id&&t.fait&&t.faitLe)L.push({d:t.faitLe,qui:t.art?(t.artNom||'Un artisan'):t.qui||'',pp:num(t.pp),tache:t.id});
  return L.sort((a,b)=>b.d.localeCompare(a.d))}
function entBase(e){const F=entFaits(e);if(F.length)return F[0].d;const s=e.src&&all.find(t=>t.id===e.src);return s&&s.faitLe||e.dep||today()}
/* prochaine date : départ + fréquence, puis le mois préféré le plus proche (jamais avant la dernière fois), puis le report */
function entProchain(e,base){const b=base||entBase(e);let nx=addM(b,e.u==='m'?num(e.n)||1:12*(num(e.n)||1));
  if(e.sai){const y=+nx.slice(0,4),c=[y-1,y,y+1].map(a=>`${a}-${pad2(e.sai)}-01`).filter(d=>d>b);
    if(c.length)nx=c.reduce((m,d)=>Math.abs(D(d)-D(nx))<Math.abs(D(m)-D(nx))?d:m)}
  if(!base&&e.rep&&e.rep>b)nx=e.rep;return nx}
function entEtat(d){const td=today();return d<td?'retard':d<=addD(td,ENT_J)?'bientot':'ok'}
const entTache=e=>all.find(t=>t.ent===e.id&&!t.fait);
function entQuand(d){const td=today(),n=Math.round((D(d)-D(td))/864e5);
  if(n<0){const a=-n;return a<14?`en retard de ${a} jour${a>1?'s':''}`:a<60?`en retard de ${Math.round(a/7)} semaines`:`en retard de ${Math.round(a/30)} mois`}
  return n===0?'aujourd’hui':n<45?`dans ${n} jour${n>1?'s':''}`:moisLong(d)}
function entTries(){return entList().map(e=>({e,d:entProchain(e)})).sort((a,b)=>a.d.localeCompare(b.d))}
function entCompte(){const T=entTries();return{retard:T.filter(x=>entEtat(x.d)==='retard').length,bientot:T.filter(x=>entEtat(x.d)==='bientot').length,n:T.length}}
/* propositions : éléments du carnet reconnus par le catalogue, pas encore suivis ni refusés */
function entPropositions(){const R=maison(),L=entList(),non=new Set(entReg().entNon||[]),vu=new Set(),out=[];
  for(const r of R)for(const t of r.faits.concat(r.mats)){const c=entMatch(t);if(!c)continue;const p=c.tout?'':r.n,key=c.k+'|'+norm(p);
    if(vu.has(key)||non.has(key)||L.some(e=>e.src===t.id||(e.k===c.k&&norm(e.p)===norm(p))))continue;vu.add(key);out.push({c,t,p,key})}
  return out}
const entPieceTxt=p=>p?esc(p):'Toute la maison';
function entTabBtn(){const c=entCompte();return`<button type="button" data-mtab="ent" aria-pressed="${mTab==='ent'}">${ic('entretien')}Entretiens${c.n?` (${c.n})`:''}</button>`}
function entHtml(){const T=entTries(),P=entPropositions(),c=entCompte();let b='';
  b+=`<p class="entlead">${!T.length?'Aucun entretien suivi pour l’instant.':c.retard||c.bientot?[c.retard?`<b class="red">${c.retard} en retard</b>`:'',c.bientot?`<b class="amb">${c.bientot} dans le mois</b>`:''].filter(Boolean).join(', ')+'. Le reste est à jour.':'Tout est à jour.'}</p>`;

  b+=T.map(({e,d})=>{const s=entEtat(d),tk=entTache(e),r=tk&&plan(tk.projet).res.get(tk.id),F=entFaits(e);
    return`<div class="entc ${s}" data-entid="${esc(e.id)}"><div class="entt">${esc(e.q)}</div>
      <div class="entm"><span class="entpc">${ic('piece')}${entPieceTxt(e.p)}</span> ${entFreq(e)}${e.sai?', en '+MOIS_L[e.sai-1]:''}${e.art?' · un artisan':''}</div>
      <span class="entst ${s}">${s==='ok'?'à jour · '+moisLong(d):entQuand(d)}</span>${F.length?`<small class="entlast">Fait le ${fmtJ(F[0].d)}${F[0].qui?' par '+esc(F[0].qui):''}</small>`:''}
      ${tk?`<div class="entplan">${ic('cal')}${r&&r.start?`Prévu ${r.start===r.end?'le '+fmtJ(r.start):'du '+fmtJ(r.start)+' au '+fmtJ(r.end)}`:'Dans le chantier, pas encore placé'} <button type="button" class="ib" data-entvoir="${esc(tk.id)}">${ic('cal')}Voir</button></div>`:''}
      <div class="entb"><button type="button" class="pri" data-entfait="${esc(e.id)}">${ic('ok')}C’est fait</button>${tk?'':`<button type="button" data-entplan="${esc(e.id)}">${ic('cal')}Planifier</button>`}<button type="button" class="entmore" data-entedit="${esc(e.id)}" aria-label="Changer, reporter ou arrêter">⋯</button></div></div>`}).join('');
  if(P.length)b+=`<div class="entprop"><div class="entph">À suivre aussi ?</div>${P.slice(0,3).map(x=>`<div class="entpr"><div><b>${esc(x.c.q)}</b><small>${entPieceTxt(x.p)} · ${entFreq(x.c)}${x.c.art?' · un artisan':''}</small></div>
      <span class="entpb"><button type="button" class="lk" data-entnon="${esc(x.key)}">Non merci</button><button type="button" class="pri" data-entsuiv="${esc(x.t.id)}">Suivre</button></span></div>`).join('')}</div>`;
  b+=`<button type="button" class="ib entadd" data-entnew>${ic('plus')}Ajouter un élément à entretenir</button>`;
  b+=`<p class="hint">Les fréquences proposées sont des repères courants : change-les selon ta notice ou ton artisan.</p>`;
  return b}
/* dans la fiche d'une tâche faite (ou d'un achat reçu) reconnue : la proposition */
function entFiche(t){if(!ENT_ON||!(t.fait||t.sa==='recu'))return'';const c=entMatch(t);if(!c)return'';
  const p=c.tout?'':t.piece,key=c.k+'|'+norm(p),L=entList();
  const e=L.find(x=>x.src===t.id||(x.k===c.k&&norm(x.p)===norm(p)));
  if(e)return`<div class="lnkl">${ic('cal')}Entretien suivi : ${esc(e.q)}, ${entFreq(e)} · prochaine fois ${moisLong(entProchain(e))}</div>`;
  if((entReg().entNon||[]).includes(key))return'';
  return`<div class="lnkl entfi">${ic('cal')}À entretenir ${entFreq(c)} ? <b>${esc(c.q)}</b> <button type="button" class="ib" data-entsuiv="${esc(t.id)}">${ic('entretien')}Suivre</button></div>`}
/* enregistrer, avec « Annuler » */
async function entSave(d,msg){const prev=maisonReg;maisonReg=d;if(view()==='maison')renderMaison();
  if(await save('reglages','maison',d))toast(msg,async()=>{maisonReg=prev;if(view()==='maison')renderMaison();await save('reglages','maison',prev||{})});
  else{maisonReg=prev;if(view()==='maison')renderMaison()}}
const entWith=fn=>{const d={...entReg(),ent:entList().map(e=>({...e,f:[...(e.f||[])]}))};fn(d);return d};
function entSuivre(tid){const t=all.find(x=>x.id===tid);if(!t||!canWrite)return;const c=entMatch(t);if(!c)return;
  const e={id:newId('e'),q:c.q,p:c.tout?'':t.piece,k:c.k,src:t.id,n:c.n,u:c.u,sai:c.sai||0,art:!!c.art,h:c.h,dep:t.faitLe||today(),rep:'',f:[]};
  entSave(entWith(d=>d.ent.push(e)),entMsg(c.q,entProchain(e)))}
/* « C'est fait » */
let entCur=null;
function entFaitOpen(id){const e=entList().find(x=>x.id===id);if(!e||!canWrite)return;entCur=e;
  $('efRecap').textContent=e.q+' · '+(e.p||'Toute la maison');$('efD').value=today();$('efPp').value='';$('efNote').value='';
  const P=people().map(p=>p.nom),def=e.art?'__art':(P[0]||'');
  $('efQui').innerHTML=P.map(n=>`<button type="button" data-q="${esc(n)}" class="${n===def?'on':''}">${esc(n)}</button>`).join('')+`<button type="button" data-q="__art" class="${def==='__art'?'on':''}">Un artisan</button>`;
  entFaitPrev();$('entFaitDlg').showModal()}
function entFaitPrev(){if(!entCur)return;const d=$('efD').value||today();$('efPrev').textContent='Prochaine fois : '+moisLong(entProchain(entCur,d))}
$('efD').addEventListener('input',entFaitPrev);
$('efQui').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(!b)return;$('efQui').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
$('efCancel').addEventListener('click',()=>$('entFaitDlg').close());
$('entFaitFrm').addEventListener('submit',e=>{e.preventDefault();if(!entCur)return;const id=entCur.id,d=$('efD').value||today(),qb=$('efQui').querySelector('.on'),q=qb?qb.dataset.q:'';
  const x={d,qui:q==='__art'?'Un artisan':q,pp:num($('efPp').value),note:$('efNote').value.trim().slice(0,300)};$('entFaitDlg').close();
  entSave(entWith(D2=>{const e=D2.ent.find(y=>y.id===id);if(!e)return;e.f.push(x);e.f=e.f.slice(-30);e.rep=''}),`C’est noté. Prochaine fois : ${moisLong(entProchain(entCur,d))}`)});
/* changer, ajouter, reporter, arrêter */
function entEditOpen(id){if(!canWrite)return;const e=id?entList().find(x=>x.id===id):{q:'',p:'',n:1,u:'a',sai:0,art:false,h:1,rep:''};if(!e)return;entCur=id?e:null;
  $('eeT').textContent=id?'Changer l’entretien':'Nouvel élément à entretenir';$('eeQ').value=e.q;
  const pcs=[...new Set(maison().map(r=>r.n).concat(e.p?[e.p]:[]))];
  $('eeP').innerHTML='<option value="">Toute la maison</option>'+pcs.map(n=>`<option value="${esc(n)}" ${norm(n)===norm(e.p)?'selected':''}>${esc(n)}</option>`).join('');
  $('eeN').value=e.n;$('eeU').value=e.u;$('eeS').innerHTML='<option value="0">Peu importe</option>'+MOIS_L.map((m,i)=>`<option value="${i+1}" ${e.sai===i+1?'selected':''}>${m}</option>`).join('');
  $('eeA').value=e.art?'1':'';$('eeH').value=num(e.h)||'';$('eeR').value=e.rep||'';$('eeDern').value='';$('eeDernL').hidden=!!id;
  $('eeStop').hidden=!id;$('eeRepL').hidden=!id;$('entEditDlg').showModal();if(!id)$('eeQ').focus()}
$('eeCancel').addEventListener('click',()=>$('entEditDlg').close());
$('eeStop').addEventListener('click',()=>{if(!entCur)return;const id=entCur.id,q=entCur.q;$('entEditDlg').close();
  entSave(entWith(d=>{d.ent=d.ent.filter(e=>e.id!==id)}),`Plus suivi : ${q}`)});
$('entEditFrm').addEventListener('submit',ev=>{ev.preventDefault();const q=$('eeQ').value.trim().slice(0,120);if(!q)return;
  const v={q,p:$('eeP').value,n:Math.max(1,Math.min(120,Math.round(num($('eeN').value))||1)),u:$('eeU').value==='m'?'m':'a',sai:Math.round(num($('eeS').value))||0,art:$('eeA').value==='1',h:Math.max(0,Math.min(200,num($('eeH').value)))||1,rep:$('eeR').value||''};
  const id=entCur&&entCur.id;$('entEditDlg').close();
  if(id)entSave(entWith(d=>{const e=d.ent.find(x=>x.id===id);if(e)Object.assign(e,v)}),`Entretien enregistré : ${q}`);
  else{const dern=$('eeDern').value,e={id:newId('e'),k:'',src:'',dep:today(),f:dern?[{d:dern,qui:'',pp:0,note:''}]:[],...v};
    entSave(entWith(d=>d.ent.push(e)),entMsg(q,entProchain(e)))}});
/* « Planifier » : une vraie tâche dans le chantier « C'est ma maison », placée selon les heures libres */
function entPlanifier(id){const e=entList().find(x=>x.id===id);if(!e||!canWrite)return;
  const mc=entReg().chantier,pr=projects.find(p=>p.id===mc&&!p.archive)||projects.find(p=>p.id===cur&&!p.archive);
  if(!pr){toast('Coche d’abord « C’est ma maison » sur un chantier en cours (Réglages › Le chantier).');return}
  const piece=e.p||'Toute la maison',nx=entProchain(e),deb=addD(nx,-14)>today()?addD(nx,-14):'',same=all.filter(x=>x.projet===pr.id&&x.piece===piece),
    po=same.length?num(same[0].pieceOrdre):Math.max(0,...all.filter(x=>x.projet===pr.id).map(x=>num(x.pieceOrdre)))+1;
  const d={projet:pr.id,piece,pieceOrdre:po,titre:e.q,cat:'',min:num(e.h)||1,max:num(e.h)||1,qui:'',art:!!e.art,date:'',debut:deb,note:'Entretien de Ma maison',hr:0,attend:'',mag:'',sa:'',pe:0,pp:0,liv:'',fait:false,faitLe:'',ent:e.id,ordre:Math.max(0,...same.map(x=>num(x.ordre)))+1};
  const tid=newId('t');all.push({id:tid,...d});render();
  write(tid,d).then(ok=>{if(ok)toast(`« ${e.q} » ajoutée au chantier ${pr.nom||''}${deb?`, pas avant le ${fmtJ(deb)}`:''}`,async()=>{const i=all.findIndex(x=>x.id===tid);if(i>=0)all.splice(i,1);render();await write(tid,null,true)});else{const i=all.findIndex(x=>x.id===tid);if(i>=0)all.splice(i,1);render()}})}
document.addEventListener('click',e=>{if(!ENT_ON)return;const b=e.target.closest('[data-entsuiv],[data-entnon],[data-entfait],[data-entedit],[data-entnew],[data-entplan],[data-entvoir]');if(!b)return;
  if(b.dataset.entsuiv)entSuivre(b.dataset.entsuiv);
  else if(b.dataset.entnon!==undefined){const k=b.dataset.entnon;entSave(entWith(d=>{d.entNon=[...new Set([...(d.entNon||[]),k])].slice(-200)}),'D’accord, HomeSoon ne le proposera plus')}
  else if(b.dataset.entfait)entFaitOpen(b.dataset.entfait);
  else if(b.dataset.entedit)entEditOpen(b.dataset.entedit);
  else if(b.dataset.entnew!==undefined)entEditOpen(null);
  else if(b.dataset.entplan)entPlanifier(b.dataset.entplan);
  else if(b.dataset.entvoir)mOpen(b.dataset.entvoir)});
/* notification du matin : l'entretien 7 jours avant et le jour même, la garantie 60 jours avant sa fin */
function entRappels(d){if(!ENT_ON)return[];const L=[];
  for(const{e,d:nx}of entTries())if(!entTache(e)&&(nx===d||addD(nx,-7)===d))L.push(nx===d?e.q+' (aujourd’hui)':e.q+' (dans une semaine)');
  for(const t of garanties())if(addD(t.gar,-GAR_J)===d)L.push(`la garantie de « ${t.titre} » finit le ${fmtJ(t.gar)}`);
  return L}
