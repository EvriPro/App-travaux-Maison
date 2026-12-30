/* ---------- Comparer les devis d'un artisan (en prod depuis le 24 déc. ; DEVIS_ON=false les cache partout) ----------
   Dans la fiche d'une tâche confiée à un artisan (#fDevis) : jusqu'à 5 devis côte à côte, et un seul choisi.
   Stocké sur la tâche : t.dv = {l:[{id, n artisan, tel, p prix TVA comprise, d date AAAA-MM-JJ, note ce qui est compris}],
   ok: id du devis choisi ('' = aucun), av:{pe, artNom, artTel} ce qu'il y avait avant le choix}.
   Le devis choisi remplit le prix prévu (t.pe), le nom et le téléphone de l'artisan : budget, planning selon l'argent et
   Ma maison suivent sans rien savoir des devis. Revenir sur le choix remet ce qu'il y avait avant.
   Les aides qui demandent un devis (champ dv de PRM_CAT, primes.js) lisent la date et le choix avec dvAide. */
const DV_MAX=5;
const dvL=t=>t&&t.dv&&Array.isArray(t.dv.l)?t.dv.l.filter(q=>q&&q.id&&num(q.p)>0):[];
const dvOk=t=>DEVIS_ON&&t&&t.art&&t.dv?dvL(t).find(q=>q.id===t.dv.ok)||null:null;
const dvAttend=t=>DEVIS_ON&&!!t.art&&!t.fait&&!dvOk(t)&&dvL(t).length>0; /* des devis notés, aucun choisi */
const dvTask=()=>editId&&all.find(x=>x.id===editId);
/* ce que le choix du devis q (ou null : revenir en arrière) change sur la tâche */
function dvPose(t,l,q){const dv=t.dv||{},old=dvOk(t);
  if(q)return{dv:{l,ok:q.id,av:old&&dv.av||{pe:num(t.pe),artNom:t.artNom||'',artTel:t.artTel||''}},pe:num(q.p),artNom:q.n,artTel:q.tel||(norm(q.n)===norm(t.artNom)?t.artTel||'':'')};
  const nx={dv:{l,ok:''}},av=dv.av||{}; /* ce qui a été changé à la main depuis le choix est gardé */
  if(old){if(num(t.pe)===num(old.p))nx.pe=num(av.pe);if((t.artNom||'')===old.n){nx.artNom=av.artNom||'';nx.artTel=av.artTel||''}}
  return nx}
async function dvEcrit(t,nx,msg){if(!canWrite)return;const p=change(t,nx,msg);dvMaj(t.id);await p;dvMaj(t.id)}
/* la fiche ouverte suit : prix, artisan, chemin et aides (le reste de ce qu'on y a tapé n'est pas touché) */
function dvMaj(id){if(!$('dlg').open||editId!==id)return;const t=dvTask();if(!t)return;
  $('fPe').value=num(t.pe)||'';$('fArtN').value=t.artNom||'';$('fArtT').value=t.artTel||'';
  $('fCtx').innerHTML=ctxHTML(t);if(PRIMES_ON)prmDraw(t);fMode()}
function dvCarte(t,q,min,n){const ok=dvOk(t),on=ok&&ok.id===q.id,plus=num(q.p)-min;
  return`<li class="dvc${on?' on':''}"><div class="dvh"><b>${esc(q.n)}</b><span class="dvp">${eur(num(q.p))}</span></div>
    <div class="dvm">${on?`<span class="dvt ok">${ic('ok')}choisi</span>`:''}${n>1?plus>0?`<span class="dvt">+ ${eur(plus)}</span>`:'<span class="dvt bas">le moins cher</span>':''}${dpEtat(q)}<span>${q.d?'devis du '+fmtJ(q.d):'sans date'}</span>${q.tel?`<a href="tel:${esc(q.tel.replace(/[^\d+]/g,''))}">${esc(q.tel)}</a>`:''}</div>
    ${q.note?`<p class="dvn">${esc(q.note)}</p>`:''}${dpPlus(q)}
    <div class="dva">${on?`<button type="button" class="ib" data-dvno>${ic('retour')}Ne plus choisir</button>`:t.fait?'':`<button type="button" class="ib" data-dvok="${esc(q.id)}">${ic('ok')}Choisir</button>`}<button type="button" class="ib" data-dvedit="${esc(q.id)}">${ic('edit')}Changer</button>${dpBtn(q)}</div></li>`}
/* appelé par fMode : le bloc suit « Qui » (seulement un artisan) */
function dvDraw(){const el=$('fDevis');if(!el)return;const t=dvTask(),art=$('fQui').value==='__art'&&$('fCat').value.trim()!=='Achat';
  el.hidden=!DEVIS_ON||!art||(t&&t.cat==='Achat');if(el.hidden){el.innerHTML='';return}
  if(!t){el.innerHTML='<div class="fphh"><b>Devis</b></div><p class="hint">Crée d’abord la tâche : tu pourras ensuite y noter tes devis et les comparer.</p>';return}
  const L=[...dvL(t)].sort((a,b)=>num(a.p)-num(b.p)),min=L.length?num(L[0].p):0;
  el.innerHTML=`<div class="fphh"><b>Devis</b>${L.length?`<small>${L.length}</small>`:''}${L.length<DV_MAX?`<button type="button" class="ib" data-dvnew>${ic('plus')}Ajouter un devis</button>`:''}</div>${DVPDF_ON&&canWrite&&L.length<DV_MAX?`<button type="button" class="ib dplire" data-dvlire>${ic('pdf')}Lire un devis (PDF ou photo)</button>`:''}`
    +(L.length?`<ul class="dvl">${L.map(q=>dvCarte(t,q,min,L.length)).join('')}</ul>`:'')
    +`<p class="hint">${!L.length?'Demande-en deux ou trois, note-les ici et compare-les. Celui que tu choisis devient le prix prévu.':L.length===1?'Un deuxième devis te dira si ce prix est juste.':dvOk(t)?'Le devis choisi compte dans le budget.':'Le moins cher n’est pas toujours le meilleur : regarde ce qui est compris. Celui que tu choisis devient le prix prévu.'}</p>`}
/* ouvrir la fiche directement sur les devis (depuis Budget) */
function dvOuvre(id){openDlg(id);setTimeout(()=>{if(!$('fDevis').hidden)$('fDevis').scrollIntoView({block:'start'})},60)}
let dvCur=null;
function dvOpen(qid){const t=dvTask();if(!t||!canWrite)return;const q=dvL(t).find(x=>x.id===qid)||null;dvCur={t:t.id,q:q?q.id:''};
  $('dvT').textContent=q?'Changer le devis':'Ajouter un devis';$('dvR').textContent=t.titre+(t.piece?' · '+t.piece:'');
  $('dvN').value=q?q.n:'';$('dvP').value=q?num(q.p):'';$('dvD').value=q?q.d||'':today();$('dvD').max=today();$('dvTel').value=q?q.tel||'':'';$('dvNote').value=q?q.note||'':'';
  $('dvVl').hidden=!DVPDF_ON;$('dvV').value=q?q.v||'':'';
  $('dvDel').hidden=!q;$('devisDlg').showModal();if(!q)$('dvN').focus()}
$('dvCancel').addEventListener('click',()=>$('devisDlg').close());
$('dvFrm').addEventListener('submit',e=>{e.preventDefault();const t=dvCur&&all.find(x=>x.id===dvCur.t),n=$('dvN').value.trim().slice(0,80),p=num($('dvP').value);if(!t||!n||!p)return;
  const vx=dvCur.q&&dvL(t).find(x=>x.id===dvCur.q),q={...(vx||{}),id:dvCur.q||newId('d'),n,tel:$('dvTel').value.trim().slice(0,30),p,d:$('dvD').value,note:$('dvNote').value.trim().slice(0,300)},ok=dvOk(t),L=dvL(t);if(DVPDF_ON){if($('dvV').value)q.v=$('dvV').value;else delete q.v}
  const l=dvCur.q?L.map(x=>x.id===q.id?q:x):[...L,q].slice(0,DV_MAX);
  $('devisDlg').close();
  /* « Un artisan » vient d'être choisi dans la fiche sans être encore enregistré : un devis le confirme */
  const nx={...(ok&&ok.id===q.id?dvPose(t,l,q):{dv:{...(t.dv||{}),l,ok:ok?ok.id:''}}),...(t.art?{}:{art:true,qui:''})};
  dvEcrit(t,nx,dvCur.q?`Devis de ${n} modifié`:`Devis de ${n} ajouté : ${eur(p)}`)});
$('dvDel').addEventListener('click',()=>{const t=dvCur&&all.find(x=>x.id===dvCur.t),q=t&&dvL(t).find(x=>x.id===dvCur.q);if(!q)return;$('devisDlg').close();dpMenage(q.f);
  const ok=dvOk(t),l=dvL(t).filter(x=>x.id!==q.id);
  dvEcrit(t,ok&&ok.id===q.id?dvPose(t,l,null):{dv:l.length?{...t.dv,l}:null},`Devis de ${q.n} supprimé`)});
document.addEventListener('click',e=>{if(!DEVIS_ON)return;const b=e.target.closest('[data-dvnew],[data-dvedit],[data-dvok],[data-dvno],[data-dvopen]');if(!b)return;
  if(b.dataset.dvopen){dvOuvre(b.dataset.dvopen);return}
  if(b.dataset.dvnew!==undefined){dvOpen('');return}
  if(b.dataset.dvedit){dvOpen(b.dataset.dvedit);return}
  const t=dvTask();if(!t)return;
  if(b.dataset.dvno!==undefined){const q=dvOk(t);if(q)dvEcrit(t,dvPose(t,dvL(t),null),`Le devis de ${q.n} n’est plus choisi`);return}
  const q=dvL(t).find(x=>x.id===b.dataset.dvok);if(!q)return;const a=PRIMES_ON?prmAttend(t):null;
  dvEcrit(t,{...dvPose(t,dvL(t),q),...(t.art?{}:{art:true,qui:''})},`Devis de ${q.n} choisi : ${eur(num(q.p))} dans le budget.${a?` Attends l’accord de l’aide « ${a.nom} » avant de faire commencer les travaux.`:''}`)});
/* Pour primes.js : où en est le devis que demande l'aide c (ligne de sa carte et de la page Budget) */
function dvAide(t,c,st){if(!DEVIS_ON||!c.dv||!t.art||st==='accordee'||st==='recue')return'';
  const L=dvL(t),q=dvOk(t)||(L.length===1?L[0]:null),deb=t.fait?t.faitLe:t.date,tard=q&&q.d&&deb&&q.d>deb;
  const tx=!L.length?'Pas encore de devis noté sur cette tâche.':!q?`${L.length} devis notés : choisis celui à utiliser.`:!q.d?`Devis de ${esc(q.n)} : note sa date.`
    :tard?`Le devis de ${esc(q.n)} (${fmtJ(q.d)}) est daté d’après le début des travaux (${fmtJ(deb)}).`:`Devis du ${fmtJ(q.d)} · ${esc(q.n)}, ${eur(num(q.p))}`;
  return`<div class="prmdv${q&&q.d&&!tard?' ok':''}">${ic(q&&q.d&&!tard?'ok':'alerte')}<span><b>${tx}</b> ${esc(c.dv)}</span></div>`}
