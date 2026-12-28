/* HomeSoon — Accueil (Mes chantiers), tableau de bord, Ma semaine, planning, budget mois par mois.
   Fichier 7 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Accueil : mes projets ---------- */
/* les n prochaines tâches prévues du chantier (pour le Homie me, ou pour tout le monde), dans les 60 jours, sans les artisans */
function prochaines(pl,me,n){const out=[];
  for(let i=0;i<60&&out.length<n;i++){const d=addD(pl.td,i);for(const x of pl.days.get(d)||[]){if(x.t.projet!==cur||x.who==='Artisan'||(me&&x.who!==me))continue;if(!out.some(o=>o.t.id===x.t.id))out.push({t:x.t,d,who:x.who});if(out.length>=n)break}}
  return out}
const jourDit=(d,td)=>d===td?'aujourd’hui':d===addD(td,1)?'demain':fmtJ(d);
function alertsOf(pl,list,achats,per,each){
  const td=pl.td,out=[],lim=addD(td,per);
  for(const t of list){const r=pl.res.get(t.id);if(!r)continue;
    if(enRetard(t))out.push({k:'r',l:'En retard',t,txt:`prévue le ${fmtD(t.date)}`,o:0});
    if(r.st==='attente'&&t.date)out.push({k:'r',l:'Bloquée',t,txt:r.achat?`prévue le ${fmtD(t.date)}, mais « ${r.achat.titre} » n’est pas encore commandé`:`prévue le ${fmtD(t.date)}, mais elle attend l’accord de l’aide « ${r.prime?r.prime.nom:''} »`,o:1});
    else if(r.st==='bloque')out.push({k:'r',l:'Bloquée',t,txt:`attend « ${r.achat.titre} », ${r.why}`,o:1});
    else if(r.liv&&t.date&&t.date<r.liv)out.push({k:'r',l:'Conflit',t,txt:`prévue le ${fmtD(t.date)}, mais la livraison est prévue le ${fmtD(r.liv)}`,o:1});
    if(r.pasSec)out.push({k:'r',l:'Pas sec',t,txt:`prévue le ${fmtD(t.date)}, mais « ${r.pasSec.t.titre} » sèche jusqu’au ${fmtD(r.pasSec.d)}`,o:1});
    if(r.st==='horizon')out.push({k:'',l:'Pas planifiée',t,txt:'pas assez d’heures prévues dans les 2 ans à venir',o:4});
    if(r.st==='nodispo')out.push({k:'',l:'Pas planifiée',t,txt:'aucun Homie n’a d’heures pour l’instant',o:4});}
  const sd=list.filter(t=>(r=>r.est&&r.st!=='attente')(pl.res.get(t.id)||{}));
  if(each)for(const t of sd)out.push({k:'',l:'À estimer',t,txt:'comptée 2 h dans le planning en attendant',o:5});
  else if(sd.length)out.push({k:'',l:'À estimer',t:sd[0],txt:sd.length>1?`et ${sd.length-1} autre${sd.length>2?'s':''} : ajoute une durée pour les planifier`:'ajoute une durée pour la planifier',o:5});
  for(const a of achats){if(a.fait||a.sa==='recu')continue;
    if(a.sa==='commande'&&a.liv&&a.liv<td)out.push({k:'r',l:'Livraison',t:a,txt:`en retard (prévue le ${fmtD(a.liv)})`,o:2});
    else if(a.sa==='commande'&&a.liv&&a.liv<lim)out.push({k:'y',l:'Livraison',t:a,txt:`prévue ${a.liv===td?'aujourd’hui':'le '+fmtJ(a.liv)}`,o:3});}
  return out.sort((a,b)=>a.o-b.o);
}
function alertHTML(al,withProj,max,ed){
  if(!al.length)return'<p class="empty" style="padding:16px 0">Rien à signaler.</p>';
  const pn=id=>(projects.find(p=>p.id===id)||{}).nom||'';
  return'<ul class="al">'+al.slice(0,max).map(a=>`<li><b class="${a.k}">${esc(a.l)}</b><span>${ed?`<button type="button" data-ed="${esc(a.t.id)}" title="Ouvrir la tâche">${esc(a.t.titre)}</button>`:esc(a.t.titre)} <small>· ${esc(a.txt)}${withProj?' · '+esc(pn(a.t.projet)):' · '+esc(a.t.piece||'')}</small></span></li>`).join('')
    +(al.length>max?`<li><span><small>${ed?`<button type="button" data-allal>Voir les ${al.length-max} autre${al.length-max>1?'s':''}</button>`:`et ${al.length-max} autre${al.length-max>1?'s':''}…`}</small></span></li>`:'')+'</ul>';
}
function dispoBanner(){
  if(!canWrite)return'';
  if(!tasks.length)return''; /* projet vide : c'est le mode d'emploi qui en parle */
  if(!people().length)return`<div class="sai">${mascot('inquiet',false)}<p><b>Aucun Homie n’a d’heures</b> : je ne peux rien placer dans le planning.</p><div class="sab"><button type="button" data-dispo>Régler tes Homies</button></div></div>`;
  if(dsp().defaut)return`<div class="sai">${mascot('reflechit',false)}<p>J’utilise des <b>heures par défaut</b> pour ${esc(people().map(p=>p.nom).join(' et '))} : 2 h en semaine, 6 h le week-end.</p><div class="sab"><button type="button" data-dispo>Les régler</button></div></div>`;
  return'';
}
function renderHome(pl){
  $('hHm').hidden=!canWrite||!projects.length;$('hHm').innerHTML=`<div class="hmhd"><div class="h3" title="Leurs heures valent pour tous tes chantiers">Tes Homies</div><div class="hmb"><button type="button" data-absence>${ic('absent')}Une absence ?</button><button type="button" data-homies>${ic('clock')}Leurs heures</button>${FOYER?`<button type="button" data-foyer>${ic('gens')}Inviter</button>`:''}</div></div>${hmSum()}`;
  const act=actives(),arch=projects.filter(p=>p.archive).sort(byOrd),td=pl.td;
  $('kpis').hidden=!all.length;$('hGrid').hidden=!all.some(t=>act.some(p=>p.id===t.projet));
  const inAct=all.filter(t=>act.some(p=>p.id===t.projet)),g=stats(inAct.filter(t=>t.cat!=='Achat'));
  let wk=0;for(let i=0;i<7;i++)for(const x of pl.days.get(addD(td,i))||[])wk+=x.h;
  $('pct').textContent=act.length;$('l1').textContent=act.length>1?'chantiers en cours':'chantier en cours';
  $('rest').textContent=hh(wk);$('l2').textContent='prévues sur 7 jours';
  if(COACH_ON){const n=inAct.filter(t=>t.cat!=='Achat'&&t.fait&&t.faitLe>addD(td,-7)).length;$('cnt').textContent=n;$('l3').textContent=n>1?'tâches faites en 7 jours':'tâche faite en 7 jours'}
  else{$('cnt').textContent=g.late;$('l3').textContent=g.late>1?'tâches en retard':'tâche en retard'}
  const card=(p,i)=>{const list=all.filter(t=>t.projet===p.id),s=stats(list.filter(t=>t.cat!=='Achat')),b=stats(list),pl2=num(p.plafond),c=p.id===cur,f=finOf(COACH_ON?planFin():pl,list);
    const fin=p.archive?'terminé':f.far?'dans plus de 2 ans':f.e?fmtL(f.e):s.n&&s.n===s.done?'tout est fait':'–';
    const pri=!p.archive&&act.length>1?`<div class="prio"><span>Priorité ${i+1}</span>${canWrite?`<button type="button" data-pup="${esc(p.id)}" ${i?'':'disabled'} aria-label="Monter la priorité de ${esc(p.nom)}">↑</button><button type="button" data-pdn="${esc(p.id)}" ${i<act.length-1?'':'disabled'} aria-label="Baisser la priorité de ${esc(p.nom)}">↓</button>`:''}</div>`:'';
    return`<article class="pc${c?' cur':''}" data-card="${esc(p.id)}"><div class="pch"><h3>${esc(p.nom)}</h3>${pri}</div>
      <div class="mini"><i style="width:${s.p}%"></i></div>
      <div class="pcs"><span><b>${s.p} %</b> fait</span><span>${s.done} / ${s.n} tâches</span>${s.late?`<span class="late">${s.late} en retard</span>`:''}</div>
      <div class="pcs"><span>Fin estimée <b>${esc(fin)}</b>${(f.bl||f.att)&&!p.archive?` <small>(hors ${[f.att?f.att+' en attente d’un achat':'',f.bl?f.bl+' non planifiée'+(f.bl>1?'s':''):''].filter(Boolean).join(', ')})</small>`:''}</span></div>
      ${(()=>{const B=budgetOf(p.id);return pl2&&B.prob>pl2?`<div class="pcs"><span class="neg">Budget dépassé de ${eur(B.prob-pl2)}</span></div>`:''})()}
      ${c?`<button class="open" data-popen="${esc(p.id)}">Ouvrir</button>`:''}</article>`};
  $('prioH').hidden=act.length<2;$('prioBtn').hidden=!canWrite||act.length<2;
  $('pList').innerHTML=act.map(card).join('')||(projects.length?`<p class="empty">Aucun chantier en cours. Crée-en un avec « + Nouveau chantier ».</p>`:`<div class="welcome">${mascotAssis('content','salut',1)}<h2>Salut, moi c’est SoonAi !</h2>
      <p>Dis-moi quelle pièce tu veux refaire. Je prépare la liste des tâches et des achats, dans le bon ordre.</p>
      ${canWrite?'<button type="button" class="add" data-newproj>+ Créer mon chantier</button><small>3 questions, et c’est parti</small>':''}</div>`);
  maisonCarte();
  $('pArchWrap').hidden=!arch.length;$('pArchN').textContent=arch.length;$('pArch').innerHTML=arch.map(p=>card(p,0)).join('');
  const pn=id=>(projects.find(p=>p.id===id)||{}).nom||'';
  $('hWeek').innerHTML=[...Array(7)].map((_,i)=>{const d=addD(td,i),it=pl.days.get(d)||[],u=it.reduce((s,x)=>s+x.h,0),c=pl.capTot(d);
    const by=new Map();for(const x of it)by.set(x.t.projet,(by.get(x.t.projet)||0)+x.h);
    return`<div class="wk"><span class="d">${i===0?'Aujourd’hui':i===1?'Demain':esc(fmtJ(d))}</span><span class="ps">${[...by].map(([id,h])=>`<span>${esc(pn(id))} ${hh(h)}</span>`).join('')||(c?'rien de prévu':'pas de disponibilité')}</span><span class="h">${hh(u)} <small>/ ${hh(c)}</small></span>
      <div class="gauge"><i class="${u>c+.01?'over':''}" style="width:${c?Math.min(100,u/c*100):0}%"></i></div></div>`}).join('');
  $('hAlerts').innerHTML=alertHTML(alertsOf(pl,inAct.filter(t=>t.cat!=='Achat'),inAct.filter(isAchat),7),true,8);
}

/* ---------- Tableau de bord d'un projet ---------- */
const FK='hs_filtres';
/* Seule la durée affichée du planning est retenue (dans ce navigateur). */
let fb={per:'7'};
try{const o=JSON.parse(LS.get(FK)||'{}');if(o.per)fb.per=o.per}catch(e){}
const saveFb=()=>LS.set(FK,JSON.stringify({per:fb.per}));
/* Regroupement des lignes du planning : par personne */
const GBL={piece:'Pièce',qui:'Homie',cat:'Catégorie'};
const gKey=(t,l,who)=>l==='qui'?(who!==undefined?who:((personOf(t)||{}).nom||String(t.qui||'').trim())):l==='piece'?t.piece:(t.cat||'');
const gLbl=(l,k)=>l==='qui'?(k?(people().some(p=>p.nom===k)?`<span class="wh">${badge(k)} ${esc(k)}</span>`:esc(k)):'Sans personne'):l==='cat'?esc(k||'Sans catégorie'):esc(k);
const gOrd=(l,k)=>{if(l==='qui'){const i=people().findIndex(p=>p.nom===k);return i<0?(k?500:999):i}if(l==='piece'){const i=rooms().findIndex(x=>x.n===k);return i<0?999:i}return k?0:1};
const gSort=l=>(a,b)=>gOrd(l,a)-gOrd(l,b)||String(a).localeCompare(String(b));
let alAll=false,selD=''; /* liste d'alertes dépliée ; jour affiché en détail (vide = aujourd'hui) */
function renderBord(pl){
  const {res,days,td,ry,P}=pl,per=Number(fb.per)||7;
  const W=tasks.filter(t=>t.cat!=='Achat'),todo=W.filter(t=>!t.fait),ids=new Set(W.map(t=>t.id));
  const dayItems=d=>(days.get(d)||[]).filter(x=>ids.has(x.t.id));
  const dayOthers=d=>(days.get(d)||[]).filter(x=>x.t.projet!==cur);
  const capD=d=>pl.capTot(d);
  const f=finOf(pl,todo);
  $('bWarn').innerHTML=dispoBanner();$('addBtn').textContent='+ Nouvelle tâche';
  weekHTML(pl,f,W);sechHTML(pl);const nPl=metHTML(pl);
  /* Une même tâche répartie entre plusieurs personnes le même jour = une seule ligne. */
  const group=it=>{const m=new Map();for(const x of it){let g=m.get(x.t.id);if(!g){g={t:x.t,parts:[],h:0,late:x.late,fix:x.fix};m.set(x.t.id,g)}
    const p=g.parts.find(p=>p.who===x.who);if(p)p.h+=x.h;else g.parts.push({who:x.who,h:x.h});g.h+=x.h}return[...m.values()]};
  const whos=(g,s)=>`<span class="whs">${g.parts.map(p=>`<span class="wh">${badge(p.who,s)} ${hh(p.h)}</span>`).join('')}</span>`;
  const gauge=(u,c,col)=>`<div class="gauge"><i class="${u>c+.01?'over':''}" style="width:${c?Math.min(100,u/c*100):0}%${col&&u<=c+.01?';background:'+col:''}"></i></div>`;
  const roomBtn=n=>`<button type="button" class="lk" data-goroom="${esc(n)}" title="Voir toutes les tâches de la pièce">${esc(n)}</button>`;
  const line=g=>{const t=g.t,dn=!!t.fait,lbl=dn?'Remettre à faire':'Marquer la tâche entière comme faite';let meta;
    if(dn){const p=personOf(t),h=num(t.hr)||mid(t);meta=`${p?`<span class="wh">${badge(p.nom)} ${hh(h)}</span>`:`<span>${hh(h)}</span>`}${roomBtn(t.piece)}<span>fait ${t.faitLe===td?'aujourd’hui':'le '+fmtD(t.faitLe)}</span>`}
    else{const r=res.get(t.id),nd=new Set(r.parts.map(p=>p.d)).size;
      meta=`${whos(g)}${roomBtn(t.piece)}${r.h>g.h+.05?`<span>tâche de ${hh(r.h)}${nd>1?` étalée sur ${nd} jours`:''}</span>`:''}${g.late?`<span class="late">en retard · ${fmtD(t.date)}</span>`:g.fix?'<span>jour fixé</span>':''}`}
    return`<div class="task row${dn?' done':''}"><button class="ck" data-ck="${esc(t.id)}" aria-pressed="${dn}" aria-label="${lbl} : ${esc(t.titre)}" title="${lbl}" ${canWrite?'':'disabled'}><span></span></button><div>${ttl(t)}<div class="meta">${meta}</div></div></div>`};
  /* Aujourd'hui : groupé par pièce (ordre des listes), avec ce qui a déjà été fait aujourd'hui, barré, en bas. */
  if(selD&&selD<td)selD='';$('dSec').hidden=!selD;
  {const day=selD||td,it=dayItems(day),u=it.reduce((a,x)=>a+x.h,0),c=capD(day);
    $('dTitle').textContent=day===td?'Aujourd’hui':day===addD(td,1)?'Demain':fmtJ(day).replace(/^./,m=>m.toUpperCase());
    const po=t=>num(t.pieceOrdre)*1e4+num(t.ordre);
    const gs=group(it).sort((a,b)=>(b.late-a.late)||po(a.t)-po(b.t));
    const dn=W.filter(t=>t.fait&&t.faitLe===day&&isWork(t)&&true).map(t=>({t,parts:[],h:0}));
    $('dToday').textContent=(day===td||day===addD(td,1)?fmtJ(day)+' · ':'')+hh(u)+' prévues sur '+hh(c)+' possibles';
    $('capT').innerHTML=P.length>1?`<div class="capt">${P.map(p=>{const pu=it.filter(x=>x.who===p.nom).reduce((a,x)=>a+x.h,0),pc=pl.capP(p,day);
      return`<span class="caprow">${badge(p.nom)}${gauge(pu,pc,colOf(p.nom))}<b>${hh(pu)} <small>sur ${hh(pc)}</small></b></span>`}).join('')}</div>`:'';
    $('lToday').innerHTML=gs.map(line).join('')+dn.map(line).join('')||(!tasks.length?`<div class="guide"><p><b>Ce chantier est vide.</b> Commence par noter une première chose à faire, par exemple « Peindre le salon », environ 4 h.</p>${canWrite?'<button type="button" class="add" data-newtask>+ Ajouter une tâche</button>':''}</div>`
      :`<p class="empty" style="padding:16px 0">${!c?'Personne n’a d’heures prévues ce jour-là.':todo.length?'Rien de prévu ce jour-là.':'Tout est fait, bravo !'}</p>`)}
  /* planning façon Gantt : une ligne par personne (ou par pièce), une colonne par jour */
  /* tâches sans personne désignée */
  {const fr=freeTasks(pl);$('gFree').hidden=!fr.length||!canWrite||people().length<2;
   $('gFree').innerHTML=`<span title="HomeSoon les répartit en attendant">${fr.length} tâche${fr.length>1?'s':''} sans personne</span> <button type="button" class="ib" data-attrib>${ic('homie')}Choisir qui</button>`}
  const tot=ganttHTML({td,per,P,W,dayItems,dayOthers,capD,ry,res,gauge,capP:pl.capP});
  $('dPlan').textContent=hh(tot)+' prévues sur la période'+(f.att?` · ${f.att} tâche${f.att>1?'s':''} en attente d’un achat, hors planning`:'')+(pl.cal.n>=2&&Math.abs(pl.cal.g-1)>.05?` · durées ${pl.cal.g>1?'allongées':'raccourcies'} de ${Math.round(Math.abs(pl.cal.g-1)*100)} % d’après le temps vraiment passé jusqu’ici`:'');
  /* alertes */
  /* les tâches bloquées et les livraisons sont déjà dans « Achats à prévoir » */
  {const al=alertsOf(pl,todo,[],per,true).filter(a=>a.l!=='Bloquée');$('surv').hidden=!al.length;$('zAtt').hidden=$('surv').hidden&&$('wAtt').hidden&&$('wPluie').hidden;$('zAttN').textContent=(Number($('zAttN').dataset.n||0)+al.length+nPl)||'';$('survN').textContent=al.length||'';
  $('bAlerts').innerHTML=alertHTML(al,false,alAll?999:8,canWrite);}
  if(COACH_ON)coachHTML(pl,todo,W);
}
/* ---------- Ma semaine ---------- */
const moi=()=>{const m=LS.get('hs_moi_'+cur)||'';return people().some(p=>p.nom===m)?m:''};
function weekHTML(pl,f,W){
  const td=pl.td,me=moi(),P=people(),vide=!tasks.length;
  for(const id of['wFin','wRooms','wBuy','pCard','surv','wAtt','zAtt','zWait'])if(vide)$(id).hidden=true;else if(id==='wFin'||id==='pCard')$(id).hidden=false;
  if(vide){const hOk=!!dispo||!!Object.keys(dispoBy).length;
    $('wNext').innerHTML=`<div class="dh"><h2>Pour démarrer</h2></div><ol class="start">
      <li><b>Ajoute tes pièces.</b> Pour chaque pièce, HomeSoon propose la liste des tâches et des achats, dans le bon ordre.${canWrite?'<br><button type="button" class="add" data-newroom2>+ Ajouter une pièce</button>':''}</li>
      <li class="${hOk?'ok':''}"><b>Dis qui travaille et combien d’heures par semaine.</b> ${hOk?'C’est fait.':`Pour l’instant, HomeSoon compte ${esc(P.map(p=>p.nom).join(' et '))} : 2 h en semaine, 6 h le week-end.`}${canWrite?'<br><button type="button" data-dispo>Régler les heures</button>':''}</li>
      <li><b>Reviens ici</b> : HomeSoon te dira quoi faire, et quand tu auras fini.</li></ol>`;return}
  /* 1. Ta prochaine étape : la première tâche prévue (pour toi, ou pour tout le monde) */
  const nexts=prochaines(pl,me,3),dl=d=>jourDit(d,td);
  const chips=`<div class="wch" role="group" aria-label="Pour qui">${['',...P.map(p=>p.nom)].map(n=>`<button type="button" data-moi="${esc(n)}" aria-pressed="${me===n}">${n?badge(n)+' '+esc(n):'Tout le monde'}</button>`).join('')}</div>`;
  const n0=nexts[0],r0=n0&&pl.res.get(n0.t.id);
  $('wNext').innerHTML=`<div class="dh"><h2>Ta prochaine étape</h2></div>${P.length>1?chips:''}${notifNote()}`+(n0?`
    <div class="nx"><div class="cps">${chipP(n0.t.piece)}<span class="chp mt">${ic('cal')}${dl(n0.d)}</span><span class="chp mt">${ic('clock')}${r0&&r0.est?'≈ 2 h (à estimer)':hh(r0?r0.h:mid(n0.t))}</span>${me?'':chipW(n0.who)}</div>
      <h3><button type="button" class="nxt" data-ed="${esc(n0.t.id)}" title="Ouvrir la tâche">${esc(n0.t.titre)}</button></h3>
      <div class="nxb">${canWrite?`<button type="button" class="pri" data-ck="${esc(n0.t.id)}">${ic('ok')}C’est fait</button><button type="button" data-later="${esc(n0.t.id)}" title="La tâche passe au jour suivant, le planning se recale">${ic('tard')}Pas maintenant</button><button type="button" data-bloque="${esc(n0.t.id)}">${ic('stop')}C’est bloqué</button>`:''}</div>${(a=>a?`<details class="nxa"><summary>${ic('aide')}Comment s’y prendre ?</summary><div class="aide">${aideHTML(a)}</div></details>`:'')(aideOf(n0.t))}</div>
    ${nexts.length>1?`<details class="nxs"><summary class="nxh">${ic('liste')}Et après : ${nexts.length-1} tâche${nexts.length>2?'s':''}</summary><ul>${nexts.slice(1).map(n=>`<li><button type="button" data-ed="${esc(n.t.id)}"><span class="nxt">${esc(n.t.titre)}</span><span class="nxm">${n.t.piece?esc(n.t.piece)+' · ':''}${dl(n.d)}</span></button></li>`).join('')}</ul></details>`:''}`
    :`<p class="empty" style="padding:12px 0">${f.att&&!f.e?'Rien n’est prêt pour l’instant : chaque tâche attend un achat. Commande-les (« À ton attention », plus haut) : leurs tâches entreront dans le planning.':W.some(t=>!t.fait)?'Rien de prévu prochainement. Vérifie les heures de tes Homies (Mes chantiers).':'Tout est fait. Bravo !'}</p>`);
  /* 2. La date de fin, qui se recale toute seule */
  const ry=pl.ry,fp=finOf(plan(cur,{prevu:true}),W.filter(t=>!t.fait)),late=ry.ok&&ry.r<.95&&fp.e&&f.e&&f.e>fp.e,fast=ry.ok&&ry.r>1.05;
  const ok=LS.get('hs_ryok_'+cur)===f.e;
  const ach=tasks.filter(isAchat),B=budgetOf(cur),bud=B.prob,paid=B.paid,plaf=num((curProj()||{}).plafond),so=aSortir(cur).reduce((s,x)=>s+x.amt,0);
  /* L'objectif : la date de fin en grand, et trois chiffres qui motivent. Les explications passent dans le ⓘ. */
  const why=[];
  if(f.e){const rem=W.filter(t=>!t.fait&&!t.art),hR=rem.reduce((s,t)=>{const r=pl.res.get(t.id);return s+(r&&r.st!=='bloque'&&r.st!=='nodispo'?r.h:0)},0),nP=new Set(rem.map(t=>t.piece)).size;
    let wk=0;for(let i=0;i<7;i++)for(const p of people())wk+=capOf(p,addD(td,i));const np=people().filter(p=>p.h.some(x=>num(x)>0)).length;
    if(wk)why.push(`Il reste environ <b>${hh(hR)}</b> de travail dans ${nP} pièce${nP>1?'s':''}, à raison de <b>${hh(wk)} par semaine</b>${np===2?' à vous deux':np>2?' à '+np:''}${(()=>{const o=actives().filter(p=>p.id!==cur&&all.some(t=>t.projet===p.id&&!t.fait&&t.cat!=='Achat'));return o.length?`, partagées avec ${o.map(p=>'« '+esc(p.nom)+' »').join(', ')}`:''})()}${ry.ok&&Math.abs(ry.r-1)>.05?` (vous en faites ${Math.round(ry.r*100)} % en ce moment)`:''}.`)}
  const argW=(()=>{const F=fonds(),p=curProj();if(!F||!argentOn(p)||!f.e)return{};const b=finOf(F.base,W.filter(t=>!t.fait)).e,j=b&&f.e>b?Math.round((new Date(f.e)-new Date(b))/864e5):0;return{j,m:(F.by[cur]||{}).manque,r:num(p.rentree)}})();
  if(argW.j>=4)why.push(`Dont environ ${argW.j>=14?Math.round(argW.j/7)+' semaines':argW.j+' jours'} à attendre l’argent pour les commandes${argW.r?` (${eur(argW.r)} par mois)`:''}.`);
  why.push('La date se recalcule toute seule chaque fois que tu coches une tâche, que tu repousses quelque chose ou qu’une livraison change.');
  HELP.fin=why.join('<br><br>');
  const wt=W.filter(t=>!isAchat(t)),hTot=wt.reduce((a,t)=>a+(mid(t)||2),0),hDone=wt.filter(t=>t.fait).reduce((a,t)=>a+(mid(t)||2),0),pct=hTot?Math.round(hDone/hTot*100):0;
  let wk7=0;for(let i=0;i<7;i++)for(const p of people())wk7+=capOf(p,addD(td,i));
  const jours=f.e?Math.round((new Date(f.e)-new Date(td))/864e5):null;
  const cd=jours==null?'':jours<=0?'c’est pour bientôt !':jours<14?`dans ${jours} jour${jours>1?'s':''}`:jours<90?`dans ${Math.round(jours/7)} semaines`:jours<730?`dans ${Math.round(jours/30.4)} mois`:`dans ${Math.round(jours/365.25)} ans`;
  const C=2*Math.PI*42,bp=bud?Math.min(100,Math.round(paid/bud*100)):0,over=plaf&&bud>plaf;
  $('wFin').innerHTML=`<div class="dh"><h2>Objectif <button type="button" class="info" data-help="fin" aria-label="Pourquoi cette date ?">i</button></h2></div>
    <div class="goal">
      <div class="ring" role="img" aria-label="${pct} % du travail fait"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" class="rt"/><circle cx="50" cy="50" r="42" class="rv" stroke-dasharray="${(C*pct/100).toFixed(1)} ${C.toFixed(1)}"/></svg><b>${pct}<small>%</small></b><span>fait</span></div>
      <div class="gd"><span class="glab">${f.att?'Fin de ce qui est prévu':'Fin des travaux'}</span><p class="fin">${f.far?'dans plus de 2 ans':f.e?fmtJ(f.e):f.att?'en attente d’achats':W.some(t=>!t.fait)?'à estimer':'terminé 🎉'}</p>${cd?`<span class="cd">${cd}</span>`:''}</div>
    </div>
    <details class="gmore"><summary>${ic('graph')}Heures, budget et 7 jours</summary><div class="gkpis">
      <a class="gkpi" href="#taches"><span class="kl">Travail</span><b>${hh(hDone)}</b><span class="ks">sur ${hh(hTot)}</span></a>
      <a class="gkpi${over?' bad':''}" href="#achats"><span class="kl">Budget</span><b>${bud?eur(paid):'—'}</b><span class="ks">${bud?`payés sur ${eur(bud)}`:'pas encore de prix'}</span>${bud?`<i class="kbar"><i style="width:${bp}%"></i></i>`:''}</a>
      <div class="gkpi"><span class="kl">7 jours</span><b>${hh(wk7)}</b><span class="ks">prévues</span></div>
    </div>${f.att?(()=>{const h=W.filter(t=>!t.fait&&(pl.res.get(t.id)||{}).st==='attente').reduce((s,t)=>s+pl.res.get(t.id).h,0);return`<p class="why">${ic('lock')}<span>${f.att} tâche${f.att>1?'s':''} (${hh(h)}) attend${f.att>1?'ent':''} un achat : ${f.att>1?'elles entrent':'elle entre'} dans le planning dès que l’achat est commandé. <a href="#zWait" class="ib">${ic('lock')}Voir « En attente »</a></span></p>`})():''}</details>
    ${over?`<p class="why warn">${ic('achat')}<span>Le budget probable dépasse ton plafond de ${eur(bud-plaf)}.</span></p>`:''}
    ${argW.m?`<p class="why warn">${ic('achat')}<span>Il manque environ ${eur(argW.m)} pour financer tout le chantier : les achats concernés sont marqués « pas encore financé ».</span></p>`:''}
    ${late&&!ok?(()=>{const dj=Math.max(1,Math.round((new Date(f.e)-new Date(fp.e))/864e5));HELP.recul=`Si vous teniez toutes vos heures, ce serait le <b>${fmtJ(fp.e)}</b>${/\.$/.test(fmtJ(fp.e))?'':'.'} Ces dernières semaines, vous en avez fait <b>${Math.round(ry.r*100)} %</b> : j’en tiens compte pour la suite.<br><br>Pas de panique, c’est fait pour ça. Tu peux ajouter des heures avec « Je rattrape », ou simplement continuer à ton rythme.`;
      return`<div class="sai">${mascot('inquiet',false)}<p><b>La date a reculé de ${dj>=14?Math.round(dj/7)+' semaines':dj+' jour'+(dj>1?'s':'')}.</b> <button type="button" class="ib" data-help="recul">${ic('question')}Pourquoi ?</button></p><div class="sab">${canWrite?`<button type="button" data-rattrape>${ic('vite')}Je rattrape</button>`:''}<button type="button" data-ryok="${esc(f.e)}">OK</button></div></div>`})()
      :fast?`<div class="sai">${mascot('bravo',false)}<p><b>Bravo !</b> Vous avancez plus vite que prévu : la date s’est rapprochée toute seule.</p></div>`
      :''}`;

  /* Où en sont les pièces : une barre par pièce, cliquable */
  {const rs=rooms().map(x=>{const w=x.list.filter(t=>t.cat!=='Achat'),dn=w.filter(t=>t.fait),rem=w.filter(t=>!t.fait);
      const tot=w.reduce((a,t)=>a+(mid(t)||2),0),d=dn.reduce((a,t)=>a+(mid(t)||2),0),f=finOf(COACH_ON?planFin(cur):pl,rem);return{n:x.n,w,rem,p:tot?Math.round(d/tot*100):0,e:f.e,att:f.att}}).filter(x=>x.w.length);
   $('wRooms').hidden=rs.length<2;
   $('wRooms').innerHTML=`<div class="dh"><h2>Où en sont les pièces</h2></div><div class="prog">`+rs.map(x=>`<button type="button" class="pg" data-goroom="${esc(x.n)}" title="${x.rem.length?`${x.e?'Prête vers le '+fmtJ(x.e).replace(/^\S+ /,''):x.att?'Attend un achat':'Date à estimer'}${x.e&&x.att?' (hors achats en attente)':''}`:'Terminée'} — ouvrir la pièce"><span class="pgn">${icP(x.n)}${esc(x.n)}</span><span class="mini"><i style="width:${x.p}%"></i></span><small>${x.rem.length?x.p+' %':'terminée'}</small></button>`).join('')+'</div>'}
  /* 3. Les achats à prévoir : ceux qui bloquent ou vont bloquer une tâche */
  const items=[];
  for(const a of ach){if(a.fait||a.sa==='recu')continue;const deb=tasks.filter(t=>!t.fait&&needs(t,a.id));if(!deb.length)continue;
    items.push({a,deb,o:num(a.pieceOrdre)*1e4+num(a.ordre)})}
  for(const x of items)x.c=cmdAvant(x.a);
  items.sort((x,y)=>(x.a.sa==='commande')-(y.a.sa==='commande')||(x.c||'9999').localeCompare(y.c||'9999')||x.o-y.o);
  const attA=items.filter(x=>x.a.sa!=='commande').map(x=>{const dd=W.filter(t=>!t.fait&&(r=>r&&r.st==='attente'&&r.achat&&r.achat.id===x.a.id)(pl.res.get(t.id)));const L0=dd.length?dd:x.deb;return{...x,dd:L0,h:L0.reduce((s,t)=>s+((pl.res.get(t.id)||{}).h||mid(t)),0)}}),cmdI=items.filter(x=>x.a.sa==='commande');
  /* Plus rien de prêt bientôt : dire quel achat commander, et avant quand */
  const trou=(()=>{if(!attA.length||!f.e||f.e>addD(td,30))return'';const x=attA.find(x=>{const F=fondsDe(x.a.id);return!(F&&(F.manque||F.d>td))});if(!x)return'';const by=addD(f.e,1-delai(x.a));
    return`<div class="sai">${mascot('inquiet',false)}<p><b>Plus rien de prêt après le ${fmtJ(f.e).replace(/\.$/,'')}.</b> Commande « ${esc(x.a.titre)} » ${by<=td?'dès que possible':'d’ici le '+fmtJ(by)} pour que la suite ne s’arrête pas.</p></div>`})();
  /* Trois zones : « À ton attention » (ce que tu dois faire : commander, relancer), « C'est prévu » (le planning),
     « En attente » (ce qui n'est pas encore planifiable : rien à faire d'autre que la commande, déjà listée plus haut). */
  const lateL=cmdI.filter(x=>x.a.liv&&x.a.liv<td);
  const attO=attA.map(x=>{const F=fondsDe(x.a.id),c=x.c,att=F&&(F.manque||F.d>td);return{...x,F,urg:!att&&c&&c<=addD(td,3),later:att}}).sort((x,y)=>(x.later-y.later)||(x.c||'9999').localeCompare(y.c||'9999')||x.o-y.o);
  const nAtt=attO.filter(x=>!x.later).length+lateL.length;
  const ordH=({a,dd,h,c,F,urg,later})=>`<li class="${urg?'urg':''}"><div class="ath"><span>${esc(a.titre)}</span>${num(a.pe)?`<em>${eur(num(a.pe))}</em>`:''}</div>
    <span class="wh">${later?(F.manque?'pas encore financé':`à commander à partir du ${fmtJ(F.d)}, quand l’argent sera là`):c?(c<td?'à commander dès que possible':c===td?'à commander aujourd’hui':'à commander avant le '+fmtJ(c)):'à commander'}</span>
    <small>pour pouvoir faire ${dd.length} tâche${dd.length>1?'s':''} (${hh(h)}) : ${dd.slice(0,3).map(t=>esc(t.titre)).join(', ')}${dd.length>3?'…':''}</small>
    ${canWrite&&!later?`<div class="sab"><button type="button" class="pri" data-acmd="${esc(a.id)}">${ic('camion')}C’est commandé</button><button type="button" data-arecu="${esc(a.id)}">${ic('boite')}Je l’ai déjà</button></div>`:''}</li>`;
  $('wAtt').hidden=!attO.length&&!lateL.length;
  $('wAtt').innerHTML=`${trou}<div class="dh"><h2>À commander</h2></div><ul class="atto avant">`+attO.filter(x=>!x.later).map(ordH).join('')
    +lateL.map(({a})=>`<li class="urg"><div class="ath"><span>${esc(a.titre)}</span></div><span class="wh">livraison en retard (prévue le ${fmtJ(a.liv)})</span><small>relance le fournisseur, ou note la nouvelle date</small>${canWrite?`<div class="sab"><button type="button" data-arecu="${esc(a.id)}">${ic('boite')}C’est arrivé</button><button type="button" data-ed="${esc(a.id)}">${ic('cal')}Nouvelle date</button></div>`:''}</li>`).join('')+'</ul>'
    +(attO.some(x=>x.later)?`<details class="ghelp"><summary>Plus tard, quand l’argent sera là (${attO.filter(x=>x.later).length})</summary><ul class="atto">${attO.filter(x=>x.later).map(ordH).join('')}</ul></details>`:'');
  const nW=attA.reduce((s,x)=>s+x.dd.length,0);
  const attP=W.filter(t=>!t.fait&&(r=>r&&r.st==='attente'&&!r.achat&&r.prime)(pl.res.get(t.id)));
  $('wBuy').hidden=!attA.length&&!cmdI.length&&!attP.length;
  $('wBuy').innerHTML=(attP.length?`<div class="dh"><h2>En attente d’une aide</h2><span>planifié dès qu’elle est accordée</span></div><ul class="attl"><li><span class="cps"><span class="lnkl lock" style="flex-basis:100%">${attP.map(chipT).join('')}</span></span></li></ul>`:'')+(attA.length?`<div class="dh"><h2>Pas encore planifié</h2><span>${nW} tâche${nW>1?'s':''}, en attente d’un achat</span></div><ul class="attl">`+attA.map(({a,dd,h})=>`<li>
    <div class="ath"><span>${ic('lock')}Attend « ${esc(a.titre)} »</span><em>${hh(h)}</em></div>
    <span class="cps"><span class="lnkl lock" style="flex-basis:100%">${dd.map(chipT).join('')}</span></span></li>`).join('')+'</ul>':'')
    +(cmdI.length?`<div class="dh"><h2>Commandé, en route</h2><span>planifié après la livraison</span></div><ul class="buy">`+cmdI.slice(0,6).map(({a,deb})=>`<li>
    <button type="button" class="sach ${a.sa||'todo'}" data-sacyc="${esc(a.id)}" ${canWrite?'':'disabled'} title="Changer le statut">${a.sa==='commande'?'Commandé':'À commander'}</button>
    <span class="cps">${chipA(a)}${chipP(a.piece)}${a.liv?`<span class="chp mt${a.liv<td?' urg':''}">${ic('cal')}livré le ${fmtJ(a.liv)}</span>`:`<span class="chp mt">${ic('cal')}date de livraison à noter (comptée vers le ${fmtJ(addD(td,delai(a)))})</span>`}<span class="lnkl lock" style="flex-basis:100%">pour ${deb.map(chipT).join('')}</span></span></li>`).join('')+'</ul>':'');
  $('zWaitN').textContent=nW||'';$('zWait').hidden=$('wBuy').hidden;
  $('zAttN').dataset.n=nAtt;$('zAttN').textContent=nAtt||'';
}

/* ---------- Planning façon Gantt ---------- */
let gOff=0; /* décalage en périodes depuis la période qui contient aujourd'hui */
/* Glisser-déposer dans le planning (souris) : la tâche commence le jour visé, et change de personne
   (ou de pièce) si on la pose sur une autre ligne. Écrit seulement au lâcher, avec « Annuler ». */
let gDrag=null,gNoClick=false,gPress=null;
function gStart(g,x,y){g.on=true;const r=g.b.getBoundingClientRect();
  g.gh=g.b.cloneNode(true);Object.assign(g.gh.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:Math.min(r.width,240)+'px',margin:0,opacity:.85,pointerEvents:'none',zIndex:50,boxShadow:'0 6px 20px #0005'});
  g.ox=Math.min(x-r.left,120);g.oy=y-r.top;document.body.appendChild(g.gh);g.b.style.opacity=.35;document.body.classList.add('gdrag')}
function gMove(g,x,y){g.gh.style.left=x-g.ox+'px';g.gh.style.top=y-g.oy+'px';
  const c=document.elementsFromPoint(x,y).find(el=>el.classList&&el.classList.contains('gc'));
  if(g.cell&&g.cell!==c)g.cell.classList.remove('drop');g.cell=c&&c.dataset.gd>=today()?c:null;if(g.cell)g.cell.classList.add('drop');
  /* défilement automatique du planning près des bords */
  const w=document.querySelector('.gwrap'),r=w.getBoundingClientRect();if(x>r.right-40)w.scrollLeft+=12;else if(x<r.left+190)w.scrollLeft-=12}
function gEnd(g){g.gh.remove();g.b.style.opacity='';document.body.classList.remove('gdrag');if(g.cell)g.cell.classList.remove('drop');
  gNoClick=true;setTimeout(()=>gNoClick=false,400);
  const t=all.find(x=>x.id===g.id);if(!t||!g.cell)return;const d=g.cell.dataset.gd,k=g.cell.dataset.gk,nx={};
  if(t.date)nx.date=d;else if(t.debut!==d)nx.debut=d;
  let K={};try{K=JSON.parse(k)}catch(e){}
  if(K.qui==='Artisan'){if(!t.art){nx.art=true;nx.qui=''}}
  else if(K.qui&&(t.art||norm(K.qui)!==norm(t.qui))){nx.qui=K.qui;if(t.art)nx.art=false}
  if(K.piece!==undefined&&K.piece&&K.piece!==t.piece){nx.piece=K.piece;const same=tasks.find(x=>x.piece===K.piece);if(same)nx.pieceOrdre=num(same.pieceOrdre)}
  if(K.cat!==undefined&&K.cat!==(t.cat||''))nx.cat=K.cat;
  if(t.date&&nx.date===t.date)delete nx.date;
  if(!Object.keys(nx).length)return;
  const parts=[nx.date?'le '+fmtJ(d):nx.debut?'pas avant le '+fmtJ(d):'',nx.art?'chez un artisan':nx.qui?'pour '+nx.qui:'',nx.piece?'dans '+nx.piece:'',nx.cat!==undefined?'en '+(nx.cat||'sans catégorie'):''].filter(Boolean).join(', ');
  change(t,nx,`« ${t.titre} » déplacée ${parts}`)}
/* Souris / stylet : on glisse directement. */
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.gb[data-drag]');if(!b||e.button!==0||e.pointerType==='touch')return;
  gDrag={b,id:b.dataset.gt,x:e.clientX,y:e.clientY,on:false,cell:null}});
document.addEventListener('pointermove',e=>{const g=gDrag;if(!g)return;
  if(!g.on){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)return;gStart(g,e.clientX,e.clientY)}gMove(g,e.clientX,e.clientY)});
document.addEventListener('pointerup',()=>{const g=gDrag;gDrag=null;if(g&&g.on)gEnd(g)});
/* Doigt (téléphone, tablette) : appui long sur la barre, puis on glisse. Un glissement rapide fait défiler normalement. */
document.addEventListener('touchstart',e=>{const b=e.target.closest('.gb[data-drag]');if(!b||e.touches.length>1)return;const p=e.touches[0];
  const g={b,id:b.dataset.gt,x:p.clientX,y:p.clientY,on:false,cell:null};
  g.tm=setTimeout(()=>{gPress=g;gStart(g,g.x,g.y);gMove(g,g.x,g.y);if(navigator.vibrate)navigator.vibrate(15)},350);gPress={wait:g}},{passive:true});
document.addEventListener('touchmove',e=>{if(!gPress)return;const p=e.touches[0];
  if(gPress.wait){const g=gPress.wait;if(Math.hypot(p.clientX-g.x,p.clientY-g.y)>8){clearTimeout(g.tm);gPress=null}return}
  e.preventDefault();gMove(gPress,p.clientX,p.clientY)},{passive:false});
document.addEventListener('touchend',e=>{if(!gPress)return;if(gPress.wait){clearTimeout(gPress.wait.tm);gPress=null;return}
  const g=gPress;gPress=null;e.preventDefault();gEnd(g)},{passive:false});
document.addEventListener('touchcancel',()=>{if(!gPress)return;if(gPress.wait)clearTimeout(gPress.wait.tm);else{const g=gPress;g.cell=null;gEnd(g)}gPress=null});
document.addEventListener('contextmenu',e=>{if(e.target.closest('.gb[data-drag]'))e.preventDefault()});
document.addEventListener('click',e=>{if(gNoClick&&e.target.closest('.gb')){e.stopPropagation();e.preventDefault()}},true);
/* Clic sur une case vide (aujourd'hui ou après) : nouvelle tâche ce jour-là, pour cette personne / pièce. */
document.addEventListener('click',e=>{const c=e.target.closest('.gc');if(!c||!canWrite||c.dataset.gd<today())return;
  const pre={debut:c.dataset.gd>today()?c.dataset.gd:''};let K={};try{K=JSON.parse(c.dataset.gk)}catch(e){}for(const l in K)if(K[l])pre[l]=K[l];if(pre.qui==='Artisan'){pre.qui='';pre.art=true}openDlg(null,pre)});
function gRange(td,per){
  if(per===30){const d=D(td);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+gOff);const a=d.toISOString().slice(0,10);const e=new Date(d);e.setUTCMonth(e.getUTCMonth()+1);e.setUTCDate(0);return{a,n:e.getUTCDate()}}
  return{a:addD(td,gOff*per),n:per}} /* semaine et 2 semaines : à partir d'aujourd'hui */
function ganttHTML({td,per,P,W,dayItems,dayOthers,capD,ry,res:pl0,gauge,capP}){
  const {a,n}=gRange(td,per),ds=[...Array(n)].map((_,i)=>addD(a,i)),lv=['qui'],one='qui';
  const d0=D(a),d1=D(ds[n-1]);
  $('gLbl').textContent=per===30?MOIS[d0.getUTCMonth()].replace('.','')+' '+d0.getUTCFullYear():`${d0.getUTCDate()} ${MOIS[d0.getUTCMonth()]} – ${d1.getUTCDate()} ${MOIS[d1.getUTCMonth()]} ${d1.getUTCFullYear()}`;
  $('gPer').value=String(per);
    /* éléments par jour : prévus (aujourd'hui et après) + faits (le jour où ils ont été cochés) */
  const items=[];let tot=0;
  ds.forEach((d,i)=>{if(d>=td){for(const x of dayItems(d)){items.push({...x,i,done:false});tot+=x.h}for(const x of dayOthers(d))if(x.who!=='Artisan')items.push({...x,i,done:false,oth:true})}});
  for(const t of W)if(t.fait&&t.faitLe&&t.faitLe>=a&&t.faitLe<=ds[n-1]&&isWork(t)){const p=personOf(t);
    items.push({t,who:p?p.nom:'',h:num(t.hr)||mid(t),i:ds.indexOf(t.faitLe),done:true})}
  items.push(...sechItems(ds,W,pl0));metLeg(ds);
  /* lignes */
  /* une ligne par combinaison des niveaux de regroupement (ex. Personne › Pièce) */
  const vals=x=>lv.map(l=>gKey(x.t,l,x.who)),keyOf=x=>JSON.stringify(vals(x));
  const rowsM=new Map();for(const x of items)rowsM.set(keyOf(x),vals(x));
  if(one==='qui')for(const p of P)if(!rowsM.has(JSON.stringify([p.nom])))rowsM.set(JSON.stringify([p.nom]),[p.nom]);
  const rowsK=[...rowsM.keys()].sort((A,B)=>{const a=rowsM.get(A),b=rowsM.get(B);for(let i=0;i<lv.length;i++){const c=gSort(lv[i])(a[i],b[i]);if(c)return c}return 0});
  const M=per===30,cls=M?' m':per===14?' w2':'',livs=tasks.filter(a=>isAchat(a)&&!a.fait&&a.sa==='commande'&&a.liv);
  let h=`<div class="gh">${lv.map(l=>GBL[l]).join(' › ')}</div>`+ds.map((d,i)=>{const it=d>=td?dayItems(d):[],u=it.reduce((s,x)=>s+x.h,0),c=capD(d),dd=D(d);
    const lab=M?`${JOURS[wd(d)].slice(0,2)} ${dd.getUTCDate()}`:`${JOURS[wd(d)]} ${dd.getUTCDate()}`;
    const uo=d>=td?dayItems(d).filter(x=>x.who!=='Artisan').reduce((s,x)=>s+x.h,0):0,ot=d>=td?dayOthers(d).filter(x=>x.who!=='Artisan').reduce((s,x)=>s+x.h,0):0,lv2=livs.filter(a=>a.liv===d),inner=`<b>${lab}${lv2.length?`<span class="gliv" title="Livraison : ${esc(lv2.map(a=>a.titre).join(', '))}">${ic('achat')}</span>`:''}${metPluie(d)?`<span class="gplu" title="Pluie prévue">${ic('pluie')}</span>`:''}</b>${d>=td&&!M?`<small>${hh(uo)} sur ${hh(c)}</small>${ot?`<small class="goth">+ ${hh(ot)} ailleurs</small>`:''}${gauge(uo+ot,c)}`:''}`;
    return d>=td?`<button type="button" class="gh${d===td?' td':''}${selD===d?' sel':''}" data-day="${d}" title="${fmtJ(d)} : ${hh(uo)} prévues ici${ot?', '+hh(ot)+' sur tes autres chantiers':''}, sur ${hh(c)} possibles. Clique pour voir ce jour en détail.">${inner}</button>`
      :`<div class="gh${d===td?' td':''}" title="${d===td?'Aujourd’hui, ':''}${fmtJ(d)}">${inner}</div>`}).join('');
  $('gLeg').innerHTML=P.map(p=>`<span class="sw"><span class="mb" style="background:${colOf(p.nom)}"></span>${esc(p.nom)}</span>`).join('')
    +'<span class="sep"></span>'+(COACH_ON?'':'<span class="sw"><span class="mb late"></span>en retard</span>')+'<span class="sw"><span class="mb fix"></span>jour fixé</span><span class="sw"><span class="mb done"></span>déjà faite</span>'+(P.length>1?'<span class="sw"><span class="mb free"></span>personne n’est désigné</span>':'')+(actives().length>1?'<span class="sw"><span class="mb oth"></span>autre chantier</span>':'')+'<span class="sw" style="color:var(--amb)">'+ic('achat')+'<span style="color:var(--ink)">livraison prévue</span></span>'+(SECH_ON?'<span class="sw"><span class="mb sech"></span>ça sèche</span>':'');
  if(!rowsK.length)return $('gantt').innerHTML=h+'<div class="gempty">Rien à afficher sur cette période.</div>',$('gantt').className='gantt'+cls,$('gantt').style.setProperty('--n',n),tot;
  let row=2;
  for(const k of rowsK){
    /* barres : jours consécutifs d'une même tâche (et même état) fusionnés */
    const mine=items.filter(x=>keyOf(x)===k),by=new Map();
    for(const x of mine){const id=x.t.id+(x.done?'#f':x.sec?'#s':'');let o=by.get(id);if(!o){o={t:x.t,done:x.done,sec:!!x.sec,oth:!!x.oth,late:!!x.late,fix:!!x.fix,days:new Map(),who:new Map()};by.set(id,o)}
      o.days.set(x.i,(o.days.get(x.i)||0)+x.h);if(x.who)o.who.set(x.who,(o.who.get(x.who)||0)+x.h)}
    const segs=[];
    for(const o of by.values()){const is=[...o.days.keys()].sort((x,y)=>x-y);let s0=is[0],p=is[0];
      const push=(s,e)=>{let hs=0;for(let i=s;i<=e;i++)hs+=o.days.get(i)||0;segs.push({...o,s,e,h:hs})};
      for(const i of is.slice(1)){if(i!==p+1){push(s0,p);s0=i}p=i}push(s0,p)}
    segs.sort((x,y)=>x.s-y.s||y.e-x.e);
    const lanes=[];for(const sg of segs){let l=lanes.findIndex(e=>e<sg.s);if(l<0){l=lanes.length;lanes.push(-1)}lanes[l]=sg.e;sg.l=l}
    const L=lanes.length+1; /* une sous-ligne vide en bas : place pour cliquer et déposer */
    const kv=rowsM.get(k),lbl=kv.map((x,i)=>`<span class="glv">${gLbl(lv[i],x)}</span>`).join(''),qi=lv.indexOf('qui'),rowWho=qi>=0?kv[qi]:'';
    const dk=JSON.stringify(Object.fromEntries(lv.map((l,i)=>[l,kv[i]])));
    const hRow=mine.filter(x=>!x.done&&!x.oth).reduce((s,x)=>s+x.h,0),hOth=mine.filter(x=>x.oth).reduce((s,x)=>s+x.h,0);
    const pp=one==='qui'&&rowWho?P.find(p=>p.nom===rowWho):null,capRow=pp?ds.filter(d=>d>=td).reduce((s,d)=>s+capP(pp,d),0):0;
    const wkRow=pp?[0,1,2,3,4,5,6].reduce((s,i)=>s+capOf(pp,addD(td,i)),0):0;
    h+=`<div class="gl" style="grid-row:${row}/span ${L}">${lbl}<small>${hh(hRow)} prévues${hOth?` ici · ${hh(hOth)} ailleurs`:''}${capRow?` / ${hh(capRow)}`:''}</small>${pp&&canWrite?`<button type="button" class="lk glh" data-gopers="${esc(pp.nom)}" title="Voir ou changer les heures de ${esc(pp.nom)}">${ic('edit')} ${hh(wkRow)} par semaine</button>`:''}</div>`;
    /* fonds de cases (une par jour, sur toute la hauteur de la ligne) */
    h+=ds.map((d,i)=>`<div class="gc${d<td?' past':d===td?' td':wd(d)>4?' we':''}" data-gd="${d}" data-gk="${esc(dk)}" style="grid-column:${i+2};grid-row:${row}/span ${L}"${d>=td&&canWrite?` title="Clique pour ajouter une tâche ici"`:''}></div>`).join('');
    for(const sg of segs){if(sg.oth){const pn=(projects.find(p=>p.id===sg.t.projet)||{}).nom||'';
        h+=`<button type="button" class="gb oth" data-popen="${esc(sg.t.projet)}" style="grid-row:${row+sg.l};grid-column:${sg.s+2}/${sg.e+3}" title="Autre chantier : ${esc(pn)} · ${esc(sg.t.titre)} · ${hh(sg.h)} — clique pour ouvrir ce chantier">${esc(pn)} · ${esc(sg.t.titre)}</button>`;continue}
      if(sg.sec){h+=`<button type="button" class="gb sech" data-ed="${esc(sg.t.id)}" style="grid-row:${row+sg.l};grid-column:${sg.s+2}/${sg.e+3}" title="« ${esc(sg.t.titre)} » sèche jusqu’au ${fmtJ(sechFin(sg.t,pl0.get(sg.t.id)))}">${ic('seche')} sèche<span class="gbp"> · ${esc(sg.t.titre)}</span></button>`;continue}
      const col=sg.done?'#9a978f':colOf(qi>=0?rowWho:([...sg.who.keys()][0]||''));
      const sub=[lv.includes('piece')?'':sg.t.piece,qi>=0?'':[...sg.who.entries()].map(([w,x])=>`${w.slice(0,2)} ${hh(x)}`).join(' · ')].filter(Boolean).join(' · ');
      const free=P.length>1&&!sg.done&&!personOf(sg.t)&&!sg.t.art; /* seul sur le projet : rien à attribuer */
      h+=`<button type="button" class="gb${sg.done?' done':sg.late?' late':sg.fix?' fix':''}${free?' free':''}" data-ed="${esc(sg.t.id)}" data-gt="${esc(sg.t.id)}"${free&&canWrite?` data-free="${esc(rowWho)}"`:''}${sg.done||!canWrite?'':' data-drag="1"'} style="grid-row:${row+sg.l};grid-column:${sg.s+2}/${sg.e+3};background:${col}" title="${esc(sg.t.titre)} · ${esc(sg.t.piece)} · ${hh(sg.h)}${sub?' · '+esc(sub):''}${sg.done?' · faite':sg.late?' · en retard':sg.fix?' · jour fixé':''}${free?` · personne n’est désigné, placée par HomeSoon chez ${esc(rowWho)} — clique pour l’attribuer`:''}${sg.done||!canWrite?'':' — glisse pour déplacer (appui long sur téléphone)'}">${esc(sg.t.titre)}${lv.includes('piece')?'':`<span class="gbp"> · ${esc(sg.t.piece)}</span>`}</button>`}
    h+=`<div class="gsp" style="grid-row:${row+L-1};grid-column:2"></div>`;
    row+=L;
  }
  const el=$('gantt');el.className='gantt'+cls;el.style.setProperty('--n',n);el.innerHTML=h;
  return tot;
}

/* Budget mois par mois : quand chaque achat (et chaque artisan) sera payé, d'après l'argent de côté, les rentrées
   mensuelles et le moment où les travaux en ont besoin. Rien n'est enregistré : c'est un calcul. */
function moisHTML(){const p=curProj();if(!p)return'';const td=today(),T=tasks.filter(t=>(isAchat(t)||t.art)),sansPrix=T.filter(t=>!t.fait&&t.sa!=='recu'&&!(num(t.pe)>0)&&!(num(t.pp)>0)).length;
  const np=sansPrix?`<p class="mnp">${sansPrix} achat${sansPrix>1?'s':''} sans prix ${sansPrix>1?'ne sont':'n’est'} pas compté${sansPrix>1?'s':''} : ${sansPrix>1?'ils ne seront':'il ne sera'} jamais décalé${sansPrix>1?'s':''} faute d’argent. ${canWrite?'<button type="button" class="ib" data-prix="*sans">'+ic('prix')+'Ajouter des prix</button>':''}</p>`:'';
  if(!argentOn(p))return`<div class="h3">Mois par mois</div><div class="sai mset">${mascot('reflechit',false)}<div class="mtx"><p><b>Je ne sais pas encore combien vous pouvez dépenser.</b> Sans ça, je mets chaque achat au moment où les travaux en ont besoin, même si l’argent n’est pas là.</p>${canWrite?`<div class="mfl"><label>De côté aujourd’hui<span><input id="mArg" type="number" min="0" step="50" inputmode="decimal" placeholder="0"> €</span></label><label>Mis de côté chaque mois<span><input id="mRent" type="number" min="0" step="50" inputmode="decimal" placeholder="ex. 250"> €</span></label><button type="button" class="pri" data-msave>Étaler mes achats</button></div>`:''}</div></div>${np}`;
  const F=fonds(),base=F&&F.base,need=t=>{const r=base&&base.res.get(t.id);return r&&r.start||''};
  const L=[];for(const t of T){if(t.fait&&!t.art)continue;if(t.art&&t.fait)continue;if(t.sa==='recu'||num(t.pp)>0||!(num(t.pe)>0))continue;
    const f=F&&F.map.get(t.id);let d;
    if(t.sa==='commande')d=td;else if(f&&f.manque)d='';else{const n=t.art?need(t):cmdAvant(t);d=[f&&f.d||td,n||td].sort().pop();if(d<td)d=td}
    L.push({t,d,amt:num(t.pe)})}
  const mk=d=>d.slice(0,7),months=new Map();for(const x of L.filter(x=>x.d).sort((a,b)=>a.d.localeCompare(b.d))){const k=mk(x.d);if(!months.has(k))months.set(k,[]);months.get(k).push(x)}
  const sans=L.filter(x=>!x.d),dep=num(p.argent),mo=num(p.rentree),mNom=k=>new Date(k+'-15T12:00:00').toLocaleDateString('fr-BE',{month:'long',year:k.slice(0,4)===td.slice(0,4)?undefined:'numeric'});
  const card=(k,l)=>{const tot=l.reduce((s,x)=>s+x.amt,0);return`<div class="mcard${k===mk(td)?' now':''}"><div class="mh"><b>${esc(mNom(k).replace(/^./,m=>m.toUpperCase()))}</b><span>${eur(tot)}</span></div><ul>${l.slice(0,5).map(x=>`<li><button type="button" data-ed="${esc(x.t.id)}"><span>${x.t.art?ic('tool'):ic('achat')}<span class="mt">${esc(x.t.titre.replace(/^(acheter|achat)\s+/i,'').replace(/^./,m=>m.toUpperCase()))}${x.t.piece?`<small>${esc(x.t.piece)}</small>`:''}</span></span><em>${eur(x.amt)}</em></button></li>`).join('')}${l.length>5?`<li class="more">+ ${l.length-5} autre${l.length>6?'s':''}</li>`:''}</ul></div>`};
  const ks=[...months.keys()],man=(F&&F.by[p.id]||{}).manque||0;
  return`<div class="h3">Mois par mois <small class="h3s">${dep?eur(dep)+' de côté':'rien de côté'}${mo?' · + '+eur(mo)+' par mois':''} ${canWrite?'<button type="button" class="ib" data-mchg>'+ic('edit')+'Changer</button>':''}</small></div>
  <div class="mois">${ks.slice(0,6).map(k=>card(k,months.get(k))).join('')}${ks.length>6?`<div class="mcard more"><div class="mh"><b>Ensuite</b><span>${eur(ks.slice(6).reduce((s,k)=>s+months.get(k).reduce((a,x)=>a+x.amt,0),0))}</span></div><p>jusqu’en ${esc(mNom(ks[ks.length-1]))}</p></div>`:''}${sans.length?`<div class="mcard manque"><div class="mh"><b>Pas encore financé</b><span>${eur(sans.reduce((s,x)=>s+x.amt,0))}</span></div><p>Il manque ${eur(man)} : sans rentrées chaque mois, ces achats attendent.</p></div>`:''}</div>${ks.length||sans.length?'':'<p class="mnp">Rien à payer pour l’instant.</p>'}${np}`}
function renderAchats(rs){
  /* achats + travaux confiés à un artisan (leur coût fait partie du budget) */
  const items=tasks.filter(t=>isAchat(t)||t.art),td=today(),isDone=t=>t.art?!!t.fait:t.sa==='recu';
  $('vAchats').classList.toggle('vide',!items.length);
  const B=budgetOf(cur),paid=B.paid,aPayer=B.prob-paid;
  const plafond=num((curProj()||{}).plafond);
  if(document.activeElement!==$('plafond'))$('plafond').value=plafond||'';
  $('kEst').textContent=eur(B.prob);$('kEstS').textContent=B.imp?`dont ${eur(B.imp)} d’imprévus (${B.marge} %)`:'';$('kPay').textContent=eur(paid);
  if(plafond){const m=plafond-B.prob;$('kMargeL').textContent=m>=0?'Marge sous le plafond':'Dépassement probable';$('kMarge').textContent=eur(Math.abs(m));$('kMarge').className=m>=0?'pos':'neg'}
  else{$('kMargeL').textContent='Reste à payer';$('kMarge').textContent=eur(aPayer);$('kMarge').className=''}
  {const so=aSortir(cur),tot=so.reduce((s,x)=>s+x.amt,0);$('kSortir').hidden=!so.length;if(typeof prmBudget==='function')prmBudget();
   const quand=x=>x.t.art?'artisan · '+fmtJ(x.d).replace(/^\S+ /,''):x.t.sa==='commande'?'livré '+fmtJ(x.d).replace(/^\S+ /,''):x.d<td?(COACH_ON?'dès que possible':'en retard, dès que possible'):x.d===td?'à commander aujourd’hui':'à commander avant le '+fmtJ(x.d).replace(/^\S+ /,'');
   const ouvert=$('kSortir').classList.contains('open');
   $('kSortir').innerHTML=`<div class="sai">${mascot('reflechit',false)}<p><b>${eur(tot)}</b> à dépenser ces 30 prochains jours, pour ${so.length} achat${so.length>1?'s':''}.</p><div class="sab"><button type="button" data-sortir>${ic('liste')}${ouvert?'Masquer':'Voir le détail'}</button></div></div>`
     +(ouvert?`<ul class="solist">${so.map(x=>`<li><button type="button" data-ed="${esc(x.t.id)}"><span class="st">${esc(x.t.titre)}<small>${x.t.piece?esc(x.t.piece):''}</small></span><span class="sw${x.d<=td&&!x.t.art&&x.t.sa!=='commande'?' now':''}">${quand(x)}</span><b>${eur(x.amt)}</b></button></li>`).join('')}</ul>`:'')}
  $('kMois').innerHTML=moisHTML();
  const noPrice=items.filter(t=>!prevu(t)).length,rn=rs.map(x=>x.n),BR=[...B.rooms].sort((a,b)=>(rn.indexOf(a.n)+1||999)-(rn.indexOf(b.n)+1||999));
  $('tRooms').innerHTML=BR.map(r=>{const np=r.it.filter(t=>!prevu(t)).length;
    return`<tr data-prix="${esc(r.n)}" tabindex="${canWrite?0:-1}"><td>${esc(r.n)}${np?` <small class="np">${np} sans prix</small>`:''}<span class="edt">${canWrite?ic('prix')+'Mettre les prix':''}</span></td>
      <td>${canWrite?`<input class="env" type="number" min="0" step="100" inputmode="decimal" data-env="${esc(r.n)}" value="${r.env||''}" placeholder="—" aria-label="Enveloppe pour ${esc(r.n)}">`:r.env?eur(r.env):'—'}</td><td>${eur(r.est)}</td><td>${eur(r.paid)}</td><td>${eur(r.base-r.paid)}</td></tr>`}).join('');
  const sum=k=>B.rooms.reduce((s,r)=>s+r[k],0);
  $('tFoot').innerHTML=`<tr><td>Total${noPrice?` <button type="button" class="ib np2" data-prix="*sans">${ic('prix')}${noPrice} ligne${noPrice>1?'s':''} sans prix</button>`:''}</td><td>${sum('env')?eur(sum('env')):''}</td><td>${eur(sum('est'))}</td><td>${eur(paid)}</td><td>${eur(B.base-paid)}</td></tr>`
    +(items.some(t=>t.art)?(()=>{const a=items.filter(t=>t.art),e=a.reduce((s,t)=>s+num(t.pe),0),p=a.reduce((s,t)=>s+num(t.pp),0);return`<tr class="sub"><td>dont artisans</td><td></td><td>${eur(e)}</td><td>${eur(p)}</td><td>${eur(a.reduce((s,t)=>s+(num(t.pp)?0:num(t.pe)),0))}</td></tr>`})():'')
    +(B.imp?`<tr class="sub"><td>Imprévus (${B.marge} %)</td><td></td><td></td><td></td><td>${eur(B.imp)}</td></tr><tr><td>Budget probable</td><td></td><td></td><td>${eur(paid)}</td><td>${eur(aPayer)}</td></tr>`:'');
  const q=st.aq.toLowerCase();
  const vis=items.filter(t=>(st.a==='all'||(st.a==='recu')===isDone(t))&&(!q||[t.titre,t.mag,t.piece,t.note].join(' ').toLowerCase().includes(q)));
  const groups=new Map();
  for(const t of vis){const k=st.g==='mag'?(t.mag||'Magasin à définir'):t.piece;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)}
  const ro=rs.map(x=>x.n),keys=[...groups.keys()].sort((a,b)=>st.g==='mag'?(a==='Magasin à définir')-(b==='Magasin à définir')||a.localeCompare(b):ro.indexOf(a)-ro.indexOf(b));
  $('shop').innerHTML=keys.map(k=>{const l=groups.get(k);const s=l.reduce((a,t)=>a+prevu(t),0);
    const na=l.filter(t=>!t.art).length,nr=l.length-na;
    return`<div class="shop"><h4>${esc(k)}<span>${[na?`${na} achat${na>1?'s':''}`:'',nr?`${nr} artisan${nr>1?'s':''}`:''].filter(Boolean).join(' · ')}${s?' · '+eur(s):''}</span></h4>`+l.map(t=>{
      const late=t.sa==='commande'&&t.liv&&t.liv<td;
      const sub=[st.g==='mag'?t.piece:(t.mag||''),!t.art&&!t.sa&&!t.fait?cmdTxt(t):'',!t.art&&t.sa==='commande'&&t.liv?(late?'livraison en retard ('+fmtD(t.liv)+')':'livraison prévue '+fmtD(t.liv)):''].filter(Boolean);
      const px=num(t.pp)?`${num(t.pe)&&num(t.pe)!==num(t.pp)?`<s>${eur(num(t.pe))}</s> `:''}<b>${eur(num(t.pp))}</b><br><small>payé</small>`:num(t.pe)?(typeof dvOk==='function'&&dvOk(t)&&num(dvOk(t).p)===num(t.pe)?`${eur(num(t.pe))}<br><small>devis choisi</small>`:`≈ ${eur(num(t.pe))}<br><small>estimé</small>`):canWrite?`<button type="button" class="ib" data-ed="${esc(t.id)}">${ic('prix')}Mettre un prix</button>`:'<small>pas de prix</small>';
      const deb=tasks.filter(x=>!x.fait&&needs(x,t.id));
      return`<div class="it row${t.art?'':tkCl(t)}">${t.art?'':tkTal(t)}<div>${t.art?`<span class="ach art">${ic('tool')}Artisan</span> `:''}${ttl(t)}<div class="meta">${st.g==='mag'?chipP(t.piece):''}${sub.slice(st.g==='mag'?1:0).map((x,i)=>`<span class="${late&&x.startsWith('livraison en retard')?'late':''}">${esc(x)}</span>`).join('')}</div>${deb.length&&!t.fait&&t.sa!=='recu'?`<div class="lnkl lock">${ic('lock')}pour ${deb.map(chipT).join('')}</div>`:''}</div><div class="px">${px}</div>`+
      (t.art?`<div class="meta">${t.fait?'travail fait':'travail à faire'}</div>${canWrite&&typeof dvAttend==='function'&&dvAttend(t)?`<div><button type="button" class="ib" data-dvopen="${esc(t.id)}">${ic('liste')}${dvL(t).length>1?'Choisir un devis ('+dvL(t).length+')':'Voir le devis'}</button></div>`:''}`:canWrite?`<div class="st3" role="group" aria-label="Statut de ${esc(t.titre)}">${Object.entries(ST).map(([v,l])=>`<button data-sa="${v}" data-v="${v}" data-id="${esc(t.id)}" aria-pressed="${(t.sa||'')===v}">${ic({commande:'camion',recu:'boite'}[v]||'achat')}${l}</button>`).join('')}</div>`:`<div class="meta">${ST[t.sa||'']}</div>`)+`</div>`}).join('')+`</div>`}).join('')||`<p class="empty">${items.length?'Aucun achat ne correspond.':'Aucun achat pour l’instant. Clique sur « + Nouvel achat » en haut pour noter le premier.'}</p>`;
}

let xact=null;
/* Fenêtre de confirmation : renvoie true si on a cliqué sur le bouton principal. */
function confirmer(titre,msg,ok){return new Promise(res=>{const d=$('cDlg');$('cT').textContent=titre;$('cM').textContent=msg;$('cOk').textContent=ok;
  d.returnValue='';d.addEventListener('close',()=>res(d.returnValue==='ok'),{once:true});d.showModal();$('cNo').focus()})}
function toast(msg,fn,x,y){$('toastT').textContent=msg;undo=fn;$('toastB').hidden=!fn;xact=x?x.fn:null;$('toastX').hidden=!x;if(x)$('toastX').textContent=x.label;yact=y?y.fn:null;$('toastY').hidden=!y;if(y)$('toastY').textContent=y.label;$('toast').classList.add('on');armToast()}
const armToast=()=>{clearTimeout(tmr);tmr=setTimeout(()=>$('toast').classList.remove('on'),12000)};
for(const ev of['pointerenter','focusin'])$('toast').addEventListener(ev,()=>clearTimeout(tmr));
for(const ev of['pointerleave','focusout'])$('toast').addEventListener(ev,armToast);

