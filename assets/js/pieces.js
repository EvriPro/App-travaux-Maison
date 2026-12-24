/* HomeSoon — Pièces : tâches et achats d’une pièce, groupés par étape.
   Fichier 6 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Pièces ---------- */
let pieceOpen='';
function piecesHTML(){
  if(pieceOpen&&!rooms().some(x=>x.n===pieceOpen))pieceOpen='';
  $('addBtn').textContent=pieceOpen?'+ Nouvelle tâche':'+ Nouvelle pièce';
  const pl=plan(cur),td=today();
  if(pieceOpen){const x=rooms().find(r=>r.n===pieceOpen),rem=x.list.filter(t=>!t.fait),f=finOf(pl,rem.filter(t=>t.cat!=='Achat'));
    return`<div class="ptop"><button type="button" class="ib" data-piece="">${ic('retour')}Toutes les pièces</button></div>
      <div class="rh"><h2><span class="pcic">${icP(x.n)}</span>${esc(x.n)}</h2><span>${rem.length?`${rem.length} à faire · reste ${fmtH(rem.reduce((s,t)=>s+num(t.min),0),rem.reduce((s,t)=>s+num(t.max),0))}${f.e?(f.att?' · prêt fini vers le ':' · prête vers le ')+fmtJ(f.e):''}${f.att?` · ${f.att} en attente d’un achat`:''}`:'terminée'}</span></div>`+mesHTML(x.n)+listHTML(x.n)}
  const rs=rooms();
  return`<p class="pint">Chaque pièce rassemble ses tâches et ses achats, dans l’ordre où les faire.</p><div class="pgrid2">`+rs.map(x=>{
    const w=x.list.filter(t=>t.cat!=='Achat'),rem=w.filter(t=>!t.fait),tot=w.reduce((a,t)=>a+(mid(t)||2),0),pc=tot?Math.round(w.filter(t=>t.fait).reduce((a,t)=>a+(mid(t)||2),0)/tot*100):0;
    const ac=x.list.filter(t=>isAchat(t)&&!t.fait&&t.sa!=='recu'&&!t.sa).length,lt=rem.filter(t=>t.date&&t.date<td).length,f=finOf(pl,rem);
    return`<button type="button" class="pcard" data-piece="${esc(x.n)}"><span class="pcn"><span class="pcic">${icP(x.n)}</span><b>${esc(x.n)}</b></span>
      <span class="mini" role="img" aria-label="${pc} % fait"><i style="width:${pc}%"></i></span>
      <span class="pl1">${rem.length?`${pc?pc+' % fait · ':''}${rem.length} tâche${rem.length>1?'s':''} à faire · ${fmtH(rem.reduce((s,t)=>s+num(t.min),0),rem.reduce((s,t)=>s+num(t.max),0))}`:w.length?'Terminée':'Pas encore de tâche'}</span>
      <span class="pl2">${f.e?'prête vers le '+fmtJ(f.e):''}${ac?`<em class="amb">${ac} achat${ac>1?'s':''} à commander</em>`:''}${lt?`<em class="red">${lt} en retard</em>`:''}</span></button>`}).join('')
    +(canWrite?`<button type="button" class="pcard add2" data-newroom>+ Ajouter une pièce<small>avec une liste de tâches toute prête</small></button>`:'')+'</div>';
}

/* Devine pour quelle tâche est un achat : mots du titre en commun (« Acheter les plinthes » → « Poser les plinthes »). */
const MOTS_VIDES=new Set(['acheter','achat','commander','les','le','la','l','des','de','du','d','un','une','et','pour','a','au','aux','en','sur','avec']);
const motsDe=x=>norm(x).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!MOTS_VIDES.has(w)).map(w=>w.slice(0,6));
function guessTache(a,list){const m=new Set(motsDe(a.titre));let best=null,bs=0;for(const t of list){const sc=motsDe(t.titre).filter(w=>m.has(w)).length;if(sc>bs){bs=sc;best=t}}return best}
/* ---------- Tâches et achats d'une pièce, groupés par étape ---------- */
let lEdit='',qaFocus='';
const durTxt=t=>t.txt||(num(t.max)?fmtH(num(t.min),num(t.max)):'');
function listHTML(room){
  const td=today(),vis=all.filter(t=>t.projet===cur&&t.piece===room);
  if(!vis.length)return'';
  /* Un achat nécessaire à une tâche de la pièce s'affiche sur la ligne de cette tâche (pastille chariot),
     pas comme une ligne à part. Les autres achats (outillage…) restent des lignes, en fin de pièce. */
  const lie=new Set(vis.filter(t=>t.cat!=='Achat').flatMap(besoins));
  const gk=t=>t.cat==='Achat'?-2:etapeOf(t);
  const cmp=(a,b)=>(!!a.fait-!!b.fait)||num(a.ordre)-num(b.ordre);
  const four=a=>{const ok=a.fait||a.sa==='recu',cmd=!ok&&a.sa==='commande',urg=!ok&&!cmd&&cmdUrg(a),st=ok?'reçu':cmd?(a.liv?'livré le '+fmtJ(a.liv):'commandé'):cmdTxt(a)||'à commander',n=ok?3:cmd?2:1;
    return`<button type="button" class="pa ${ok?'ok':cmd?'cmd':urg?'urg':'todo'}" data-ed="${esc(a.id)}" title="Ouvrir la fourniture"><span class="pai">${ok?'✓':ic('achat')}</span><span class="pat">${esc(a.titre.replace(/^(acheter|achat)\s+/i,'').replace(/^./,m=>m.toUpperCase()))}<small>${esc(st)}</small></span><span class="pst" aria-hidden="true"><i class="${n>=1?'on':''}"></i><i class="${n>=2?'on':''}"></i><i class="${n>=3?'on':''}"></i></span></button>`};
  const line=t=>{const late=!t.fait&&t.date&&t.date<td,p=personOf(t),dur=durTxt(t);
    const fs=t.cat==='Achat'?[]:besoins(t).map(id=>all.find(x=>x.id===id)).filter(Boolean);
    const fok=fs.length&&fs.every(a=>a.fait||a.sa==='recu');
    const nOk=fs.filter(a=>a.fait||a.sa==='recu').length;
    const wait=fs.length?`<div class="kit ${fok?'ok':'wait'}"><div class="kith">${ic(fok?'unlock':'lock')}<b>${fok?'Tout est là, tu peux commencer':'Il te faut avant'}</b><span class="kbr" aria-hidden="true"><i style="width:${Math.round(nOk/fs.length*100)}%"></i></span><span class="kn">${nOk}/${fs.length} reçu${nOk>1?'s':''}</span></div><div class="kitl">${fs.map(four).join('')}${canWrite&&!t.fait?`<button type="button" class="addf" data-addf="${esc(t.id)}" title="Ajouter une fourniture à acheter pour cette tâche">${ic('plus')}Autre achat</button>`:''}</div></div>`:'';
    const qui=t.art?`${ic('tool')} Artisan`:p?`${badge(p.nom)} ${esc(p.nom)}`:t.qui?esc(t.qui):`<span class="ph">${ic('homie')}Qui ?</span>`;
    const dCell=lEdit===t.id?`<input class="ldin" data-ldin="${esc(t.id)}" value="${esc(num(t.max)?(num(t.min)===num(t.max)?num(t.min):num(t.min)+'-'+num(t.max)):'')}" placeholder="ex. 3 ou 2-4" aria-label="Durée en heures">`
      :`<button type="button" class="ld" data-ld="${esc(t.id)}" ${canWrite?'':'disabled'} title="Modifier la durée">${dur?esc(dur):`<span class="ph">${ic('clock')}Durée ?</span>`}</button>`;
    return`<div class="lr row${t.fait?' done':''}${fs.length&&!fok&&!t.fait?' attend':''}" data-id="${esc(t.id)}">
      <span></span>
      <button class="ck" data-ck="${esc(t.id)}" aria-pressed="${!!t.fait}" aria-label="${t.fait?'Marquer à faire':'Marquer fait'} : ${esc(t.titre)}" ${canWrite?'':'disabled'}><span></span></button>
      ${canWrite?`<span class="hdl" data-hdl="${esc(t.id)}" title="Glisser pour changer l’ordre (le planning suit cet ordre)" aria-hidden="true">⋮⋮</span>`:'<span></span>'}
      <div class="lt"><div class="ltt">${t.cat==='Achat'?`<span class="ach">${ic('achat')}Achat</span>`:''}${ttl(t)}${(t.photos||[]).length?`<button type="button" class="phn" data-phopen="${esc(t.id)}|${esc(t.photos[t.photos.length-1].p)}" title="Voir les photos">${ic('photo')} ${t.photos.length}</button>`:''}</div>${t.cat==='Achat'&&!t.fait?(()=>{const deb=all.filter(x=>!x.fait&&needs(x,t.id));return`<small class="lnkl">${t.sa==='commande'?'commandé'+(t.liv?', livré le '+esc(fmtJ(t.liv)):''):cmdTxt(t)||'à commander'}${deb.length?` · nécessaire pour ${deb.map(x=>chipT(x)+(x.piece!==room?' '+chipP(x.piece):'')).join(' ')}`:''}</small>`})():''}</div>
      <button type="button" class="lq" data-lq="${esc(t.id)}" ${canWrite?'':'disabled'} title="Changer qui s’en occupe">${qui}</button>
      ${dCell}
      <span class="ldt${late?' late':''}">${late?'en retard · ':''}${t.date&&!t.fait?esc(fmtD(t.date)):''}</span></div>${wait?`<div class="kitw${t.fait?' done':''}">${wait}</div>`:''}`};
  const travaux=vis.filter(t=>t.cat!=='Achat'&&!t.fait);
  const relie=a=>{if(a.cat!=='Achat'||a.fait||a.sa==='recu'||!canWrite||!travaux.length)return'';const g=guessTache(a,travaux);
    return`<div class="relie">${ic('achat')}<span>Pour quel travail ?</span>${g?`<button type="button" class="ib" data-relie="${esc(a.id)}|${esc(g.id)}">${ic('ok')}Pour « ${esc(g.titre)} »</button>`:''}<button type="button" class="ib" data-relmenu="${esc(a.id)}">${ic('liste')}${g?'Un autre…':'Choisir'}</button></div>`};
  const pl=plan(cur),groups=new Map();
  const phs=vis.flatMap(t=>(t.photos||[]).map(p=>({t,p}))).sort((a,b)=>(b.p.d||'').localeCompare(a.p.d||'')||b.p.p.localeCompare(a.p.p));
  const strip=phs.length?`<div class="phstrip"><span class="phsl">📷 ${phs.length} photo${phs.length>1?'s':''}</span>${phs.slice(0,10).map(({t,p})=>`<button type="button" class="phx" data-phopen="${esc(t.id)}|${esc(p.p)}" title="${esc(t.titre)} · ${esc(fmtJ(p.d))}"><img data-ph="${esc(p.p)}" alt="${esc(t.titre)}" loading="lazy"></button>`).join('')}</div>`:'';
    for(const t of vis){if(t.cat==='Achat'&&lie.has(t.id))continue;const k=gk(t);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)}
    const ks=[...groups.keys()].sort((a,b)=>(a<0)-(b<0)||(a===-2)-(b===-2)||a-b);let n=0;
    const qa=canWrite?`<div class="lr qa"><label class="qal">${ic('plus')}<input class="qadd" data-qadd="${esc(JSON.stringify({piece:room,qui:'',cat:''}))}" placeholder="Ajouter une tâche dans ${esc(room)}…" title="L’étape est devinée d’après le titre"></label></div>`:'';
    return strip+ks.map(k=>{const l=groups.get(k),w=l.filter(t=>t.cat!=='Achat'),rem=w.filter(t=>!t.fait);let end='';for(const t of rem){const r=pl.res.get(t.id);if(r&&r.end>end)end=r.end}
      const info=w.length?(rem.length?`${rem.length} à faire${rem.some(t=>num(t.max))?' · '+fmtH(rem.reduce((s,t)=>s+num(t.min),0),rem.reduce((s,t)=>s+num(t.max),0)):''}${rem.some(t=>!num(t.max))?` · ${rem.filter(t=>!num(t.max)).length} à estimer`:''}${end?' · finie vers le '+fmtJ(end):''}`:'terminée'):'';
      return`<div class="rh2 etp">${k>=0?`<span class="etn">${++n}</span>`:''}<h3>${k>=0?esc(etapeNom(k)):k===-2?'À acheter pour la pièce':'Sans étape'}</h3><span>${k===-1?'gardent leur place dans l’ordre · ':k===-2?'dis pour quel travail : HomeSoon saura quand le commander · ':''}${info}</span></div><div class="lgrp">${l.sort(cmp).map(t=>line(t)+(k===-2?relie(t):'')).join('')}</div>`}).join('')+qa
}
/* menu « Qui » sous la case cliquée */
function quiMenu(btn,ids,done){const m=ouvreMenu(btn,people().map(p=>`<button type="button" data-mq="${esc(p.nom)}">${badge(p.nom)} ${esc(p.nom)}</button>`).join('')+`<button type="button" data-mq="__art">${ic('tool')} Un artisan</button><button type="button" data-mq="">N’importe qui (HomeSoon répartit)</button>`);
  m.addEventListener('click',e=>{const b=e.target.closest('[data-mq]');if(!b)return;closeMenus();done(b.dataset.mq)})}
function closeMenus(){const m=$('lMenu');if(m)m.remove()}
/* petit menu (#lMenu) ouvert sous le bouton btn, sans dépasser de l'écran */
function ouvreMenu(btn,html){closeMenus();const m=document.createElement('div');m.className='lmenu';m.id='lMenu';m.innerHTML=html;
  document.body.appendChild(m);const r=btn.getBoundingClientRect();m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';return m}
addEventListener('scroll',closeMenus,{passive:true});
document.addEventListener('click',e=>{if(!e.target.closest('#lMenu,[data-lq],[data-free],[data-relmenu]'))closeMenus()});
$('list').addEventListener('click',e=>{const b=e.target.closest('button,input');if(!b)return;
  if(b.dataset.lq){const t=all.find(x=>x.id===b.dataset.lq);if(t)quiMenu(b,[t.id],q=>{const art=q==='__art';if(art===!!t.art&&norm(art?'':q)===norm(t.qui))return;
    change(t,{qui:art?'':q,art},art?`« ${t.titre} » : confiée à un artisan`:q?`« ${t.titre} » : ${q}`:`« ${t.titre} » : n’importe qui`)})}
  else if(b.dataset.ld){lEdit=b.dataset.ld;render()}});
/* durée modifiée sur place : « 3 », « 2-4 », « 2 à 4 » */
function saveDur(i){const t=all.find(x=>x.id===i.dataset.ldin);lEdit='';if(!t){render();return}
  const m=i.value.replace(',','.').match(/(\d+(?:\.\d+)?)\s*(?:-|–|à|a)?\s*(\d+(?:\.\d+)?)?/);
  if(!i.value.trim()){render();return}if(!m){toast('Durée non comprise : écris par exemple 3 ou 2-4');render();return}
  let mn=+m[1],mx=m[2]?+m[2]:mn;if(mx<mn)[mn,mx]=[mx,mn];
  if(mn===num(t.min)&&mx===num(t.max)){render();return}
  change(t,{min:mn,max:mx,txt:''},`« ${t.titre} » : ${fmtH(mn,mx)}`)}
$('list').addEventListener('keydown',e=>{const i=e.target;
  if(i.classList.contains('ldin')){if(e.key==='Enter'){e.preventDefault();saveDur(i)}else if(e.key==='Escape'){lEdit='';render()}}
  else if(i.classList.contains('qadd')&&e.key==='Enter'){e.preventDefault();const titre=i.value.trim();if(!titre)return;let P={};try{P=JSON.parse(i.dataset.qadd)}catch(x){}
    const same=tasks.filter(x=>x.piece===P.piece),po=same.length?num(same[0].pieceOrdre):Math.max(0,...tasks.map(x=>num(x.pieceOrdre)))+1;
    const gc=P.cat||guessCat(titre),ge=etapeOf({cat:gc});
    const d={projet:cur,piece:P.piece,pieceOrdre:po,titre,cat:gc,min:0,max:0,qui:P.qui||'',date:'',debut:'',note:'',hr:0,attend:'',mag:'',sa:'',pe:0,pp:0,liv:'',fait:false,faitLe:'',ordre:Math.max(0,...same.map(x=>num(x.ordre)))+1};
    const id=newId('t');all.push({id,...d});qaFocus=i.dataset.qadd;render();write(id,d).then(ok=>{if(ok)toast(`« ${titre} » ajoutée${ge>=0?` à l’étape ${etapeNom(ge)}`:''} — clique sur « Durée ? » pour la planifier`)})}});
$('list').addEventListener('focusout',e=>{if(e.target.classList.contains('ldin')&&lEdit)saveDur(e.target)});
/* glisser la poignée ⋮⋮ pour changer l'ordre dans une pièce */
let lDrag=null;
$('list').addEventListener('pointerdown',e=>{const h=e.target.closest('[data-hdl]');if(!h)return;e.preventDefault();const row=h.closest('.lr'),grp=row.parentElement;
  lDrag={id:h.dataset.hdl,row,grp,ph:null,kw:row.nextElementSibling&&row.nextElementSibling.classList.contains('kitw')?row.nextElementSibling:null};row.classList.add('drag');h.setPointerCapture(e.pointerId)});
$('list').addEventListener('pointermove',e=>{if(!lDrag)return;const rows=[...lDrag.grp.querySelectorAll('.lr')].filter(r=>r!==lDrag.row);
  let before=null;for(const r of rows){const b=r.getBoundingClientRect();if(e.clientY<b.top+b.height/2){before=r;break}}
  if(before)lDrag.grp.insertBefore(lDrag.row,before);else lDrag.grp.appendChild(lDrag.row);if(lDrag.kw)lDrag.row.after(lDrag.kw)});
$('list').addEventListener('pointerup',async()=>{const g=lDrag;lDrag=null;if(!g)return;g.row.classList.remove('drag');
  const ids=[...g.grp.querySelectorAll('.lr')].map(r=>r.dataset.id),t=all.find(x=>x.id===g.id);if(!t)return;
  /* on remet la tâche à sa nouvelle place parmi toutes celles de la pièce (y compris celles masquées par les filtres) */
  const room=all.filter(x=>x.projet===cur&&x.piece===t.piece).sort((a,b)=>num(a.ordre)-num(b.ordre)),i=ids.indexOf(g.id),nextId=ids[i+1],prevId=ids[i-1];
  const rest=room.filter(x=>x.id!==g.id);let at=nextId?rest.findIndex(x=>x.id===nextId):prevId?rest.findIndex(x=>x.id===prevId)+1:rest.length;if(at<0)at=rest.length;
  rest.splice(at,0,t);const chg=rest.filter((x,k)=>num(x.ordre)!==k+1);if(!chg.length){render();return}
  const prev=chg.map(x=>[x,num(x.ordre)]);rest.forEach((x,k)=>x.ordre=k+1);render();
  if(await writeMany(chg))toast(`Ordre de « ${t.titre} » changé — le planning suit`,async()=>{for(const[x,o]of prev)x.ordre=o;render();await writeMany(chg)});
  else{for(const[x,o]of prev)x.ordre=o;render()}});

