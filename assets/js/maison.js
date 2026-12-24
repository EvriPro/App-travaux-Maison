/* HomeSoon — Ma maison (le carnet), chantiers, fiche d’une tâche, photos.
   Fichier 9 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Ma maison : le carnet de la maison ----------
   Calculé à partir des chantiers (en cours et terminés), jamais stocké à part : les tâches cochées, les achats reçus,
   les artisans et les photos, regroupés par pièce. Seule la note d'une pièce est enregistrée (reglages/maison). */
const GAR_J=60;
const dateAn=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?(+d.slice(8))+' '+MOIS[+d.slice(5,7)-1]+' '+d.slice(0,4):'';
const moisAn=d=>{if(!/^\d{4}-\d{2}/.test(d||''))return'';return MOIS[+d.slice(5,7)-1]+' '+d.slice(0,4)};
const recu=t=>t.cat==='Achat'&&(t.sa==='recu'||!!t.fait);
function garEtat(t){const td=today();if(!/^\d{4}-\d{2}-\d{2}$/.test(t.gar||''))return'';return t.gar<td?'fini':t.gar<=addD(td,GAR_J)?'bientot':'ok'}
const garChip=t=>{const e=garEtat(t);return e?`<span class="gchip ${e==='bientot'?'amb':e==='fini'?'fini':''}">${e==='fini'?'garantie finie le ':'garanti jusqu’au '}${esc(dateAn(t.gar))}</span>`:''};
function garanties(){return all.filter(t=>garEtat(t)).sort((a,b)=>a.gar.localeCompare(b.gar))}
/* Le chantier coché « C'est ma maison » (reglages/maison.chantier) donne toutes ses pièces au carnet, même vides, dans son ordre. */
function maison(){const m=new Map(),mc=(maisonReg||{}).chantier,mp=mc&&projects.some(p=>p.id===mc)?mc:'';
  for(const t of all){if(!t.piece)continue;const k=norm(t.piece).trim();if(!m.has(k))m.set(k,{n:t.piece,k,faits:[],mats:[],arts:[],photos:[],last:'',ma:false,po:1e9});const r=m.get(k),a=t.cat==='Achat';
    if(mp&&t.projet===mp){r.ma=true;r.po=Math.min(r.po,num(t.pieceOrdre)||1e8)}
    if(a){if(recu(t))r.mats.push(t)}else{if(t.fait)r.faits.push(t);if(t.art&&(t.fait||t.artNom||t.artTel))r.arts.push(t)}
    for(const p of t.photos||[])r.photos.push({t,p});
    const d=(a?recu(t):t.fait)?t.faitLe||'':'';if(d>r.last)r.last=d}
  const by=(x,y)=>(y.faitLe||'').localeCompare(x.faitLe||'');
  return[...m.values()].filter(r=>r.ma||r.faits.length||r.mats.length||r.photos.length).map(r=>{r.faits.sort(by);r.mats.sort(by);r.arts.sort(by);r.photos.sort((a,b)=>String(a.p.d).localeCompare(String(b.p.d)));return r})
    .sort((x,y)=>(y.ma-x.ma)||(x.ma&&y.ma?x.po-y.po:0)||y.last.localeCompare(x.last)||x.n.localeCompare(y.n))}
function maisonCarte(){const R=maison(),G=garanties(),bt=G.filter(t=>garEtat(t)==='bientot').length,enc=G.filter(t=>garEtat(t)!=='fini').length,el=$('hMaison');
  el.hidden=!R.length;if(!R.length){el.innerHTML='';return}
  el.innerHTML=`<a class="mhome" href="#maison"><div><h3>${ic('piece')}Ma maison</h3><p>Garanties, entretiens et souvenirs de tes travaux.</p></div>
    <div class="mk"><span><b>${R.length}</b> pièce${R.length>1?'s':''}</span><span><b>${enc}</b> garantie${enc>1?'s':''} en cours</span>${bt?`<span class="amb"><b>${bt}</b> finit bientôt</span>`:''}${ENT_ON&&entCompte().retard?`<span class="red"><b>${entCompte().retard}</b> entretien${entCompte().retard>1?'s':''} en retard</span>`:''}</div></a>`}
const mRow=(t,main,sub)=>`<button type="button" class="mrow" data-mopen="${esc(t.id)}"><b>${main}</b>${sub?`<small>${sub}</small>`:''}</button>`;
const quiDe=t=>t.art?(t.artNom?esc(t.artNom):'Un artisan'):t.qui?esc(t.qui):'';
const chantierDe=t=>{const n=projects.length>1?(projects.find(p=>p.id===t.projet)||{}).nom:'';return n?esc(n):''};
function renderMaison(){const el=$('vMaison'),h=location.hash,pk=h.startsWith('#maison/')?(()=>{try{return decodeURIComponent(h.slice(8))}catch(e){return h.slice(8)}})():'',R=maison();
  if(pk){const r=R.find(x=>x.k===norm(pk).trim());el.innerHTML=r?fichePiece(r):`<a class="ib mback" href="#maison">${ic('retour')}Ma maison</a><p class="empty">Cette pièce n’a encore rien dans le carnet.</p>`;phHydrate(el);return}
  const G=garanties(),bt=G.filter(t=>garEtat(t)==='bientot').length;
  let b=`<div class="ph"><div class="h3">Ma maison</div>${R.length?`<button type="button" class="mpdf" id="mPdf" title="Un tableau de tes équipements, garanties et prix, à enregistrer en PDF (pour l’assurance)">${ic('pdf')}Exporter en PDF</button>`:''}</div><p class="pint">Tout ce que tes chantiers ont laissé, pièce par pièce : ce qui a été fait, les matériaux, les artisans, les garanties. Ça se remplit tout seul dès qu’une tâche est cochée ou qu’un achat est reçu.</p>`;
  if(!R.length){el.innerHTML=b+`<div class="guide"><p><b>Ton carnet est encore vide.</b> Coche une tâche faite, ou passe un achat à « Reçu » : il arrive ici, rangé dans sa pièce.</p></div>`;return}
  b+=`<div class="seg mtabs" role="group" aria-label="Ma maison"><button type="button" data-mtab="pieces" aria-pressed="${mTab==='pieces'}">${ic('piece')}Pièces</button><button type="button" data-mtab="gar" aria-pressed="${mTab==='gar'}">${ic('garantie')}Garanties${G.length?` (${G.length})`:''}</button>${ENT_ON?entTabBtn():''}</div>`;
  if(mTab==='ent'&&ENT_ON)b+=entHtml();
  else if(mTab==='gar')b+=G.length?`<div class="mlist">${G.map(t=>mRow(t,esc(t.titre)+garChip(t),[esc(t.piece),t.mag?esc(t.mag):'',t.art?quiDe(t):'',t.ref?'réf. '+esc(t.ref):''].filter(Boolean).join(' · '))).join('')}</div>`
      :`<p class="empty">Aucune garantie notée. Dans la fiche d’un achat reçu, remplis « Garanti jusqu’au » : HomeSoon te prévient deux mois avant la fin.</p>`;
  else b+=`<div class="pgrid2">${R.map(r=>{const ph=r.photos[r.photos.length-1],gb=r.mats.concat(r.arts).filter(t=>garEtat(t)==='bientot').length,an=r.last?r.last.slice(0,4):'';
      return`<button type="button" class="mcard" data-mpiece="${esc(r.n)}"><span class="mth">${ph?`<img data-ph="${esc(ph.p.p)}" alt="">`:icP(r.n)}</span><span><b>${esc(r.n)}</b>
        <small>${[an?'Travaux en '+an:'',r.faits.length?r.faits.length+(r.faits.length>1?' travaux faits':' travail fait'):'',r.mats.length?r.mats.length+' matériau'+(r.mats.length>1?'x':''):'',r.arts.length?r.arts.length+' artisan'+(r.arts.length>1?'s':''):''].filter(Boolean).join(' · ')||'Rien de fini pour l’instant'}</small>
        ${gb?`<small class="amb">${gb} garantie${gb>1?'s':''} finit bientôt</small>`:''}</span></button>`}).join('')}</div>`+(bt?'':'');
  el.innerHTML=b;phHydrate(el)}
/* Le plan d'une pièce dans le carnet : celui du chantier « C'est ma maison » d'abord, sinon du premier chantier qui en a un */
const planMaison=n=>{const ch=(maisonReg||{}).chantier;for(const p of[...projects].sort((a,b)=>(b.id===ch)-(a.id===ch))){const m=mesPiece(n,p.id);if(m&&m.plan&&planCoins(m.plan))return m}return null};
function fichePiece(r){const note=((maisonReg||{}).notes||{})[r.k]||'',P=r.photos;
  let b=`<a class="ib mback" href="#maison">${ic('retour')}Ma maison</a><h2 class="mfh">${esc(r.n)}</h2>`;
  if(P.length){const ph=(x,l)=>`<button type="button" class="phx" data-phopen="${esc(x.t.id)}|${esc(x.p.p)}" title="${esc(x.t.titre)} · ${esc(fmtJ(x.p.d))}"><img data-ph="${esc(x.p.p)}" alt="Photo : ${esc(x.t.titre)}">${l?`<span>${l}</span>`:''}</button>`;
    b+=P.length>1?`<div class="mph">${ph(P[0],'Avant')}${ph(P[P.length-1],'Après')}</div>`:`<div class="mph">${ph(P[0],'')}</div>`;
    if(P.length>2)b+=`<div class="phs">${P.slice(1,-1).map(x=>ph(x,'')).join('')}</div>`}
  const PL=planMaison(r.n);if(PL){const h=mesDe(PL).h;b+=`<div class="msec">Plan</div><div class="mplan">${planSVG(PL.plan,{h,w:340,hh:230})}<div class="plres">${planRes(planCalc(PL.plan,h),h)}</div></div>`}
  const sec=(t,l)=>l.length?`<div class="msec">${t}</div><div class="mlist">${l.join('')}</div>`:'';
  b+=sec('Travaux faits',r.faits.map(t=>mRow(t,esc(t.titre),[moisAn(t.faitLe),quiDe(t),chantierDe(t)].filter(Boolean).join(' · '))));
  b+=sec('Matériaux',r.mats.map(t=>mRow(t,esc(t.titre)+garChip(t),[t.mag?esc(t.mag):'',num(t.pp)||num(t.pe)?eur(num(t.pp)||num(t.pe)):'',t.ref?'réf. '+esc(t.ref):'',moisAn(t.faitLe)].filter(Boolean).join(' · '))));
  b+=sec('Artisans',r.arts.map(t=>mRow(t,(t.artNom?esc(t.artNom):'Artisan')+(t.artTel?` · <a href="tel:${esc(t.artTel.replace(/[^\d+]/g,''))}" data-tel>${esc(t.artTel)}</a>`:'')+garChip(t),[esc(t.titre),moisAn(t.faitLe),num(t.pe)?'devis '+eur(num(t.pe)):''].filter(Boolean).join(' · '))));
  if(!r.faits.length&&!r.mats.length&&!r.arts.length&&!P.length)b+=`<p class="empty">Rien de fini dans cette pièce pour l’instant. Dès qu’une tâche est cochée ou qu’un achat est reçu, il arrive ici.</p>`;
  b+=`<div class="msec">Note</div><div class="mnote">${canWrite?`<textarea id="mNote" data-mk="${esc(r.k)}" placeholder="ex. Robinet d’arrêt derrière la trappe, sous le lavabo">${esc(note)}</textarea><div class="acts"><button type="button" class="pri" id="mNoteS">Enregistrer la note</button></div>`:`<p>${esc(note)||'—'}</p>`}</div>`;
  return b}
/* ---------- Export PDF : le récapitulatif (pour l'assurance) ----------
   Une page imprimable (#printDoc) : un tableau par pièce des matériaux reçus et des artisans (référence, garantie, prix), le total,
   puis les photos et les artisans. Le PDF vient de l'impression du navigateur (« Enregistrer en PDF ») : aucun serveur, rien d'écrit. */
function recapRows(){return maison().map(r=>({n:r.n,l:r.mats.concat(r.arts.filter(t=>!r.mats.includes(t))),apres:r.photos.length?r.photos[r.photos.length-1]:null})).filter(r=>r.l.length||r.apres)}
const recapGar=t=>{const e=garEtat(t);return e?`<span class="${e==='bientot'?'amb':e==='fini'?'fini':''}">${e==='fini'?'finie le ':''}${esc(dateAn(t.gar))}</span>`:'—'};
const recapQui=t=>t.cat==='Achat'?[t.mag,t.ref?'réf. '+t.ref:''].filter(Boolean).map(esc).join(' · '):(t.artNom?esc(t.artNom):'Un artisan');
function recapHtml(){const P=recapRows(),td=today(),mc=(maisonReg||{}).chantier,mn=(projects.find(p=>p.id===mc)||{}).nom||'';
  let tot=0,sans=0;const ph=[],arts=new Map();
  let rows='';for(const r of P){if(!r.l.length)continue;rows+=`<tr class="rpc"><td colspan="6">${esc(r.n)}</td></tr>`;
    for(const t of r.l){const v=prevu(t);if(v)tot+=v;else sans++;
      for(const x of t.photos||[])ph.push({t,p:x,pc:r.n});
      if(t.art&&(t.artNom||t.artTel)){const k=norm((t.artNom||'')+'|'+(t.artTel||''));if(!arts.has(k))arts.set(k,{n:t.artNom||'Un artisan',tel:t.artTel||'',pc:new Set()});arts.get(k).pc.add(r.n)}
      rows+=`<tr><td>${esc(t.titre)}</td><td class="rk">${recapQui(t)}</td><td>${moisAn(t.faitLe)||'—'}</td><td>${recapGar(t)}</td><td class="rn">${v?eur(v):'—'}</td><td class="rc">${(t.photos||[]).length?'✓':'—'}</td></tr>`}}
  for(const r of P)if(r.apres&&!ph.some(x=>x.p.p===r.apres.p.p))ph.push({t:r.apres.t,p:r.apres.p,pc:r.n,ap:true});
  const PH_MAX=60,phs=ph.slice(0,PH_MAX);
  let b=`<header><div class="rlogo">HomeSoon</div><h1>Récapitulatif des travaux et équipements</h1><p>${mn?esc(mn)+' · ':''}arrêté au ${esc(dateAn(td))}</p></header>`;
  b+=rows?`<table><thead><tr><th>Quoi</th><th>Marque, réf. ou artisan</th><th>Posé / acheté</th><th>Garanti jusqu’au</th><th class="rn">Prix</th><th class="rc">Photo</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="rtot"><span>Total des travaux et équipements notés</span><span>${eur(tot)}</span></div>
    <p class="rk rsm">Prix payés, ou estimés quand le prix payé n’a pas été noté.${sans?` ${sans} élément${sans>1?'s':''} sans prix.`:''} Garanties en ambre : elles finissent dans moins de deux mois.</p>`
    :`<p class="rk">Aucun matériau reçu ni artisan noté pour l’instant.</p>`;
  if(phs.length)b+=`<section class="rann"><h2>Photos${ph.length>PH_MAX?` (les ${PH_MAX} premières)`:''}</h2><div class="rph">${phs.map(x=>`<figure><img data-ph="${esc(x.p.p)}" alt=""><figcaption><b>${esc(x.t.titre)}</b>${esc(x.pc)}${x.ap?' · après':''} · ${esc(dateAn(String(x.p.d||'').slice(0,10)))}</figcaption></figure>`).join('')}</div></section>`;
  if(arts.size)b+=`<section class="rart"><h2>Artisans</h2>${[...arts.values()].map(a=>`<p><b>${esc(a.n)}</b>${a.tel?' · '+esc(a.tel):''}<span class="rk"> · ${[...a.pc].map(esc).join(', ')}</span></p>`).join('')}</section>`;
  return b+`<footer>Fait avec HomeSoon le ${esc(dateAn(td))}</footer>`}
async function exportPdf(){let el=$('printDoc');if(!el){el=document.createElement('div');el.id='printDoc';document.body.appendChild(el)}
  el.innerHTML=recapHtml();const im=[...el.querySelectorAll('img[data-ph]')];
  if(im.length){toast('Préparation du PDF…');await phHydrate(el);
    await Promise.race([Promise.all(im.map(i=>i.complete||!i.src?0:new Promise(r=>{i.onload=i.onerror=r}))),new Promise(r=>setTimeout(r,8000))])}
  const t0=document.title;document.title='HomeSoon - recapitulatif de la maison - '+today();document.body.classList.add('impr');
  const fin=()=>{document.body.classList.remove('impr');document.title=t0;window.removeEventListener('afterprint',fin)};
  window.addEventListener('afterprint',fin);window.print()} /* body.impr n'agit qu'à l'impression : s'il reste (afterprint manqué), l'écran ne change pas. */
function mOpen(id){const t=all.find(x=>x.id===id);if(!t)return;if(t.projet&&t.projet!==cur){cur=t.projet;pickCur()}openDlg(id)}
$('vMaison').addEventListener('click',async e=>{if(e.target.closest('[data-tel]'))return;
  const b=e.target.closest('[data-mtab],[data-mpiece],[data-mopen],#mNoteS,#mPdf');if(!b)return;
  if(b.id==='mPdf')exportPdf();
  else if(b.dataset.mtab){mTab=b.dataset.mtab;renderMaison()}
  else if(b.dataset.mpiece!==undefined)location.hash='#maison/'+encodeURIComponent(b.dataset.mpiece);
  else if(b.dataset.mopen)mOpen(b.dataset.mopen);
  else if(b.id==='mNoteS'){const k=$('mNote').dataset.mk,v=$('mNote').value.trim().slice(0,2000),prev=maisonReg,d={...(maisonReg||{}),notes:{...((maisonReg||{}).notes||{})}};
    if(v)d.notes[k]=v;else delete d.notes[k];maisonReg=d;if(await save('reglages','maison',d))toast('Note enregistrée');else maisonReg=prev}});
$('fGar2').addEventListener('click',()=>{const b=fT&&fT.faitLe||today(),y=+b.slice(0,4)+2;$('fGar').value=y+b.slice(4)});
/* Téléphone : SoonAi (pas le « + », qui reste toujours là) s'écarte pendant qu'on fait défiler vers le bas, et reviennent dès qu'on s'arrête,
   qu'on remonte, qu'on arrive en bas de page ou qu'on change de page : ils ne restent jamais cachés */
{let y0=scrollY,tm=0;const montre=()=>{clearTimeout(tm);document.body.classList.remove('fabhide')};
  addEventListener('scroll',()=>{const y=scrollY,bas=innerHeight+y>=document.documentElement.scrollHeight-8;
    if(Math.abs(y-y0)<6&&!bas)return;const cache=y>y0&&y>80&&!bas;y0=y;
    if(!cache)return montre();document.body.classList.add('fabhide');clearTimeout(tm);tm=setTimeout(montre,700)},{passive:true});
  addEventListener('hashchange',()=>{y0=scrollY;montre()})}
$('plafond').addEventListener('change',async e=>{
  const p=curProj();if(!p)return;
  const v=num(e.target.value);if(v===num(p.plafond))return;p.plafond=v;render();
  if(await save('projets',p.id,clean(p)))toast('Plafond enregistré');
});

/* ---------- Projets ---------- */
$('addProj').addEventListener('click',()=>openGuide());
function openDlg(id,pre){
  if(!canWrite)return;editId=id;const t=tasks.find(x=>x.id===id)||{piece:'',cat:view()==='achats'?'Achat':'',...(pre||{})};
  fT=t;drawPhotos(id?t:null);$('dlgT').textContent=t.cat==='Achat'?(id?'Modifier l’achat':'Nouvel achat'):(id?'Modifier la tâche':'Nouvelle tâche');$('bDel').hidden=!id;
  const set=(k,v)=>{$(k).value=v??''};
  set('fTitre',t.titre);set('fPiece',t.piece);set('fCat',t.cat);set('fMin',id?t.min:'');set('fMax',id?t.max:'');{const q=String(t.qui||'').trim(),P=people(),known=!q||P.some(p=>norm(p.nom)===norm(q));
    const art=!!t.art||q==='Artisan';
    $('fQui').innerHTML='<option value="" data-short="N’importe qui">N’importe qui (HomeSoon répartit)</option>'+P.map(p=>`<option value="${esc(p.nom)}" ${!art&&norm(p.nom)===norm(q)?'selected':''}>${esc(p.nom)}</option>`).join('')+`<option value="__art" data-short="Un artisan" ${art?'selected':''}>Un artisan (ne prend pas vos heures)</option>`+(known||art?'':`<option value="${esc(q)}" selected>${esc(q)} (non reconnu)</option>`)}set('fDate',t.date);set('fDebut',t.debut);set('fNote',t.note);
  set('fHr',num(t.hr)||'');
  fourD=besoins(t).map(x=>all.find(y=>y.id===x)).filter(Boolean).map(a=>({id:a.id,titre:a.titre}));drawFour();$('fFourIn').value='';
  $('dlFour').innerHTML=tasks.filter(x=>x.cat==='Achat').map(a=>`<option value="${esc(a.titre)}">`).join('');
  set('fMag',t.mag);set('fRef',t.ref);set('fGar',t.gar);set('fArtN',t.artNom);set('fArtT',t.artTel);set('fSt',t.sa||'');set('fPe',num(t.pe)||'');set('fPp',num(t.pp)||'');set('fLiv',t.liv);set('fDel',num(t.del)||'');
  $('fMoreD').open=!!(t.note||(t.fait&&num(t.hr)));
  pieceSel(t.piece);
  fWhen=t.date?'jour':t.debut?'avant':'';sechOuvre(t);metOuvre(t);
  $('fCtx').hidden=!id;if(id)$('fCtx').innerHTML=ctxHTML(t);if(typeof prmDraw==='function')prmDraw(id&&PRIMES_ON?t:null);
  catAuto=!t.cat;$('fEtpS').innerHTML='<option value="">Aucune : garde sa place dans la pièce</option>'+etapes(t.projet||cur).map((e,i)=>`<option value="e${i}">${i+1}. ${esc(e.n)}</option>`).join('')+'<option value="achat">C’est un achat (pas de temps de travail)</option>';
  lnO=new Set();durAuto=!id&&!num(t.min)&&!num(t.max);durSrc='';$('fSumT').textContent=id?'Les détails, change ce que tu veux':'HomeSoon a prévu ceci, change ce que tu veux';
  etpHint(false);drawAide(t);fMode();
  $('dlg').showModal();$('fTitre').focus();
}
/* Fournitures dans la fiche : liste à l'écran, enregistrée avec la tâche (les nouvelles deviennent des achats). */
let fourD=[];
function drawFour(){$('fFour').hidden=$('fCat').value.trim()==='Achat';
  $('fFourL').innerHTML=fourD.map((f,i)=>{const a=f.id&&all.find(x=>x.id===f.id),st=a?esc(achSt(a)):'nouvelle, ajoutée aux achats';
    return f.sug?`<label class="ecat fsug${f.off?' off':''}"><input type="checkbox" data-fs="${i}" ${f.off?'':'checked'}><span>${esc(f.titre)} <small>· ${a?st:f.pe?'≈ '+eur(f.pe):'nouvelle'}</small></span></label>`
      :`<span class="ecat">${ic('achat')} ${esc(f.titre)} <small>· ${st}</small><button type="button" data-fx="${i}" aria-label="Retirer ${esc(f.titre)}">×</button></span>`}).join('');
  if($('fSum'))fMode()}
/* HomeSoon devine (nouvelle tâche) : durée tant qu'on n'y a pas touché, fournitures proposées cochées (un achat de la pièce
   qui y ressemble est repris plutôt que doublé). Ce qu'on a décoché le reste ; ce qu'on a ajouté soi-même n'est jamais retiré. */
function devApply(){if(editId||$('fCat').value.trim()==='Achat'||!$('dlg').open)return;
  const piece=$('fPiece').value.trim(),g=devine($('fTitre').value,piece);
  if(durAuto){$('fMin').value=g&&g.h?g.h[0]:'';$('fMax').value=g&&g.h?g.h[1]:'';durSrc=g&&g.h?g.src:''}
  const off=new Set(fourD.filter(f=>f.sug&&f.off).map(f=>norm(f.titre)));fourD=fourD.filter(f=>!f.sug);
  const mot=t=>(norm(t).match(/[a-z]{4,}/)||[''])[0];
  for(const s of g?g.four:[]){const a=tasks.find(x=>x.cat==='Achat'&&!x.fait&&norm(x.piece)===norm(piece)&&(norm(x.titre)===norm(s.titre)||mot(x.titre)===mot(s.titre)));
    if(fourD.some(f=>a?f.id===a.id:norm(f.titre)===norm(s.titre)))continue;
    fourD.push(a?{id:a.id,titre:a.titre,sug:true,off:off.has(norm(a.titre))}:{titre:s.titre,pe:s.pe,sug:true,off:off.has(norm(s.titre))})}
  drawFour()}
/* Pièce : un simple menu déroulant avec les pièces du chantier ; « + Nouvelle pièce… » ouvre un champ pour en nommer une autre.
   #fPiece (caché) garde le nom choisi, c'est lui que lit le reste de la fiche. */
function pieceSel(v){v=String(v||'').trim();const rs=rooms().map(r=>r.n).filter(Boolean),k=rs.some(n=>norm(n)===norm(v));
  $('fPieceS').innerHTML=(v?'':'<option value="" disabled selected>Choisis une pièce</option>')+rs.map(n=>`<option value="${esc(n)}" ${norm(n)===norm(v)?'selected':''}>${esc(n)}</option>`).join('')
    +(v&&!k?`<option value="${esc(v)}" selected>${esc(v)}</option>`:'')+'<option value="__new">+ Nouvelle pièce…</option>';
  $('fPieceN').hidden=true;$('fPieceN').required=false;$('fPieceN').value='';$('fPiece').value=v}
$('fPieceS').addEventListener('change',()=>{const nw=$('fPieceS').value==='__new';$('fPieceN').hidden=!nw;$('fPieceN').required=nw;
  $('fPiece').value=nw?$('fPieceN').value.trim():$('fPieceS').value;if(nw)$('fPieceN').focus();devApply();fMode()});
$('fPieceN').addEventListener('input',()=>{$('fPiece').value=$('fPieceN').value.trim();devApply();fMode()});
$('fTitre').addEventListener('input',devApply);
$('fFourL').addEventListener('change',e=>{const c=e.target.closest('[data-fs]');if(c){fourD[+c.dataset.fs].off=!c.checked;drawFour()}});
function addFour(){const v=$('fFourIn').value.trim();if(!v)return;const a=tasks.find(x=>x.cat==='Achat'&&norm(x.titre)===norm(v));
  if(!fourD.some(f=>a?f.id===a.id:norm(f.titre)===norm(v)))fourD.push(a?{id:a.id,titre:a.titre}:{titre:v});$('fFourIn').value='';drawFour();lnOpen('four');$('fFourIn').focus()}
$('fFourIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addFour()}});
$('fFourIn').addEventListener('change',addFour);
$('fFourL').addEventListener('click',e=>{const b=e.target.closest('[data-fx]');if(b){fourD.splice(+b.dataset.fx,1);drawFour()}});
/* Catégorie devinée pendant qu'on tape le titre, tant qu'on ne l'a pas choisie soi-même. */
let catAuto=false;
function etpHint(g){const c=$('fCat').value.trim(),e=c==='Achat'?-2:etapeOf({cat:c}),ch=' <button type="button" class="ib" data-chetp>'+ic('edit')+'autre étape</button>';
  $('fEtpS').value=e===-2?'achat':e>=0?'e'+e:'';
  $('fEtp').innerHTML=e===-2?`${ic('achat')} C’est un achat : il ne prend pas de temps dans le planning.`+ch
    :e<0?'Sans étape : garde sa place dans la pièce.'+ch
    :`Étape <b>${esc(etapeNom(e))}</b>${g?', devinée d’après le titre':''}.`+ch}
/* L'étape choisie donne la catégorie enregistrée : on garde l'actuelle si elle est déjà dans cette étape, sinon celle devinée
   d'après le titre si elle y est, sinon la première de l'étape (ou son nom). */
function catPour(k){const c=$('fCat').value.trim();if(c&&c!=='Achat'&&etapeOf({cat:c})===k)return c;
  const g=guessCat($('fTitre').value);if(g&&etapeOf({cat:g})===k)return g;const E=etapes()[k]||{};return(E.cats||[])[0]||E.n||''}
$('fEtpS').addEventListener('change',()=>{const v=$('fEtpS').value;catAuto=false;$('fCat').value=v==='achat'?'Achat':v?catPour(+v.slice(1)):'';etpHint(false);drawFour()});
$('fEtp').addEventListener('click',e=>{if(e.target.closest('[data-chetp]')){$('fMoreD').open=true;$('fEtpS').focus()}});
$('fTitre').addEventListener('input',()=>{if(!catAuto)return;const g=guessCat($('fTitre').value);$('fCat').value=g;etpHint(!!g)});
/* Où se trouve la tâche : chemin, ce qu'elle attend, quand elle est prévue, ce qu'elle débloque. */
function ctxHTML(t){const pr=projects.find(p=>p.id===t.projet)||curProj()||{},L=[];
  L.push(`<div class="fpath">${esc(pr.nom||'')} › ${chipP(t.piece)}</div>`);
  const fs=t.cat==='Achat'?[]:besoins(t).map(x=>all.find(y=>y.id===x)).filter(Boolean);
  {const r=!t.fait&&plan(t.projet||cur).res.get(t.id);if(r&&r.apres)L.push(`<div class="lnkl">${ic('clock')}Commence le ${fmtJ(r.apres.d)}, après l’étape « ${esc(etapeNom(r.apres.e,t.projet))} » de la pièce</div>`);const s=t.cat!=='Achat'&&sechCtx(t,plan(t.projet||cur).res.get(t.id));if(s)L.push(s)}
  if(fs.length){const ok=fs.every(a=>a.fait||a.sa==='recu');L.push(`<div class="lnkl${ok?'':' lock'}">${ic(ok?'unlock':'lock')}${ok?'Tout est là :':'Il te faut avant :'} ${fs.map(a=>chipA(a,1)).join('')}</div>`)}
  if(t.fait)L.push(`<div class="lnkl">${ic('cal')}${t.cat==='Achat'?'Reçu':'Faite'}${t.faitLe?' le '+fmtJ(t.faitLe):''}</div>`);
  else if(t.cat==='Achat'){L.push(`<div class="lnkl">${ic('cal')}${esc(achSt(t).replace(/^./,c=>c.toUpperCase()))}</div>`)}
  else{const r=plan(t.projet||cur).res.get(t.id);
    if(r&&r.start){const who=[...new Set(r.parts.map(x=>x.who))];L.push(`<div class="lnkl">${ic('cal')}Prévue ${r.start===r.end?'le '+fmtJ(r.start):'du '+fmtJ(r.start)+' au '+fmtJ(r.end)}${who.map(chipW).join('')}</div>`)}
    if(r&&r.suppose)L.push(`<div class="lnkl lock">${ic('achat')}${r.achat.sa==='commande'?'Date de livraison inconnue':'Achat pas encore commandé'} : le planning compte une livraison vers le ${fmtJ(r.liv)} (délai de ${delai(r.achat)} jours${r.fonds?`, commande à partir du ${fmtJ(r.fonds)} quand l’argent sera là`:''}).</div>`)
    if(r&&r.fondsArt)L.push(`<div class="lnkl lock">${ic('clock')}Artisan payé à partir du ${fmtJ(r.fondsArt)}, quand l’argent sera là.</div>`)
    else if(r&&r.st==='attente'&&!r.achat&&r.prime)L.push(`<div class="lnkl lock">${ic('lock')}Pas encore dans le planning : ${r.apresT?`vient après « ${esc(r.apresT.titre)} », qui attend `:'attend '}l’accord de l’aide « ${esc(r.prime.nom)} ». Elle s’y placera dès que l’aide sera accordée.</div>`)
    else if(r&&r.st==='attente')L.push(`<div class="lnkl lock">${ic('lock')}Pas encore dans le planning : ${r.apresT?`vient après « ${esc(r.apresT.titre)} », qui attend `:'attend '}« ${esc(r.achat.titre)} ». Elle s’y placera dès que l’achat sera commandé.</div>`)
    else if(r&&r.st==='nodispo')L.push(`<div class="lnkl">${ic('cal')}Pas encore dans le planning : aucun Homie n’a d’heures pour l’instant.</div>`)}
  const deb=t.cat==='Achat'?all.filter(x=>!x.fait&&needs(x,t.id)):[];
  if(deb.length)L.push(`<div class="lnkl">${ic('unlock')}Nécessaire pour ${deb.map(chipT).join('')}</div>`);
  if(ENT_ON){const x=entFiche(t);if(x)L.push(x)}
  return L.join('')}
$('frm').addEventListener('submit',async e=>{
  e.preventDefault();const piece=$('fPiece').value.trim(),titre=$('fTitre').value.trim();if(!piece||!titre)return;
  let mn=num($('fMin').value),mx=num($('fMax').value);if(mx<mn)mx=mn;
  const old=tasks.find(x=>x.id===editId);
  const same=tasks.filter(x=>x.piece===piece);
  const po=same.length?num(same[0].pieceOrdre):Math.max(0,...tasks.map(x=>num(x.pieceOrdre)))+1;
  const cat=$('fCat').value.trim(),sa=$('fSt').value;
  let fait=old?!!old.fait:false;
  if(cat==='Achat'&&(!old||sa!==(old.sa||'')))fait=sa==='recu';
  const d={projet:old&&old.projet||cur,piece,pieceOrdre:old&&old.piece===piece?num(old.pieceOrdre):po,titre,cat,min:mn,max:mx,qui:$('fQui').value==='__art'?'':$('fQui').value.trim(),art:$('fQui').value==='__art',date:$('fDate').value,debut:$('fDebut').value,note:$('fNote').value.trim(),
    hr:num($('fHr').value),mag:$('fMag').value.trim(),ref:$('fRef').value.trim().slice(0,120),gar:$('fGar').value,artNom:$('fArtN').value.trim().slice(0,80),artTel:$('fArtT').value.trim().slice(0,30),sa,pe:num($('fPe').value),pp:num($('fPp').value),liv:$('fLiv').value,del:num($('fDel').value),
    fait,faitLe:fait?(old&&old.fait?old.faitLe||today():today()):'',ordre:old&&old.piece===piece?num(old.ordre):Math.max(0,...same.map(x=>num(x.ordre)))+1};
  if(cat!=='Achat'){if(SECH_ON&&fSec!==null)d.sec=fSec;if(METEO_ON&&fDehV!==null)d.deh=fDehV}
  if(old&&old.txt&&mn===num(old.min)&&mx===num(old.max))d.txt=old.txt;
  const id=editId||('t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  /* fournitures : les nouvelles deviennent des achats de la même pièce, rangés juste avant la tâche */
  const nouv=[];
  if(cat!=='Achat'){const ids=fourD.filter(f=>!f.off).map(f=>{if(f.id)return f.id;const a={id:newId('t'),projet:d.projet,piece,pieceOrdre:d.pieceOrdre,titre:f.titre,cat:'Achat',min:0,max:0,qui:'',date:'',debut:'',note:'',hr:0,attend:'',attends:[],mag:'',sa:'',pe:num(f.pe),pp:0,liv:'',fait:false,faitLe:'',ordre:d.ordre-.5};nouv.push(a);return a.id});
    d.attends=ids;d.attend=ids[0]||''}
  else{d.attends=old&&old.attends||[];d.attend=old&&old.attend||''}
  $('dlg').close();
  /* Les champs que la fiche n'affiche pas (photos, conseils « aide »…) sont gardés tels quels. */
  const prev=old?clean(old):null;
  let obj;if(old){const keep={...prev};delete keep.txt;remet(old,{...keep,...d});obj=old}else{obj={id,...d};all.push(obj)}all.push(...nouv);render();
  if(await writeMany([obj,...nouv]))toast(nouv.length?`${old?'Modification enregistrée':'Ajouté'} · ${nouv.length} fourniture${nouv.length>1?'s':''} ajoutée${nouv.length>1?'s':''} aux achats`:old?'Modification enregistrée':'Ajouté');
  else{all=all.filter(x=>!nouv.includes(x)&&x!==(old?null:obj));if(old)remet(old,prev);render()}
});
$('bDel').addEventListener('click',async()=>{
  const t=tasks.find(x=>x.id===editId);if(!t)return;$('dlg').close();
  all=all.filter(x=>x!==t);render();const keep=clean(t);
  if(await write(t.id,null,true))toast('Supprimé',async()=>{all.push(t);render();await write(t.id,keep)});
  else{all.push(t);render()} /* pas supprimé en base : elle revient à l'écran */
});


/* ---------- Photos des travaux ----------
   Rangées dans le stockage privé de Supabase (photos/<foyer>/<tâche>/<horodatage>.jpg), visibles seulement par le foyer.
   La tâche garde la liste : photos:[{p:chemin,d:date}]. Les photos sont réduites (1600 px) avant l'envoi. */
const PH=new Map();let phFor='',yact=null,phCur=null;
const photosOk=()=>!!(sb&&sb.storage&&FOYER&&canWrite);
async function phUrls(paths){const need=paths.filter(p=>{const x=PH.get(p);return!x||x.exp<Date.now()});
  if(need.length&&sb&&sb.storage){try{const {data}=await sb.storage.from('photos').createSignedUrls(need,3600);for(const d of data||[])if(d&&d.signedUrl)PH.set(d.path,{u:d.signedUrl,exp:Date.now()+3300e3})}catch(e){console.error(e)}}}
async function phHydrate(root=document){const im=[...root.querySelectorAll('img[data-ph]:not([src])')];if(!im.length)return;await phUrls([...new Set(im.map(i=>i.dataset.ph))]);for(const i of im){const x=PH.get(i.dataset.ph);if(x)i.src=x.u}}
function drawPhotos(t){const el=$('fPhotos');const l=t?(t.photos||[]):[];el.hidden=!t||(!photosOk()&&!l.length);if(el.hidden){el.innerHTML='';return}
  el.innerHTML=`<div class="fphh"><b>Photos</b>${l.length?`<small>${l.length}</small>`:''}${photosOk()?`<button type="button" class="ib" data-phadd="${esc(t.id)}">${ic('photo')}Ajouter une photo</button>`:''}</div>${l.length?`<div class="phs">${[...l].reverse().map(p=>`<button type="button" class="phx" data-phopen="${esc(t.id)}|${esc(p.p)}" title="Photo du ${esc(fmtJ(p.d))}"><img data-ph="${esc(p.p)}" alt="Photo : ${esc(t.titre)}"></button>`).join('')}</div>`:'<p class="hint">Avant, pendant, après : garde une trace de ce qui est caché derrière les murs.</p>'}`;
  phHydrate(el)}
function pickPhoto(id){if(!photosOk()){toast('Les photos ne sont pas disponibles ici.');return}phFor=id;$('photoIn').value='';$('photoIn').click()}
async function shrink(file,m=1600){try{const bmp=await createImageBitmap(file),k=Math.min(1,m/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
  c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.82))}catch(e){return file}}
$('photoIn').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0],t=all.find(x=>x.id===phFor);if(!f||!t||!photosOk())return;
  toast('Envoi de la photo…');const blob=await shrink(f),path=`${FOYER}/${t.id}/${Date.now()}.jpg`;
  const {error}=await sb.storage.from('photos').upload(path,blob,{contentType:'image/jpeg',upsert:false});
  if(error){console.error(error);const m=String(error.message||'');toast(/maximum allowed size|too large|413/i.test(m)?'Cette photo est trop lourde (2 Mo au plus).':/row-level security|policy|403/i.test(m)?'La photo n’a pas pu être envoyée : ton foyer a peut-être atteint 300 photos. Supprime celles qui ne servent plus.':'La photo n’a pas pu être envoyée. Vérifie ta connexion et réessaie.');return}
  try{PH.set(path,{u:URL.createObjectURL(blob),exp:Date.now()+3300e3})}catch(e){}
  const old=t.photos;t.photos=[...(t.photos||[]),{p:path,d:today()}];render();if($('dlg').open&&editId===t.id)drawPhotos(t);
  if(await write(t.id,clean(t)))toast('📷 Photo ajoutée à « '+t.titre+' »');else{t.photos=old;render()}});
function openPhoto(tid,path){const t=all.find(x=>x.id===tid);if(!t)return;const p=(t.photos||[]).find(x=>x.p===path)||(t.photos||[])[0];if(!p)return;phCur={t,p};
  $('phImg').removeAttribute('src');$('phImg').dataset.ph=p.p;$('phImg').alt=t.titre;$('phT').innerHTML=`<b>${esc(t.titre)}</b><small>${esc(t.piece||'')} · ${esc(fmtJ(p.d))}</small>`;$('phDel').hidden=!canWrite;
  $('phDlg').showModal();phHydrate($('phDlg'))}
$('phClose').addEventListener('click',()=>$('phDlg').close());
$('phDlg').addEventListener('click',e=>{if(e.target===$('phDlg'))$('phDlg').close()});
$('phDel').addEventListener('click',async()=>{if(!phCur||!canWrite)return;const {t,p}=phCur;
  if(!await confirmer('Supprimer cette photo ?','Elle sera effacée pour tout le foyer.','Oui, supprimer'))return;
  $('phDlg').close();const old=t.photos;t.photos=(t.photos||[]).filter(x=>x.p!==p.p);render();if($('dlg').open&&editId===t.id)drawPhotos(t);
  if(await write(t.id,clean(t))){try{await sb.storage.from('photos').remove([p.p])}catch(e){}toast('Photo supprimée')}else{t.photos=old;render()}});

