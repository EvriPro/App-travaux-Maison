/* HomeSoon — Guide « Nouveau chantier », choix visibles, fermer une fenêtre, fiche qui suit ce qu’on remplit, Tes Homies, la mascotte.
   Fichier 5 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Nouveau chantier : guide pas à pas ----------
   1 nom (le chantier est créé en passant à l'étape 2) · 2 personnes et heures (communes à tous les chantiers ; enregistrées
   seulement si on les change) · 3 pièces (fenêtre « Nouvelle pièce » habituelle), avec le budget indicatif et les notifications.
   Trois questions, pas plus : l'argent se règle dans Budget ou Réglages, quand on en a besoin. */
let gS=1,gP=null,gPp=null,gPpDirty=false,gPpOpen=false;
const G_N=3;
function openGuide(){if(!canWrite)return;gS=1;gP=null;gPpDirty=false;gPpOpen=false;gPp=null;$('gNom').value='';gDraw();$('gDlg').showModal();$('gNom').focus()}
function gPeople(){const d=dsp();gPp=d.personnes.filter(p=>p.nom).map(p=>{const h=p.h.map(num),sem=h.slice(0,5),we=h.slice(5);
  const same=a=>a.every(x=>x===a[0]);return{nom:p.nom,orig:p.nom,h,sem:same(sem)?sem[0]:'',we:same(we)?we[0]:'',det:!same(sem)||!same(we)}})}
/* Notifications du matin proposées d'office à la fin du guide (case cochée) : le navigateur exige un toucher pour les autoriser. */
const notifProposable=()=>!!(sb&&FOYER&&pushOk()&&!notif.sub&&Notification.permission!=='denied'&&!(isIOS&&!standalone()));
function gDraw(){$('gStep').textContent=`Étape ${gS} sur ${G_N}`;
  if(gS===G_N){$('gNotifL').hidden=!notifProposable();$('gNotifIos').hidden=!(isIOS&&!standalone()&&!notif.sub&&!!FOYER)}$('gDots').innerHTML=Array.from({length:G_N},(_,i)=>`<i class="${i+1<gS?'ok':i+1===gS?'on':''}"></i>`).join('');
  for(const s of document.querySelectorAll('#gFrm .gs'))s.hidden=+s.dataset.g!==gS;
  $('gMsg').textContent='';$('gBack').hidden=gS===1;$('gSkip').hidden=gS===1||gS===G_N;$('gNext').textContent=gS<G_N?'Suivant':rooms().length?'C’est parti':'Plus tard';
  if(gS===2){if(!gPp)gPeople();
    /* Heures déjà réglées : une phrase, sans champs ; « Modifier les heures » ouvre les champs. Premier chantier : les champs. */
    const deja=!dsp().defaut;$('gPpTxt').hidden=!deja;$('gPpForm').querySelector('.hint').hidden=deja;
    if(deja){const P=people(),qui=P.map(p=>{const h=p.h.map(num),se=h.slice(0,5),we=h.slice(5),same=a=>a.every(x=>x===a[0]);
        return`<b>${esc(p.nom)}</b> (${same(se)&&same(we)?`${hh(se[0])} en semaine, ${hh(we[0])} le week-end`:`${hh(h.reduce((a,b)=>a+b,0))} par semaine`})`});
      $('gPpTxt').innerHTML=`${qui.length>1?qui.slice(0,-1).join(', ')+' et '+qui[qui.length-1]:qui[0]||''} travaill${P.length>1?'ent':'e'} déjà sur tes chantiers. <b>Ces heures sont partagées entre tous tes chantiers</b> : on ne les donne pas deux fois. HomeSoon les répartit, le chantier le plus prioritaire d’abord (l’ordre se change dans Mes chantiers). Si tu modifies une heure ici, elle change pour tous tes chantiers. Si quelqu’un d’autre travaille sur celui-ci, ajoute-le.`}
    $('gPp').innerHTML=gPp.map((p,i)=>`<div class="gp"><input data-gpn="${i}" value="${esc(p.nom)}" placeholder="Prénom" aria-label="Prénom" maxlength="30">
      <label>en semaine<span><input data-gps="${i}" type="number" min="0" max="24" step="0.5" inputmode="decimal" value="${p.sem}" placeholder="${p.det?'varie':'0'}"> h/jour</span></label>
      <label>le week-end<span><input data-gpw="${i}" type="number" min="0" max="24" step="0.5" inputmode="decimal" value="${p.we}" placeholder="${p.det?'varie':'0'}"> h/jour</span></label>
      ${gPp.length>1?`<button type="button" class="x" data-gpx="${i}" aria-label="Retirer ${esc(p.nom)}">×</button>`:''}</div>`).join('')}
  if(gS===3){const R=rooms();$('gRooms').innerHTML=R.length?R.map(r=>{const w=r.list.filter(t=>t.cat!=='Achat'),a=r.list.length-w.length;
      return`<li><b>${esc(r.n)}</b> <span>${w.length} tâche${w.length>1?'s':''}${a?` · ${a} achat${a>1?'s':''}`:''}</span></li>`}).join(''):'<li class="empty">Aucune pièce pour l’instant.</li>';
    $('gAddR').textContent=R.length?'+ Ajouter une autre pièce':'+ Ajouter une pièce';
    const B=budgetOf(cur);$('gBud').hidden=!B.prob;$('gBud').innerHTML=B.prob?`Compte <b>environ ${eur(B.prob)}</b> pour tout, imprévus compris. C’est indicatif : tu corrigeras avec les vrais prix.`:''}}
$('gPp').addEventListener('input',e=>{const t=e.target,d=t.dataset;gPpDirty=true;
  if(d.gpn!==undefined)gPp[d.gpn].nom=t.value.trim();else if(d.gps!==undefined){gPp[d.gps].sem=t.value===''?'':Math.min(24,num(t.value));gPp[d.gps].det=false}
  else if(d.gpw!==undefined){gPp[d.gpw].we=t.value===''?'':Math.min(24,num(t.value));gPp[d.gpw].det=false}});
$('gAddP').addEventListener('click',()=>{gPp.push({nom:'',h:[0,0,0,0,0,0,0],sem:2,we:4,det:false});gPpDirty=true;gDraw();const l=document.querySelectorAll('#gPp [data-gpn]');l[l.length-1].focus()});
$('gPp').addEventListener('click',e=>{const b=e.target.closest('[data-gpx]');if(!b)return;gPp.splice(+b.dataset.gpx,1);gPpDirty=true;gDraw()});
async function gSave(){
  if(gS===1){const nom=$('gNom').value.trim();if(!nom){$('gMsg').textContent='Donne un nom à ton chantier.';$('gNom').focus();return false}
    if(gP){if(gP.nom!==nom){gP.nom=nom;render();await save('projets',gP.id,clean(gP))}return true}
    const d={nom,plafond:0,archive:false,ordre:Math.max(0,...projects.map(x=>num(x.ordre)))+1,cree:today()},id=newId('p');
    gP={id,...d};projects.push(gP);setCur(id);pieceOpen='';render();if(!await save('projets',id,d)){projects=projects.filter(x=>x!==gP);gP=null;render();return false}return true}
  if(gS===2&&gPpDirty){const ps=gPp.filter(p=>p.nom),noms=ps.map(p=>norm(p.nom));
    if(!ps.length){$('gMsg').textContent='Ajoute au moins un Homie.';return false}
    if(new Set(noms).size!==noms.length){$('gMsg').textContent='Deux Homies ont le même nom.';return false}
    const prev=dispo,d=dsp(),exc=(d.exc||[]).filter(x=>!x.qui||ps.some(p=>norm(p.orig||'')===norm(x.qui))).map(x=>{const p=ps.find(p=>p.orig&&norm(p.orig)===norm(x.qui));return p?{...x,qui:p.nom}:x});
    dispo={personnes:ps.map(p=>({nom:p.nom,h:p.det?p.h:[0,1,2,3,4,5,6].map(j=>num(j<5?p.sem:p.we))})),exc,g:true};render();
    if(!await save('reglages','dispo',dispo)){dispo=prev;render();return false}
    /* Un Homie renommé ici : ses tâches et ses notifications suivent, comme dans Réglages. */
    const rn=ps.filter(p=>p.orig&&norm(p.orig)!==norm(p.nom)),moved=all.filter(t=>rn.some(r=>norm(t.qui)===norm(r.orig)));
    if(moved.length){const prevT=moved.map(t=>[t,clean(t)]);for(const t of moved){const r=rn.find(r=>norm(t.qui)===norm(r.orig));t.qui=r.nom}render();
      if(await writeMany(moved))toast(`${moved.length} tâche${moved.length>1?'s':''} mise${moved.length>1?'s':''} à jour avec le nouveau nom`);else{for(const[t,o]of prevT)Object.assign(t,o);render()}}
    renomHomies(rn);gPpDirty=false;gPp=null;return true}
  return true}
$('gFrm').addEventListener('submit',async e=>{e.preventDefault();
  if(gS===G_N&&!$('gNotifL').hidden&&!$('gNotif').checked)notifPlusTard();if(gS===G_N&&!$('gNotifL').hidden&&$('gNotif').checked)notifOn(); /* tout de suite, pendant le toucher : sinon le navigateur refuse */
  if(!await gSave())return;
  if(gS===G_N){LS.set('hs_intro_soonai','1');$('gDlg').close();$('toast').classList.remove('on');location.hash='#soonai';render();return} /* SoonAi dit lui-même par quoi commencer : ni message ni bulle par-dessus */
  gS++;gDraw()});
$('gBack').addEventListener('click',()=>{if(gS>1){gS--;gDraw()}});
$('gSkip').addEventListener('click',()=>{if(gS===2){gPp=null;gPpDirty=false}gS++;gDraw()});
$('gClose').addEventListener('click',()=>$('gDlg').close());
$('gAddR').addEventListener('click',()=>openRoomDlg());
$('roomDlg').addEventListener('close',()=>{if($('gDlg').open)setTimeout(gDraw,50)});
/* ---------- Choix visibles ----------
   Un menu de 2 à 4 choix courts devient une rangée de pastilles (le <select> reste dans la page, invisible, et garde la valeur :
   le code et les tests continuent de s'en servir). Sur téléphone, un menu plus long devient un bouton qui ouvre un panneau
   de choix depuis le bas de l'écran. Sur ordinateur, un menu long reste un menu, en plus soigné. data-menu : jamais de pastilles (ex. la pièce d'une tâche, la liste change d'un chantier à l'autre). */
const PILL_LEN=64,mobile=matchMedia('(max-width:600px)');
const selLbl=s=>{const l=s.closest('label');if(l){const t=[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim();if(t)return t}return s.getAttribute('aria-label')||'Choisir'};
const optT=o=>o.dataset.short||o.text;
const pillOk=s=>{const o=[...s.options];return s.dataset.menu===undefined&&o.length>=2&&o.length<=5&&o.reduce((a,x)=>a+optT(x).length,0)<=PILL_LEN};
function enh(s){if(s.multiple||s.dataset.native!==undefined)return;
  const mode=pillOk(s)?'pill':mobile.matches?'pick':'';const key=mode+'|'+[...s.options].map(o=>o.value+'='+optT(o)).join('¦');
  if(s._k===key){syncSel(s);return}s._k=key;
  if(s._ui){s._ui.remove();s._ui=null}s.classList.toggle('selx',!!mode);if(!mode)return;
  const ui=document.createElement('div');
  if(mode==='pill'){ui.className='pills';ui.setAttribute('role','radiogroup');ui.setAttribute('aria-label',selLbl(s));
    ui.innerHTML=[...s.options].map(o=>`<button type="button" role="radio" data-v="${esc(o.value)}" title="${esc(o.text)}">${esc(optT(o))}</button>`).join('')}
  else{ui.className='pickb';ui.innerHTML='<button type="button" aria-haspopup="dialog"><span></span><i aria-hidden="true"></i></button>'}
  ui._sel=s;s._ui=ui;s.after(ui);syncSel(s)}
function syncSel(s){const ui=s._ui;if(!ui)return;
  if(ui.className==='pills')for(const b of ui.children){const on=b.dataset.v===s.value;if(b.classList.contains('on')!==on){b.classList.toggle('on',on);b.setAttribute('aria-checked',on)}if(b.disabled!==s.disabled)b.disabled=s.disabled}
  else{const o=s.options[s.selectedIndex],t=o?o.text:'',sp=ui.querySelector('span'),bt=ui.firstChild;if(sp.textContent!==t){sp.textContent=t;bt.setAttribute('aria-label',selLbl(s)+' : '+t)}if(bt.disabled!==s.disabled)bt.disabled=s.disabled}}
const setSel=(s,v)=>{if(s.value===v)return;s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))};
{const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
  Object.defineProperty(HTMLSelectElement.prototype,'value',{configurable:true,get(){return d.get.call(this)},set(v){d.set.call(this,v);if(this._ui)syncSel(this)}})}
let enhQ=false;const enhAll=()=>{if(enhQ)return;enhQ=true;queueMicrotask(()=>{enhQ=false;for(const s of document.querySelectorAll('select'))enh(s)})};
new MutationObserver(ms=>{for(const m of ms){const t=m.target;if(t.closest&&t.closest('.pills,.pickb'))continue;if(m.type==='childList'||m.attributeName==='disabled'){enhAll();return}}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
document.addEventListener('change',e=>{if(e.target.tagName==='SELECT'&&e.target._ui)syncSel(e.target)},true);
mobile.addEventListener('change',()=>{for(const s of document.querySelectorAll('select'))s._k='';enhAll()});
document.addEventListener('click',e=>{const p=e.target.closest('.pills>button');if(p&&p.parentNode._sel){setSel(p.parentNode._sel,p.dataset.v);return}
  const k=e.target.closest('.pickb>button');if(k){const s=k.parentNode._sel;pkSel=s;$('pkT').textContent=selLbl(s);
    $('pkL').innerHTML=[...s.options].map(o=>`<button type="button" data-pk="${esc(o.value)}" class="${o.value===s.value?'on':''}">${esc(o.text)}</button>`).join('');$('pkDlg').showModal()}});
let pkSel=null;
$('pkL').addEventListener('click',e=>{const b=e.target.closest('[data-pk]');if(!b||!pkSel)return;setSel(pkSel,b.dataset.pk);$('pkDlg').close()});
/* ---------- Fermer une fenêtre facilement : croix en haut à droite (toujours visible), toucher à côté,
   bouton retour du téléphone, et sur téléphone la glisser vers le bas par le haut ---------- */
for(const dl of document.querySelectorAll('dialog')){if(dl.id==='phDlg'||dl.querySelector('.x'))continue;
  const x=document.createElement('button');x.type='button';x.className='dlx';x.setAttribute('aria-label','Fermer');x.textContent='×';
  x.addEventListener('click',()=>dl.close());dl.prepend(x)}
document.addEventListener('click',e=>{const dl=e.target;if(!(dl instanceof HTMLDialogElement)||!dl.open)return;
  const r=dl.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dl.close()});
/* retour : quand une fenêtre se ferme, HomeSoon retire lui-même son étape de l'historique (history.back, qui prend quelques millisecondes).
   Si la personne touche un onglet pendant ce temps, ce retour annulerait son geste : on la remet sur l'écran qu'elle a choisi. */
{const pile=[];let retour=null;const show=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(){show.call(this);if(!pile.includes(this)){pile.push(this);history.pushState({dlg:pile.length},'')}};
  addEventListener('popstate',()=>{if(retour){const r=retour;if(location.hash!==r.de){r.vers=location.hash;return}
    retour=null;if(r.vers!==null)location.hash=r.vers;return}const dl=pile.pop();if(dl&&dl.open)dl.close()});
  document.addEventListener('close',e=>{const i=pile.indexOf(e.target);if(i<0)return;pile.splice(i,1);
    setTimeout(()=>{if(history.state&&history.state.dlg>pile.length){const r=retour={de:location.hash,vers:null};history.back();setTimeout(()=>{if(retour===r)retour=null},2000)}},0)},true)}
{let d=null,y0=0,dy=0;
  document.addEventListener('touchstart',e=>{const dl=e.target.closest('dialog[open]');if(!dl||!mobile.matches||e.target.closest('input,textarea,select,.dlx'))return;
    const r=dl.getBoundingClientRect(),t=e.touches[0];if(dl.scrollTop>2||t.clientY-r.top>90)return;d=dl;y0=t.clientY;dy=0;d.style.transition='none'},{passive:true});
  document.addEventListener('touchmove',e=>{if(!d)return;dy=Math.max(0,e.touches[0].clientY-y0);d.style.transform=`translateY(${dy}px)`},{passive:true});
  document.addEventListener('touchend',()=>{if(!d)return;const dl=d;d=null;dl.style.transition='transform .18s ease-out';
    if(dy>80){dl.style.transform='translateY(100%)';setTimeout(()=>{dl.close();dl.style.transform='';dl.style.transition=''},170)}else dl.style.transform=''})}
for(const i of document.querySelectorAll('[data-ti]'))i.outerHTML=ic(i.dataset.ti);

/* ---------- Fiche : les champs suivent ce qu'on remplit ----------
   Une tâche : qui, fournitures, durée (choix rapides), quand (dès que possible / un jour / pas avant). Un achat : où il en est,
   prix, livraison, magasin. Le prix d'une tâche n'apparaît que si c'est un artisan. */
let fT={},fWhen='';
function fMode(){const a=$('fCat').value.trim()==='Achat',art=$('fQui').value==='__art',st=$('fSt').value,neu=!editId;
  for(const el of $('frm').querySelectorAll('[data-for]'))el.hidden=el.dataset.for==='t'?a:!a;
  $('fTitreL').textContent=a?'Ce qu’il faut acheter':'Ce qu’il faut faire';$('fTitre').placeholder=a?'ex. Carrelage 60×60, 12 m²':'ex. Peindre le plafond';
  $('dlgT').textContent=a?(neu?'Nouvel achat':'Modifier l’achat'):(neu?'Nouvelle tâche':'Modifier la tâche');
  $('bSave').textContent=neu?(a?'Ajouter l’achat':'Créer la tâche'):'Enregistrer';
  $('fAchFs').hidden=!a&&!art;$('fAchLg').textContent=a?'L’achat':'L’artisan';$('fPeT').textContent=a?'Prix estimé':DEVIS_ON?'Prix prévu':'Prix du devis';
  $('fStL').hidden=$('fMagL').hidden=$('fRefL').hidden=!a;$('fArtNL').hidden=$('fArtTL').hidden=a||!art;$('fGarL').hidden=!(a?st==='recu':art);$('fLivL').hidden=!(a&&st==='commande');$('fDelL').hidden=!(a&&st==='');$('fPpL').hidden=a?st==='':false;
  $('fAchH').textContent=a?(st===''?'Pas encore commandé : HomeSoon compte une livraison après le délai habituel, et te dit avant quand commander.':st==='commande'?'Note la date de livraison annoncée : les tâches qui attendent cet achat se calent dessus.':'Reçu : les tâches qui l’attendaient peuvent commencer.')
    :(DEVIS_ON?'Le devis choisi remplit le prix, le nom et le téléphone. ':'Le prix du devis compte dans le budget. ')+'L’artisan ne prend pas vos heures.';
  $('fHrL').hidden=a||!fT.fait;$('fMoreS').textContent=a?'(étape, note)':fT.fait?'(étape, temps passé, note)':'(étape, note)';
  const d=$('fMin').value,x=$('fMax').value;for(const b of $('fDurP').children){const v=b.dataset.dur;b.classList.toggle('on',v===''?!d&&!x:d===v&&x===v)}
  for(const b of $('fWhen').children)b.classList.toggle('on',b.dataset.when===fWhen);
  $('fDateL').hidden=fWhen!=='jour';$('fDebutL').hidden=fWhen!=='avant';
  $('fWhenH').textContent=fWhen==='jour'?'Toute la tâche sera faite ce jour-là, même si la journée déborde.':fWhen==='avant'?'HomeSoon ne la placera pas avant cette date.':'HomeSoon la place tout seul, selon vos heures et l’ordre des étapes.';
  /* Résumé en quatre lignes (durée, qui, quand, à acheter) : on n'ouvre une ligne que pour la changer. */
  {const mn=num(d),mx=Math.max(num(x),mn);$('fSumDur').textContent=mx?(mn&&mn!==mx?'≈ ':'')+fmtH(mn||mx,mx):'Je ne sais pas';
    $('fSumDurS').textContent=mx?(durAuto&&durSrc?'d’après '+durSrc:''):'pas encore dans le planning : choisis une durée pour qu’elle y entre'}
  {const o=$('fQui').selectedOptions[0],P=people();$('fSumQui').textContent=o?o.dataset.short||o.text:'';
    $('fSumQuiS').textContent=art?'ne prend pas vos heures':!$('fQui').value&&P.length>1?'HomeSoon répartit entre '+P.map(p=>p.nom).join(', ').replace(/, ([^,]*)$/,' et $1'):''}
  {const dt=fWhen==='jour'?$('fDate').value:fWhen==='avant'?$('fDebut').value:'';
    $('fSumWhen').textContent=fWhen&&dt?(fWhen==='jour'?'Le ':'Pas avant le ')+fmtJ(dt):'Dès que possible'}
  $('fFourS').textContent=fourD.some(f=>!f.off)?'':fourD.length?'Rien de coché':'Rien pour l’instant';
  sechMode();metMode();lnSet();if(typeof dvDraw==='function')dvDraw()}
let durAuto=false,durSrc='',lnO=new Set();
function lnSet(){for(const l of $('fSum').querySelectorAll('.ln')){const o=lnO.has(l.dataset.ln);l.classList.toggle('open',o);const c=l.querySelector('.lnc');c.innerHTML=o?ic('ok')+'ok':l.dataset.ln==='four'?ic('plus')+'ajouter':ic('edit')+'changer';c.setAttribute('aria-expanded',o)}}
function lnOpen(k){lnO.add(k);lnSet()}
function lnClose(k){lnO.delete(k);lnSet()}
$('fSum').addEventListener('click',e=>{const b=e.target.closest('[data-lnc]');if(!b)return;const k=b.dataset.lnc;if(lnO.has(k)){lnClose(k);return}lnOpen(k);
  const f=$('fSum').querySelector(`[data-ln="${k}"] .lnb`).querySelector(k==='four'?'input':'.pills button.on,.pills button,input');if(f)f.focus()});
$('fDurP').addEventListener('click',e=>{const b=e.target.closest('[data-dur]');if(!b)return;$('fMin').value=$('fMax').value=b.dataset.dur;durAuto=false;lnO.delete('dur');fMode()});
for(const id of['fMin','fMax'])$(id).addEventListener('input',()=>{durAuto=false});
$('fWhen').addEventListener('click',e=>{const b=e.target.closest('[data-when]');if(!b)return;fWhen=b.dataset.when;if(!fWhen)lnO.delete('when');if(fWhen!=='jour')$('fDate').value='';if(fWhen!=='avant')$('fDebut').value='';fMode();
  const f=fWhen==='jour'?$('fDate'):fWhen==='avant'?$('fDebut'):null;if(f){if(!f.value)f.value=today();fMode();f.focus()}});
for(const id of['fMin','fMax','fDate','fDebut'])$(id).addEventListener('input',fMode);
for(const id of['fQui','fSt','fEtpS'])$(id).addEventListener('change',fMode);
$('fQui').addEventListener('change',()=>{if($('dlg').open)lnClose('qui')});

/* ---------- Tes Homies : communs à tous les chantiers, réglés depuis Mes chantiers (ou Réglages) ---------- */
function hmSum(){const P=people(),td=today(),abs=(dsp().exc||[]).filter(x=>(x.au||x.du)>=td).slice(0,3);
  return`<div class="hmlist">${P.map(p=>`<span class="hm">${badge(p.nom)}<b>${esc(p.nom)}</b><small>${hh(p.h.reduce((a,b)=>a+num(b),0))}/sem.</small></span>`).join('')}</div>`
    +(abs.length?`<p class="hmabs">${abs.map(x=>`${x.qui?esc(x.qui):'Tout le monde'} : ${num(x.h)?hh(num(x.h))+'/jour':'absent'} ${x.au&&x.au!==x.du?`du ${fmtJ(x.du)} au ${fmtJ(x.au)}`:`le ${fmtJ(x.du)}`}`).join(' · ')}</p>`:'')}
function openHomies(o){if(!canWrite)return;openDispo();
  if(o&&o.exc){dDraft.exc.push(o.exc);dDirty=true;drawDispo();if(o.msg){$('dMsg').textContent=o.msg;$('dMsg').className='hint'}}
  $('hmDlg').showModal();if(o&&o.exc)setTimeout(()=>{$('dExcH').scrollIntoView({block:'start'});const f=$('dExc').querySelector('tr:last-child input');if(f)f.focus()},60)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-homies],[data-absence]');if(!b)return;
  if(b.dataset.homies!==undefined)openHomies();else{const t=today();openHomies({exc:{du:t,au:t,qui:'',h:0},msg:'Choisis les dates et la personne. 0 h = absent ce jour-là.'})}});
/* ---------- Mascotte : un casque de chantier à écran (laiton HomeSoon) ----------
   Elle porte l'assistant (bulle en bas à droite) et les explications : un ⓘ à côté d'un titre ouvre sa bulle.
   La première fois sur chaque écran, elle se présente toute seule, une seule fois (mémorisé dans ce navigateur). */
const MFACE={content:'<path class="ms" d="M39 90q7-10 14 0M67 90q7-10 14 0M53 97q7 5 14 0"/>',
  neutre:'<circle class="mf" cx="46" cy="87" r="4"/><circle class="mf" cx="74" cy="87" r="4"/><path class="ms" d="M54 98h12"/>',
  reflechit:'<circle class="mf" cx="49" cy="84" r="4"/><circle class="mf" cx="77" cy="84" r="4"/><circle class="mf md" cx="52" cy="98" r="2.2"/><circle class="mf md" cx="60" cy="98" r="2.2"/><circle class="mf md" cx="68" cy="98" r="2.2"/>',
  inquiet:'<path class="ms" d="M40 85l11-4M80 85l-11-4M51 100q4.5-4 9 0q4.5 4 9 0"/><circle class="mf" cx="46" cy="91" r="3.5"/><circle class="mf" cx="74" cy="91" r="3.5"/>',
  bravo:'<path class="mf" d="M46 81l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6zM74 81l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6zM51 95h18q0 9-9 9t-9-9z"/>'};
const mascot=(e='content',ant=true)=>`<svg class="masc" viewBox="0 0 120 120" aria-hidden="true">${ant?'<path d="M91 36l9-20" stroke="#5b5f66" stroke-width="3.5" stroke-linecap="round"/><circle class="mant" cx="101" cy="13" r="4.5" fill="#f59e0b"/>':''}<path d="M20 61C20 31 41 15 60 15s40 16 40 46z" fill="#a98144"/><path d="M55 15.4q5-.8 10 0V58H55z" fill="#c9a063"/><path d="M33 56q-2-18 9-30" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round" fill="none"/><rect x="10" y="56" width="100" height="12" rx="6" fill="#7d5f30"/><rect x="25" y="68" width="70" height="40" rx="15" fill="#23262d" stroke="#7d5f30" stroke-width="3"/><g class="mface">${MFACE[e]||MFACE.content}</g></svg>`;
/* SoonAi en entier, pour l'accueil du chantier (#soonai) : assis sur sa caisse à outils, la liste du jour sur les genoux.
   Même tête que mascot() ; les bras changent avec la pose : salut, reflechit, bravo, inquiet, tend (il tend sa liste de propositions).
   Ailleurs (bulle en bas à droite, explications), on garde la tête seule. */
const mascotAssis=(e='content',pose='salut',coches=1)=>{
  const A='stroke="#5b5f66" stroke-width="11" stroke-linecap="round" fill="none"',
    H=(x,y)=>`<circle cx="${x}" cy="${y}" r="8.5" fill="#a98144" stroke="#7d5f30" stroke-width="2"/>`,
    P=(x,y,r)=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-3" y="-22" width="6" height="26" rx="1" fill="#f5c542"/><rect x="-3" y="-25" width="6" height="4" rx="1" fill="#f0a3a3"/><path d="M-3 4h6l-3 7z" fill="#7d5f30"/></g>`,
    F=(n,rot,dx,dy)=>`<g transform="translate(${dx} ${dy}) rotate(${rot} 80 166)"><rect x="56" y="140" width="48" height="56" rx="5" fill="#fdf8ee" stroke="#7d5f30" stroke-width="2.5"/><rect x="70" y="135" width="20" height="9" rx="3" fill="#7d5f30"/>${[0,1,2].map(i=>`<rect x="62" y="${152+i*13}" width="8" height="8" rx="2" fill="none" stroke="#a98144" stroke-width="2"/><rect x="74" y="${154+i*13}" width="${22-i*4}" height="4" rx="2" fill="#c9b48e"/>${i<n?`<path d="M63 ${156+i*13}l3 3 5-6" stroke="#16a34a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`:''}`).join('')}</g>`,
    T='M48 134Q48 113 72 112H88Q112 113 112 134V176Q112 186 102 186H58Q48 186 48 176Z',fe=F(coches,-6,0,9);
  let bras='',devant='',apres='';
  if(pose==='reflechit'){bras=`<path d="M57 124Q42 156 58 180" ${A}/><path d="M103 124Q128 140 108 118" ${A}/>`;devant=fe+H(58,182);apres=`<g class="mcrayon">${P(118,112,35)+H(106,114)}</g>`}
  else if(pose==='bravo')devant=`${fe}<path d="M57 124Q34 110 28 86" ${A}/>${H(27,80)}<path d="M103 124Q126 110 132 86" ${A}/>${P(134,80,15)}${H(133,80)}<path d="M16 60l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1zM146 54l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill="#f5c542"/>`;
  else if(pose==='inquiet'){bras=`<path d="M57 124Q30 108 32 66" ${A}/><path d="M103 124Q118 156 102 178" ${A}/>`;devant=`${fe}${P(106,178,40)}${H(103,178)}<path d="M128 40q-4 8 0 12q4-4 0-12z" fill="#7dd3fc"/>`;apres=H(32,62)}
  else if(pose==='tend'){bras=`<path d="M57 124Q44 150 60 160" ${A}/><path d="M103 124Q118 146 112 150" ${A}/>`;devant=F(coches,4,6,-12)+H(60,160)+H(112,148)}
  else{bras=`<path d="M57 124Q42 156 58 180" ${A}/>`;devant=`${fe}${H(58,182)}<g class="mwave"><path d="M103 124Q124 116 128 94" ${A}/>${P(130,90,20)}${H(129,90)}<path d="M140 74q6 6 4 14M146 68q9 9 6 22" stroke="#c9a063" stroke-width="3" fill="none" stroke-linecap="round"/></g>`}
  return`<svg class="masc assis" viewBox="0 0 160 245" aria-hidden="true"><ellipse cx="80" cy="236" rx="56" ry="7" fill="#6f5430" opacity=".18"/>`
    +`<rect x="30" y="190" width="100" height="42" rx="6" fill="#a98144"/><rect x="30" y="190" width="100" height="10" rx="4" fill="#7d5f30"/><rect x="73" y="204" width="14" height="9" rx="2" fill="#c9a063"/><rect x="34" y="226" width="92" height="6" fill="#7d5f30" opacity=".5"/><g transform="rotate(-28 40 190)"><rect x="37" y="166" width="6" height="24" rx="2" fill="#5b5f66"/><rect x="35" y="156" width="10" height="16" rx="3" fill="#e11d48"/></g>`
    +`<g class="mjambes"><rect x="59" y="180" width="17" height="36" rx="8" fill="#3a3f48"/><rect x="84" y="180" width="17" height="36" rx="8" fill="#3a3f48"/><circle cx="67.5" cy="184" r="10" fill="#444a54"/><circle cx="92.5" cy="184" r="10" fill="#444a54"/><path d="M52 216q0-7 9-7h10q8 0 8 7v4q0 4-4 4H56q-4 0-4-4zM81 216q0-7 8-7h10q9 0 9 7v4q0 4-4 4H85q-4 0-4-4z" fill="#7d5f30"/></g>`
    +`<g class="mcorps"><rect x="73" y="104" width="14" height="10" rx="3" fill="#5b5f66"/><clipPath id="soGilet"><path d="${T}"/></clipPath><path d="${T}" fill="#f08c1a"/><g clip-path="url(#soGilet)"><path d="M74 112h12v76h-12z" fill="#3a3f48"/><path d="M74 112l6 9 6-9z" fill="#fdf8ee"/><rect x="46" y="150" width="68" height="6" fill="#fdf3dc"/><rect x="46" y="156" width="68" height="2" fill="#c9a063"/><path d="M48 134Q48 113 72 112M112 134Q112 113 88 112" stroke="#d9761a" stroke-width="6" fill="none"/></g>`
    +`${bras}${devant}<g transform="translate(20 0) rotate(${pose==='bravo'?0:-4} 60 100)"><g class="mtete"><path d="M91 36l9-20" stroke="#5b5f66" stroke-width="3.5" stroke-linecap="round"/><circle class="mant" cx="101" cy="13" r="4.5" fill="#f59e0b"/><path d="M20 61C20 31 41 15 60 15s40 16 40 46z" fill="#a98144"/><path d="M55 15.4q5-.8 10 0V58H55z" fill="#c9a063"/><path d="M33 56q-2-18 9-30" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round" fill="none"/><rect x="10" y="56" width="100" height="12" rx="6" fill="#7d5f30"/><rect x="25" y="68" width="70" height="40" rx="15" fill="#23262d" stroke="#7d5f30" stroke-width="3"/><g class="mface">${MFACE[e]||MFACE.content}</g></g></g>${apres}</g></svg>`};
const HELP={
  soonai:'Coche ce que je peux te <b>proposer</b>. Ce qui est décoché, je ne peux même pas le suggérer : je t’explique alors où le faire toi-même. Et même quand c’est coché, rien ne change tant que tu ne cliques pas sur « Appliquer », et tout reste annulable.',
  prio:'Tes Homies n’ont qu’un seul temps pour tous tes chantiers. Le chantier de priorité 1 passe en premier, le suivant prend le temps qui reste (par exemple quand le premier attend une livraison). Les flèches changent l’ordre.',
  reglages:'Ici, ce qu’on règle une fois au début et qu’on revient changer quand ça bouge : le nom du chantier, l’argent, l’ordre des pièces, les étapes. Ma semaine et le planning s’en servent.',
  homies:'Tes Homies, ce sont les personnes qui travaillent sur tes chantiers, toi compris. Compte les heures que chacun passera <b>vraiment</b> sur les travaux, pas tout son temps libre. Ces heures valent pour <b>tous tes chantiers</b> : je les partage, le plus prioritaire d’abord, et j’ajuste ensuite selon ce que vous faites réellement.',
  absences:'Vacances, week-end sans chantier, journée posée pour le chantier… Pendant la période, ces heures remplacent la semaine normale. Mets <b>0</b> pour une absence.',
  argent:'Si tu remplis l’argent disponible ou les rentrées, je ne fais commander les fournitures et venir les artisans que quand l’argent est là (les rentrées arrivent le 1er du mois), et la date de fin en tient compte. Laisse vide si ça ne te concerne pas.',
  pieces:'Ici, tu renommes les pièces et tu changes leur ordre avec les flèches : le planning suit cet ordre. Donner à une pièce le nom d’une autre les fusionne.',
  etapes:'Dans chaque pièce, les étapes se suivent dans cet ordre : une tâche commence après les étapes du dessus. Je reconnais l’étape d’une tâche dans son titre (« carrelage », « peinture »…). Tu peux renommer, réordonner, ajouter une étape ou y ranger un type de travaux.',
  four:'Note ici ce qu’il faut acheter pour cette tâche. Elle commencera quand tout sera livré, et ces fournitures vont aussi dans la liste d’achats et le budget.',
  duree:'Pas d’idée ? « Je ne sais pas » : je compte 2 h en attendant, et j’apprends ensuite de ce que vous faites vraiment.',
  travaux:'Les durées sont comptées pour un débutant, et les prix sont des moyennes indicatives. Tu pourras tout modifier, supprimer ou compléter ensuite.'};
const INTRO={accueil:'Salut, moi c’est SoonAi ! Je t’aide à mener tes travaux. Ici, tu vois tous tes chantiers d’un coup d’œil, et tes Homies. Ouvre un chantier pour voir ce qu’il y a à faire.',
  soonai:'Ici, c’est moi ! Je pose devant moi ce qui compte aujourd’hui. Dis-moi ce que tu veux faire : je te propose des tâches, tu gardes celles que tu veux. Rien ne change sans toi.',
  bord:'Ma semaine te dit quoi faire maintenant. Quand c’est fini, « C’est fait » : je recalcule tout le reste tout seul.',
  taches:'Chaque pièce a ses tâches, rangées dans l’ordre des travaux. Ouvre une pièce pour voir le détail, ou ajoute-en une.',
  achats:'Ici, ce qu’il faut acheter, avant quand le commander, et ce que ça coûte. Note ce que tu paies pour suivre ton budget.',
  reglages:'Ici, ce qui ne change pas souvent : le chantier, l’argent, l’ordre des pièces. Clique sur les ⓘ si tu as un doute.'};
$('aiBtn').innerHTML=mascot('content');$('aiFace').innerHTML=mascot('content',false);document.querySelector('#aiPeek .aimh').innerHTML=mascot('content',false);
let hlpTimer=0;
function showHelp(html,o={}){const h=$('hlp'),host=document.querySelector('dialog[open]')||document.body;if(h.parentNode!==host)host.appendChild(h);
  $('hlpM').innerHTML=mascot(o.expr||'content');$('hlpT').innerHTML=html;$('hlpAi').hidden=!canWrite||!!o.noai;
  h.hidden=false;document.body.classList.add('hlpopen');h.classList.remove('in');void h.offsetWidth;h.classList.add('in');$('hlpOk').focus({preventScroll:true})}
function hideHelp(){const h=$('hlp');if(h.hidden)return;document.body.classList.remove('hlpopen');h.classList.remove('in');h.hidden=true;document.body.appendChild(h)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-help]');if(b){e.preventDefault();e.stopPropagation();showHelp(HELP[b.dataset.help]||'');return}
  if(e.target.closest('#hlpOk')){hideHelp();return}
  if(e.target.closest('#hlpAi')){hideHelp();for(const d of document.querySelectorAll('dialog[open]'))d.close();openAI();return}
  if(!$('hlp').hidden&&!e.target.closest('#hlp'))hideHelp()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('hlp').hidden){e.stopPropagation();e.preventDefault();hideHelp()}},true);
function introFor(v){let off=false;try{off=!!localStorage.getItem('hs_intro_off')||!!localStorage.getItem('hs_intro_'+v)}catch(e){off=true}
  if(off||!INTRO[v]||(v==='accueil'&&!projects.length)|| /* compte vide : la carte d'accueil présente déjà SoonAi */
    document.querySelector('dialog[open]'))return;clearTimeout(hlpTimer);
  hlpTimer=setTimeout(()=>{if(view()!==v||document.querySelector('dialog[open]'))return;try{localStorage.setItem('hs_intro_'+v,'1')}catch(e){}showHelp(INTRO[v])},700)}
const alertMsg=m=>toast(m);

