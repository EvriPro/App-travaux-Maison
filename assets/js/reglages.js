/* HomeSoon — Notifications du matin, page Réglages, réglages en lot, heures des Homies, export CSV.
   Fichier 10 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Notifications du matin ----------
   Chaque appareil s'abonne (table abonnements) pour un Homie. HomeSoon prépare les messages des 14 prochains jours
   (table rappels) dès que quelqu'un du foyer l'ouvre ; la fonction « rappels » les envoie à l'heure choisie sur cet appareil
   (7 h 30 par défaut), dans le fuseau horaire de l'appareil (enregistré avec l'abonnement). */
const VAPID=ENV==='test'?'BNtDfdKAdh1JdY5qgfBTTHgyM9s85weei21n5hLY9mY7CPRvJBgb9WusAA2BAjDZfKFb1_gRm6Rpk6wKGzjN2BY':'BPCuAW7N7J8YJd82UEV5IYSOF5Dy0DS3CcUV3VpzJhOk0DiiA1jmXCr3lmVPfBHPz7oEuijuNN_IT25c23czI-g';
const NOTIF_HS=['06:00','06:30','07:00','07:30','08:00','08:30','09:00','09:30'];
const notifHeure=()=>{const v=LS.get('hs_notif_h');return NOTIF_HS.includes(v)?v:'07:30'};
const fmtHeure=v=>{const[h,m]=v.split(':').map(Number);return h+' h'+(m?' '+String(m).padStart(2,'0'):'')};
const notifH=()=>fmtHeure(notifHeure());
const fuseau=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Brussels'}catch(e){return 'Europe/Brussels'}};
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
const pushOk=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const notif={sub:null,checked:false,busy:false,msg:'',pers:null};
const notifPersOf=()=>{const v=notif.pers!==null?notif.pers:LS.get('hs_notif_pers');return v!==null&&v!==undefined&&(v===''||people().some(p=>p.nom===v))?v:(moi()||'')};
async function swReg(){if(!('serviceWorker' in navigator))return null;return(await navigator.serviceWorker.getRegistration())||await navigator.serviceWorker.register('sw.js')}
async function notifCheck(){if(notif.checked||!FOYER)return;notif.checked=true;if(pushOk()){try{const r=await swReg();notif.sub=r&&await r.pushManager.getSubscription()}catch(e){}}drawNotif();
  /* Le fuseau horaire suit l'appareil (voyage, changement de pays) : remis à jour à chaque ouverture. */
  if(notif.sub&&sb&&canWrite){try{const x=await sb.from('abonnements').update({fuseau:fuseau(),heure:notifHeure()}).eq('endpoint',notif.sub.endpoint).select('endpoint');if(x.error)console.error(x.error);
    /* L'appareil se croit inscrit mais la base ne le connaît plus (adresse périmée, autre compte) : on repart d'une inscription neuve. */
    else if(x.data&&!x.data.length){await notif.sub.unsubscribe();notif.sub=null}}catch(e){console.error(e)}drawNotif()}
  if($('wNext'))render();
  /* Autorisation déjà donnée sur cet appareil (souvent à l'installation sur Android) : on abonne d'office, sauf si on a désactivé ici. */
  if(pushOk()&&!notif.sub&&canWrite&&Notification.permission==='granted'&&!LS.get('hs_notif_off')&&!(isIOS&&!standalone()))notifOn(true)}
/* Personne ne doit aller dans Réglages pour recevoir ses notifications. Le navigateur n'accepte la demande que pendant un toucher :
   sur téléphone (ou HomeSoon installé), le premier toucher la fait, une fois par semaine au plus, jamais si on a coupé les notifications ici. */
const NOTIF_REDEM=7*864e5;
const notifPlusTard=()=>LS.set('hs_notif_dem',String(Date.now()));
document.addEventListener('click',e=>{if(!started||!canWrite||!notif.checked||notif.busy||!notifProposable()||Notification.permission!=='default'||LS.get('hs_notif_off')||!(mobile.matches||/Android/i.test(navigator.userAgent)||standalone()))return;
  if(document.querySelector('dialog[open]')||(e.target.closest&&e.target.closest('[data-non],[data-nlater],#login')))return; /* une fenêtre est ouverte, ou un bouton s'en occupe déjà */
  if(Date.now()-num(LS.get('hs_notif_dem'))<NOTIF_REDEM)return;
  notifPlusTard();notifOn('toucher')});
const b64u=s=>{const b=atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
/* Chaque étape a un délai : si le navigateur ne répond jamais (ex. Samsung Internet), on le dit au lieu de laisser le bouton muet.
   Les messages s'affichent aussi en bas de l'écran, car on peut avoir touché « Activer » depuis Ma semaine. Chaque échec est noté dans le journal d'erreurs. */
const isSamsung=/SamsungBrowser/i.test(navigator.userAgent);
const avantDelai=(p,ms,code)=>{let t;return Promise.race([p,new Promise((_,ko)=>{t=setTimeout(()=>ko(Object.assign(new Error(code),{code})),ms*(window.__DELAI||1))})]).finally(()=>clearTimeout(t))};
function swActif(r){if(r.active)return Promise.resolve(r);const w=r.installing||r.waiting;
  if(!w)return avantDelai(navigator.serviceWorker.ready,10000,'sw');
  return avantDelai(new Promise(ok=>w.addEventListener('statechange',()=>{if(w.state==='activated')ok(r)})),10000,'sw')}
async function notifOn(auto){if(!sb||!FOYER||notif.busy)return;LS.set('hs_notif_off','');if(isIOS&&!standalone()){location.hash='#reglages';setTimeout(()=>$('notReg').scrollIntoView({block:'center'}),150);return}
  const dire=m=>{notif.msg=m;if(!auto||(auto==='toucher'&&etape!=='permission'))toast(m)};let etape='permission'; /* refuser ou ignorer la demande faite d'office n'affiche rien ; un vrai échec, si */
  if(!pushOk()){dire('Ce navigateur ne gère pas les notifications. Sur Android, ouvre HomeSoon dans Chrome.');drawNotif();return}
  notif.busy=true;notif.msg='';drawNotif();
  try{const pp=Notification.requestPermission(),attente=setTimeout(()=>{if(etape==='permission'&&notif.busy){notif.msg='Ton navigateur attend ta réponse : regarde en haut ou en bas de l’écran, puis touche « Autoriser ».';drawNotif()}},6000);
    const perm=await avantDelai(pp,60000,'permission');clearTimeout(attente);
    if(perm!=='granted'){dire(perm==='denied'?'Les notifications sont bloquées pour HomeSoon sur cet appareil. Autorise-les dans les réglages du navigateur (le cadenas à côté de l’adresse, ou Réglages → Notifications sur iPhone), puis réessaie.':'Tu n’as pas encore autorisé les notifications.');return}
    etape='sw';const r=await avantDelai(swReg(),10000,'sw');await swActif(r);
    etape='abonnement';const s=(await r.pushManager.getSubscription())||await avantDelai(r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID)}),20000,'abonnement');
    const j=s.toJSON(),pers=notifPersOf();
    etape='enregistrement';const {error}=await sb.from('abonnements').upsert({endpoint:j.endpoint,foyer_id:FOYER,personne:pers,p256dh:j.keys.p256dh,auth:j.keys.auth,fuseau:fuseau(),heure:notifHeure()},{onConflict:'endpoint'});
    if(error)throw error;
    if(!notifActif()){const d={actif:true,depuis:today()};if(await save('reglages','notifs',d))notifsReg=d}
    notif.sub=s;LS.set('hs_notif_vu','1');prepRappels(true);
    toast(`Notifications activées : ton programme arrivera chaque matin à ${notifH()}.${auto?' Tu peux les couper dans Réglages.':''}`,null,{label:'M’envoyer un essai',fn:notifEssai})}
  catch(e){console.error(e);journal('notifications:'+etape,(e&&(e.name+': '+e.message))||e);
    dire(etape==='permission'?'Ton navigateur n’a pas répondu à la demande d’autorisation. Réessaie.'
      :isSamsung&&etape!=='enregistrement'?'Samsung Internet n’a pas réussi à activer les notifications. Ouvre HomeSoon dans Chrome pour les recevoir chaque matin.'
      :'Les notifications n’ont pas pu être activées sur cet appareil. Réessaie, ou dis-le à SoonAi.')}
  finally{notif.busy=false;drawNotif();render()}}
async function notifOff(){const s=notif.sub;if(!s)return;notif.busy=true;drawNotif();
  try{await sb.from('abonnements').delete().eq('endpoint',s.endpoint);await s.unsubscribe()}catch(e){console.error(e)}
  notif.sub=null;notif.busy=false;LS.set('hs_notif_off','1');drawNotif();toast('Notifications désactivées sur cet appareil.')}
async function notifSetPers(v){notif.pers=v;LS.set('hs_notif_pers',v);if(notif.sub&&sb){const {error}=await sb.from('abonnements').update({personne:v}).eq('endpoint',notif.sub.endpoint);if(!error)toast(v?`Les notifications de cet appareil suivent le programme de ${v}.`:'Les notifications de cet appareil montrent le programme de tout le monde.')}drawNotif()}
async function notifSetHeure(v){if(!NOTIF_HS.includes(v))return;LS.set('hs_notif_h',v);if(notif.sub&&sb){const {error}=await sb.from('abonnements').update({heure:v,fuseau:fuseau()}).eq('endpoint',notif.sub.endpoint);toast(error?'L’heure n’a pas pu être changée. Réessaie.':`Ton programme arrivera chaque matin à ${fmtHeure(v)}.`)}drawNotif()}
async function notifEssai(){if(!sb)return;await doRappels();const {data,error}=await sb.functions.invoke('rappels',{body:{endpoint:notif.sub&&notif.sub.endpoint}});
  toast(error?'L’essai n’a pas pu partir. Réessaie dans un moment.':data&&data.envoyes?'Essai envoyé : regarde tes notifications.':'Aucun appareil abonné trouvé pour ton compte.')}
let notifsReg=null;const notifActif=()=>!!(notifsReg&&notifsReg.actif);
function drawNotif(){const el=$('notReg');if(!el)return;el.hidden=!sb||!FOYER;if(el.hidden)return;
  const pers=notifPersOf(),P=people().map(p=>p.nom),sel=`<label class="npers">Pour qui ?<select data-npers>${['',...P].map(n=>`<option value="${esc(n)}"${n===pers?' selected':''}>${n?esc(n):'Tout le monde'}</option>`).join('')}</select></label>`,
    hsel=`<label class="npers">À quelle heure ?<select data-nheure>${NOTIF_HS.map(h=>`<option value="${h}"${h===notifHeure()?' selected':''}>${fmtHeure(h)}</option>`).join('')}</select></label>`;
  let body;
  if(isIOS&&!standalone())body=`<p>Sur iPhone, les notifications ne marchent que si HomeSoon est sur l’écran d’accueil :</p><ol class="nsteps"><li>Dans Safari, touche <b>Partager</b> (le carré avec une flèche vers le haut).</li><li>Choisis <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.</li><li>Ouvre HomeSoon depuis la nouvelle icône, reviens ici et active les notifications.</li></ol>`;
  else if(!pushOk())body=`<p>Ce navigateur ne gère pas les notifications. Sur Android, ouvre HomeSoon dans <b>Chrome</b> ; sur iPhone, ajoute-le à l’écran d’accueil depuis Safari.</p>`;
  else if(notif.sub)body=`<p class="non">✓ Activées sur cet appareil : ton programme arrive chaque matin à ${notifH()}.</p><div class="nrow">${P.length?sel:''}${hsel}<button type="button" data-nessai ${notif.busy?'disabled':''}>M’envoyer un essai</button><button type="button" class="lk" data-noff ${notif.busy?'disabled':''}>Désactiver</button></div>`;
  else body=`<div class="nrow">${P.length?sel:''}${hsel}<button type="button" class="pri" data-non ${notif.busy?'disabled':''}>${notif.busy?'Activation…':'Activer les notifications'}</button></div>`;
  el.innerHTML=`<h2>🔔 Ton programme chaque matin</h2><p class="hint">Une notification à ${notifH()} avec les travaux prévus ce jour-là, les achats à commander et les livraisons attendues. ${BIL_ON?'Le lundi, SoonAi te félicite aussi pour tout ce qui a été fait la semaine passée. ':''}Réglage pour <b>cet appareil</b> : chacun active le sien.</p>${body}${BIL_ON?'<button type="button" class="ib bilv" data-bilan>'+ic('graph')+'Voir le bilan de la semaine passée</button>':''}${notif.msg?`<p class="hint err">${esc(notif.msg)}</p>`:''}`}
function notifNote(){if(!sb||!FOYER||!canWrite||!notif.checked||notif.sub||LS.get('hs_notif_vu')||(!pushOk()&&!isIOS))return'';
  return`<div class="sai nnote">${mascot('content',false)}<p><b>Reçois ton programme chaque matin à ${notifH()}.</b> Ce que tu as à faire ce jour-là, et ce qu’il faut commander.</p><div class="sab"><button type="button" class="pri" data-non>${isIOS&&!standalone()?'Comment faire ?':'Activer'}</button><button type="button" class="lk" data-nlater>Plus tard</button></div></div>`}
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-npers]');if(s)notifSetPers(s.value);const h=e.target.closest&&e.target.closest('[data-nheure]');if(h)notifSetHeure(h.value)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-non],[data-noff],[data-nessai],[data-nlater],[data-phadd],[data-phopen]');if(!b)return;
  if(b.dataset.non!==undefined)notifOn();else if(b.dataset.noff!==undefined)notifOff();else if(b.dataset.nessai!==undefined)notifEssai();
  else if(b.dataset.nlater!==undefined){LS.set('hs_notif_vu','1');notifPlusTard();render()}
  else if(b.dataset.phadd)pickPhoto(b.dataset.phadd);
  else if(b.dataset.phopen){e.stopPropagation();const [tid,p]=b.dataset.phopen.split('|');openPhoto(tid,p)}},true);

/* Les messages des 14 prochains jours, pour chaque Homie et pour « tout le monde ». Écrits seulement si quelqu'un
   du foyer a activé les notifications, et seulement quand ils changent. */
let rapT=0,rapSig='';
const hTxt=h=>h<.95?Math.max(15,Math.round(h*4)*15)+' min':(Math.round(h*2)/2+' h').replace('.',',');
const quoiA=a=>a.titre.replace(/^(acheter|achat)\s+/i,'');
function prepRappels(now){if(!sb||!FOYER||!canWrite||!notifActif())return;clearTimeout(rapT);if(now)doRappels();else rapT=setTimeout(doRappels,4000)}
function rappelsRows(){const td=today(),pl=plan(null),P=people().map(p=>p.nom),rows=[],ids=new Set(actives().map(p=>p.id)),enCours=all.filter(a=>ids.has(a.projet)); /* tous les chantiers en cours, pas seulement celui ouvert */
  for(let i=0;i<14;i++){const d=addD(td,i),its=(pl.days.get(d)||[]).filter(x=>x.who!=='Artisan'&&!x.t.fait);
    const cmd=enCours.filter(a=>isAchat(a)&&!a.fait&&a.sa!=='recu'&&a.sa!=='commande').filter(a=>{const c=cmdAvant(a);if(!c)return false;const f=fondsDe(a.id);if(f&&(f.manque||f.d>d))return false;return i===0?c<=d:c===d});
    const liv=enCours.filter(a=>isAchat(a)&&a.sa==='commande'&&a.liv===d),ent=ENT_ON?entRappels(d):[],dvs=dpRappels(d);
    for(const who of ['',...P]){const by=new Map();for(const x of its){if(who&&x.who!==who)continue;const o=by.get(x.t.id)||{t:x.t,h:0};o.h+=x.h;by.set(x.t.id,o)}
      const l=[...by.values()],h=l.reduce((s,o)=>s+o.h,0),lines=[];
      if(l.length)lines.push(l.slice(0,3).map(o=>`${o.t.titre} (${hTxt(o.h)})`).join(' · ')+(l.length>3?` et ${l.length-3} autre${l.length>4?'s':''}`:''));
      if(cmd.length)lines.push('🛒 À commander : '+cmd.slice(0,3).map(quoiA).join(', ')+(cmd.length>3?'…':''));
      if(liv.length)lines.push('📦 Livraison prévue : '+liv.map(quoiA).join(', '));
      if(dvs.length)lines.push('📄 '+dvs.slice(0,2).join(' ')+(dvs.length>2?'…':''));
      if(ent.length)lines.push('🔧 Ma maison : '+ent.slice(0,2).join(' · ')+(ent.length>2?'…':''));
      const titre=h?`${who?who+', aujourd’hui':'Aujourd’hui'} : ${hTxt(h)} de chantier`:cmd.length?`Aujourd’hui : ${cmd.length>1?cmd.length+' achats':'un achat'} à commander`:liv.length?'Aujourd’hui : une livraison est prévue':dvs.length?'Un devis arrive à sa fin':ent.length?'Ma maison : un entretien à prévoir':'';
      const bil=BIL_ON&&wd(d)===0?bilanMsg(d,who):['',''];
      rows.push({foyer_id:FOYER,personne:who,jour:d,titre,corps:titre?lines.join('\n'):'',bilan_titre:bil[0],bilan_corps:bil[1]})}}
  return rows}
async function doRappels(){if(!sb||!FOYER||!canWrite||!notifActif())return;let rows;try{rows=rappelsRows()}catch(e){console.error(e);return}
  const sig=JSON.stringify(rows);if(sig===rapSig)return;
  const envoi=sans=>sb.from('rappels').upsert(rows.map(({bilan_titre,bilan_corps,...r})=>({...r,...(sans?{}:{bilan_titre,bilan_corps}),updated_at:new Date().toISOString()})),{onConflict:'foyer_id,personne,jour'});
  let {error}=await envoi(false);
  if(error&&/bilan_/.test(error.message||''))({error}=await envoi(true)); /* base pas encore à jour (bilan_semaine.sql) : le programme du matin part quand même */
  if(!error)rapSig=sig;else console.error(error)}

/* ---------- Bilan du lundi ----------
   Chaque lundi, à l'heure du programme, SoonAi félicite pour ce qui a été coché du lundi au dimanche d'avant, tous
   chantiers confondus. Tout est calculé ici, sans IA : le message ne cite que ce qui a vraiment été coché. Une semaine
   sans rien de fait n'envoie rien. Toucher la notification ouvre #bilan : la liste complète. */
const BIL_MOTS=['Petit à petit, ça prend forme !','Ça avance, et ça se voit.','Chaque tâche cochée compte.','Beau travail, vraiment.','Voilà une semaine bien remplie !'];
const lundi=d=>addD(d,-wd(d));
/* la semaine qui finit la veille de ce lundi */
function bilanSem(lun){const du=addD(lun,-7),au=addD(lun,-1),ids=new Set(projects.map(p=>p.id)),
    L=all.filter(t=>ids.has(t.projet)&&t.fait&&t.faitLe>=du&&t.faitLe<=au).sort((a,b)=>a.faitLe.localeCompare(b.faitLe));
  return{du,au,faits:L.filter(t=>t.cat!=='Achat'),achats:L.filter(t=>t.cat==='Achat')}}
const bilanH=l=>l.filter(isWork).reduce((s,t)=>s+(num(t.hr)||mid(t)),0);
const nbT=n=>n>1?n+' tâches faites':'1 tâche faite',nbA=n=>n>1?n+' achats reçus':'1 achat reçu';
function bilanMsg(lun,who){const{faits,achats}=bilanSem(lun);if(!faits.length&&!achats.length)return['',''];
  const miens=who?faits.filter(t=>!t.art&&norm(t.qui)===norm(who)):[],l=miens.length?miens:faits,h=bilanH(l),c=s=>s.length>70?s.slice(0,69)+'…':s,
    liste=(a,f)=>a.slice(0,4).map(t=>c(f(t))).join(', ')+(a.length>4?` et ${a.length-4} autre${a.length>5?'s':''}`:''),lines=[];
  if(l.length)lines.push('✓ '+liste(l,t=>t.titre));
  if(miens.length&&faits.length>miens.length)lines.push(`🤝 Avec les autres : ${faits.length} tâches en tout`);
  if(achats.length)lines.push('📦 Reçu : '+liste(achats,quoiA));
  lines.push((h?`Environ ${hTxt(h)} de travail. `:'')+BIL_MOTS[Math.round(D(lun)/6048e5)%BIL_MOTS.length]+' SoonAi');
  return[`Bravo${miens.length?' '+who:people().length>1?' l’équipe':''} ! ${l.length?nbT(l.length):nbA(achats.length)} la semaine passée`,lines.join('\n')]}
function openBilan(){const{du,au,faits,achats}=bilanSem(lundi(today())),h=bilanH(faits),vide=!faits.length&&!achats.length,by=new Map();
  for(const t of faits){const k=[t.piece,chantierDe(t)].join('|');if(!by.has(k))by.set(k,[]);by.get(k).push(t)}
  const li=(t,s)=>`<li><span class="bilok" aria-hidden="true">✓</span><span><b>${esc(t.cat==='Achat'?quoiA(t):t.titre)}</b><small>${s}</small></span></li>`,
    sec=(n,l)=>`<h3>${n}</h3><ul>${l}</ul>`;
  $('bilIn').innerHTML=`<div class="bilh">${mascotAssis(vide?'content':'bravo',vide?'salut':'bravo',vide?0:3)}<div><h2>${vide?'Une semaine calme':'Bravo'+(people().length>1?' l’équipe':'')+' !'}</h2><p class="hint">Du ${fmtJ(du)} au ${fmtJ(au)}</p>
    <p>${vide?'Rien n’a été coché la semaine passée, et ce n’est pas grave : le planning s’est recalé tout seul.':`<b>${[faits.length?nbT(faits.length):'',achats.length?nbA(achats.length):''].filter(Boolean).join(' et ')}</b>${h?`, environ ${hTxt(h)} de travail`:''}. ${BIL_MOTS[Math.round(D(lundi(today()))/6048e5)%BIL_MOTS.length]}`}</p></div></div>`
    +[...by].map(([k,l])=>{const[p,ch]=k.split('|');return sec(esc(p)+(ch?` <small>${ch}</small>`:''),l.map(t=>li(t,[quiDe(t),fmtJ(t.faitLe)].filter(Boolean).join(' · '))).join(''))}).join('')
    +(achats.length?sec('Achats reçus',achats.map(t=>li(t,[esc(t.piece),fmtJ(t.faitLe)].join(' · '))).join('')):'');
  if(!$('bilDlg').open)$('bilDlg').showModal()}
/* la notification ouvre …#bilan : on montre la fenêtre par-dessus SoonAi, une seule fois */
function bilanLien(){if(location.hash!=='#bilan'||!started)return;history.replaceState(null,'','#soonai');render();if(BIL_ON)openBilan()}
document.addEventListener('click',e=>{if(e.target.closest('[data-bilan]'))openBilan()});
$('bilOk').addEventListener('click',()=>$('bilDlg').close());

/* ---------- Page Réglages ---------- */
/* On ne remet pas à zéro une section en cours de modification (les mises à jour en direct appellent render). */
function drawAiSw(){$('aiRegM').innerHTML=mascot('content',false);
  $('aiSw').innerHTML=AI_FAM.map(([k,l,d])=>`<label class="sw1"><input type="checkbox" data-aisw="${k}" ${aiCfg[k]?'checked':''} ${canWrite?'':'disabled'}><span class="tg" aria-hidden="true"></span><span><b>${l}</b><small>${d}</small></span></label>`).join('')}
function renderReg(){if(regFor!==cur){regFor=cur;rDirty=sDirty=eDirty=false}$('rHm').innerHTML=hmSum();drawAiSw();loadCorb().catch(e=>console.error(e));if(!rDirty)openRooms();if(!sDirty)fillProj();if(!eDirty)openEtapes()}
/* ---------- Étapes du chantier ---------- */
let eDraft=[],eDirty=false;
function openEtapes(){eDraft=JSON.parse(JSON.stringify(etapes()));eDirty=false;$('eMsg').textContent=etapesBy[cur]?'':'Étapes proposées par HomeSoon (pas encore personnalisées pour ce chantier).';drawEtapes()}
function drawEtapes(){const used=new Set(eDraft.flatMap(e=>e.cats.map(catKey)));
  const all2=[...new Set([...CATK.map(x=>x[0]),...tasks.map(t=>t.cat).filter(c=>c&&c!=='Achat')])].filter(c=>!used.has(catKey(c)));
  $('eList').innerHTML=eDraft.map((e,i)=>{const nt=tasks.filter(t=>!t.fait&&etapeOfDraft(t)===i).length;
    return`<div class="erow"><div class="ehd"><span class="etn">${i+1}</span><input data-en="${i}" value="${esc(e.n)}" aria-label="Nom de l’étape ${i+1}" required>
      <button type="button" data-eup="${i}" ${i?'':'disabled'} aria-label="Monter">↑</button><button type="button" data-edn="${i}" ${i<eDraft.length-1?'':'disabled'} aria-label="Descendre">↓</button><button type="button" class="x" data-edel="${i}" aria-label="Supprimer l’étape ${esc(e.n)}">✕</button></div>
      <div class="ecats">${e.cats.map((c,j)=>`<span class="ecat">${esc(c)}<button type="button" data-ecx="${i}-${j}" aria-label="Retirer ${esc(c)}">×</button></span>`).join('')}
      <input class="eadd" data-eadd="${i}" list="dlECats" placeholder="+ type de travaux (Entrée)" aria-label="Ajouter un type de travaux à ${esc(e.n)}">
      <small>${nt?`${nt} tâche${nt>1?'s':''} à faire`:''}</small></div></div>`}).join('')
    +`<datalist id="dlECats">${all2.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`;
  const orph=[...new Set(tasks.filter(t=>t.cat&&t.cat!=='Achat'&&etapeOfDraft(t)<0).map(t=>t.cat))];
  $('eOrph').innerHTML=orph.length?`<p class="hint">Catégories de tes tâches rangées dans aucune étape (elles gardent leur place dans l’ordre) : ${orph.map(c=>`<b>${esc(c)}</b>`).join(', ')}. Ajoute-les à une étape si tu veux.</p>`:''}
/* étape d'une tâche selon le brouillon (même règle que etapeOf) */
function etapeOfDraft(t){const find=c=>eDraft.findIndex(e=>e.cats.some(x=>catKey(x)===catKey(c)));let i=find(t.cat);if(i<0){const m=catMatch(t.cat);if(m)i=find(m.c)}return i}
$('eFrm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  const sw=(i,j)=>{[eDraft[i],eDraft[j]]=[eDraft[j],eDraft[i]]};
  if(d.eup!==undefined)sw(+d.eup,+d.eup-1);else if(d.edn!==undefined)sw(+d.edn,+d.edn+1);
  else if(d.edel!==undefined)eDraft.splice(+d.edel,1);
  else if(d.ecx!==undefined){const[i,j]=d.ecx.split('-').map(Number);eDraft[i].cats.splice(j,1)}
  else if(b.id==='eAdd'){eDraft.push({n:'Nouvelle étape',cats:[]});eDirty=true;drawEtapes();const l=$('eList').querySelectorAll('[data-en]');l[l.length-1].select();return}
  else if(b.id==='eReset'){eDraft=defEtapes()}
  else if(b.id==='eCancel'){openEtapes();return}
  else return;eDirty=true;drawEtapes()});
$('eFrm').addEventListener('input',e=>{const i=e.target.dataset.en;if(i!==undefined){eDraft[i].n=e.target.value;eDirty=true}});
function eAddCat(inp){const i=+inp.dataset.eadd,c=inp.value.trim();if(!c)return;
  for(const x of eDraft)x.cats=x.cats.filter(y=>catKey(y)!==catKey(c)); /* une catégorie n'est que dans une étape */
  eDraft[i].cats.push(c);eDirty=true;drawEtapes();const n=$('eList').querySelector(`[data-eadd="${i}"]`);if(n)n.focus()}
$('eFrm').addEventListener('keydown',e=>{if(e.target.dataset&&e.target.dataset.eadd!==undefined&&e.key==='Enter'){e.preventDefault();eAddCat(e.target)}});
$('eFrm').addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.eadd!==undefined)eAddCat(e.target)});
$('eFrm').addEventListener('submit',async e=>{e.preventDefault();
  if(eDraft.some(x=>!x.n.trim())){$('eMsg').textContent='Chaque étape doit avoir un nom.';$('eMsg').className='hint err';return}
  const pid=cur,prev=etapesBy[pid],nx=eDraft.map(x=>({n:x.n.trim(),cats:x.cats}));
  etapesBy[pid]=nx;etpC.clear();eDirty=false;render();
  if(await save('reglages','etapes_'+pid,{etapes:nx}))toast('Étapes enregistrées — le planning a été recalculé',async()=>{if(prev)etapesBy[pid]=prev;else delete etapesBy[pid];etpC.clear();openEtapes();render();
    await save('reglages','etapes_'+pid,prev?{etapes:prev}:null,!prev)});
  else{if(prev)etapesBy[pid]=prev;else delete etapesBy[pid];etpC.clear();render()}});
function fillProj(){const p=curProj()||{},n=tasks.length,last=projects.length<=1;sDirty=false;
  $('sNom').value=p.nom||'';$('sPlaf').value=num(p.plafond)||'';$('sMarge').value=margeOf(p);$('sArg').value=num(p.argent)||'';$('sRent').value=num(p.rentree)||'';$('sArch').checked=!!p.archive;$('sMa').checked=!!p.id&&(maisonReg||{}).chantier===p.id;$('sDel').disabled=!!n||last;
  $('sHint').textContent=n?`Pour supprimer ce chantier, il faut d’abord supprimer ses ${n} tâche${n>1?'s':''}. Sinon, coche « Chantier terminé » pour le ranger.`:last?'C’est le seul chantier : il ne peut pas être supprimé.':''}
$('sFrm').addEventListener('input',()=>{sDirty=true});
$('aiSw').addEventListener('change',async e=>{const c=e.target.closest('[data-aisw]');if(!c)return;const prev={...aiCfg};aiCfg={...aiCfg,[c.dataset.aisw]:c.checked};
  const {error}=await sb.auth.updateUser({data:{soonai:aiCfg}});
  if(!error)toast(`SoonAi ${c.checked?'peut maintenant proposer':'ne propose plus'} : ${AI_FAM.find(f=>f[0]===c.dataset.aisw)[1].toLowerCase()}`);else{aiCfg=prev;drawAiSw();toast('Ce réglage n’a pas pu être enregistré. Réessaie.')}});
$('sCancel').addEventListener('click',()=>fillProj());
$('sFrm').addEventListener('submit',async e=>{e.preventDefault();const p=curProj(),nom=$('sNom').value.trim();if(!p||!nom)return;
  Object.assign(p,{nom,plafond:num($('sPlaf').value),marge:$('sMarge').value===''?10:Math.min(100,num($('sMarge').value)),archive:$('sArch').checked,argent:num($('sArg').value),rentree:num($('sRent').value)});sDirty=false;
  const ma=$('sMa').checked,was=(maisonReg||{}).chantier===p.id,prevM=maisonReg;
  if(ma!==was){const d={...(maisonReg||{})};if(ma)d.chantier=p.id;else delete d.chantier;maisonReg=d;if(!await save('reglages','maison',d))maisonReg=prevM}
  render();
  if(await save('projets',p.id,clean(p)))toast('Chantier enregistré')});
$('sDel').addEventListener('click',async()=>{const p=curProj();if(!p||projects.length<=1||all.some(t=>t.projet===p.id))return;
  if(!await confirmer('Supprimer ce chantier ?',`« ${p.nom} » sera supprimé. Il ne contient aucune tâche.`,'Oui, supprimer'))return;
  projects=projects.filter(x=>x!==p);const keep=clean(p);location.hash='#accueil';
  if(await save('projets',p.id,null,true))toast('Chantier supprimé',async()=>{projects.push(p);render();await save('projets',p.id,keep)})});

/* ---------- Pièces du projet ---------- */
let rDraft=[];
function openRooms(){if(!canWrite)return;rDraft=rooms().map(x=>({orig:x.n,nom:x.n,n:x.list.length,o:x.o}));rDirty=false;
  $('rMsg').textContent=rDraft.length?'':'Pas encore de pièce : ajoute une tâche (onglet Tâches) et indique sa pièce.';$('rMsg').className='hint';drawRooms()}
function drawRooms(){$('rList').innerHTML=rDraft.map((r,i)=>`<div class="rrow"><button type="button" data-rup="${i}" aria-label="Monter ${esc(r.nom)}" ${i?'':'disabled'}>↑</button><button type="button" data-rdn="${i}" aria-label="Descendre ${esc(r.nom)}" ${i<rDraft.length-1?'':'disabled'}>↓</button><input data-rn="${i}" value="${esc(r.nom)}" aria-label="Nom de la pièce" required><small>${r.n} tâche${r.n>1?'s':''}</small></div>`).join('')}
$('rFrm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const sw=(i,j)=>{rDirty=true;[rDraft[i],rDraft[j]]=[rDraft[j],rDraft[i]];drawRooms();$('rList').querySelector(`[data-r${j<i?'up':'dn'}="${j}"]`)?.focus()};
  if(b.dataset.rup!==undefined)sw(+b.dataset.rup,+b.dataset.rup-1);else if(b.dataset.rdn!==undefined)sw(+b.dataset.rdn,+b.dataset.rdn+1)});
$('rFrm').addEventListener('input',e=>{const i=e.target.dataset.rn;if(i!==undefined){rDraft[i].nom=e.target.value;rDirty=true}});
$('rCancel').addEventListener('click',()=>openRooms());
$('rFrm').addEventListener('submit',async e=>{e.preventDefault();
  if(rDraft.some(r=>!r.nom.trim())){$('rMsg').textContent='Chaque pièce doit avoir un nom.';$('rMsg').className='hint err';return}
  /* Ordre final : première apparition de chaque nom ; deux noms identiques = fusion. */
  const order=[],to=new Map();
  for(const r of rDraft){const k=norm(r.nom);let g=order.find(o=>o.k===k);if(!g){g={k,nom:r.nom.trim()};order.push(g)}to.set(r.orig,g)}
  /* On garde les numéros d'ordre existants tant que l'ordre des pièces ne change pas : seules les tâches des pièces renommées (ou fusionnées) sont réécrites. */
  for(const r of rDraft){const g=to.get(r.orig);if(g.o===undefined)g.o=r.o}
  const garde=order.every((g,i)=>i===0||g.o>order[i-1].o);
  const pid=cur,chg=[];
  for(const t of all){if(t.projet!==pid)continue;const g=to.get(t.piece);if(!g)continue;const po=garde?g.o:order.indexOf(g)+1;
    if(t.piece!==g.nom||num(t.pieceOrdre)!==po)chg.push([t,g.nom,po])}
  if(!chg.length){rDirty=false;openRooms();return}
  {const fus=order.length<rDraft.length,ren=rDraft.filter(r=>norm(r.nom)!==norm(r.orig)).length,pl=chg.length>1;
    const what=[ren?`${ren} pièce${ren>1?'s':''} renommée${ren>1?'s':''}`:'',fus?'deux pièces fusionnées':'',order.some((g,i)=>rDraft[i]&&norm(rDraft[i].nom)!==g.k)||!ren?'nouvel ordre des pièces':''].filter(Boolean).join(', ');
    if(!await confirmer('Enregistrer les pièces ?',`${what.charAt(0).toUpperCase()+what.slice(1)}. ${chg.length} tâche${pl?'s':''} ser${pl?'ont':'a'} mise${pl?'s':''} à jour.`,`Oui, enregistrer`))return}
  rDirty=false;const prev=chg.map(([t])=>[t,{piece:t.piece,pieceOrdre:t.pieceOrdre}]);
  for(const[t,n,po]of chg){t.piece=n;t.pieceOrdre=po}
  render();
  if(await writeMany(chg.map(c=>c[0]))){toast(`Pièces enregistrées · ${chg.length} tâche${chg.length>1?'s':''} mise${chg.length>1?'s':''} à jour`);suivreNoms(pid,to)}
  else{for(const[t,o]of prev)Object.assign(t,o);render()}});

/* Pièce renommée ou fusionnée : son enveloppe de budget (projets.env, par nom) et sa note du carnet (reglages/maison.notes,
   par nom en minuscules) suivent le nouveau nom. En cas de fusion, les enveloppes s'additionnent et les notes se suivent. */
async function suivreNoms(pid,to){const nv=o=>{const g=to.get(o);return g?g.nom:o};
  const p=projects.find(x=>x.id===pid);
  if(p&&p.env&&Object.keys(p.env).some(k=>nv(k)!==k)){const e={};for(const[k,v]of Object.entries(p.env)){const n=nv(k);e[n]=num(e[n])+num(v)}p.env=e;render();await save('projets',p.id,clean(p))}
  if(p&&p.mes&&Object.keys(p.mes).some(k=>nv(k)!==k)){const e={};for(const[k,v]of Object.entries(p.mes)){const n=nv(k),o=e[n];
    e[n]=o?{s:num(o.s)+num(v.s),h:Math.max(num(o.h),num(v.h))||MES0.h,po:num(o.po)+num(v.po),fe:num(o.fe)+num(v.fe)}:v}p.mes=e;render();await save('projets',p.id,clean(p))}
  const N=(maisonReg||{}).notes||{},mk=x=>norm(x).trim();let ch=false;const nn={...N};
  for(const[o]of to){const a=mk(o),b=mk(nv(o));if(a!==b&&N[a]){nn[b]=nn[b]&&nn[b]!==N[a]?nn[b]+'\n'+N[a]:N[a];delete nn[a];ch=true}}
  if(ch){maisonReg={...(maisonReg||{}),notes:nn};await save('reglages','maison',maisonReg)}}
/* ---------- Attribuer les tâches sans personne, en lot ---------- */
const freeTasks=pl=>tasks.filter(t=>t.cat!=='Achat'&&!t.fait&&!personOf(t)&&!t.art).map(t=>{const r=pl.res.get(t.id)||{parts:[]},w={};for(const x of r.parts)w[x.who]=(w[x.who]||0)+x.h;
  return{t,r,sug:Object.keys(w).sort((a,b)=>w[b]-w[a])[0]||''}}).sort((a,b)=>(a.r.start||'9999').localeCompare(b.r.start||'9999')||num(a.t.pieceOrdre)-num(b.t.pieceOrdre)||num(a.t.ordre)-num(b.t.ordre));
function openAttrib(){if(!canWrite)return;const fr=freeTasks(plan(cur)),P=people();
  $('atL').innerHTML=fr.map(({t,r,sug})=>`<div class="prr atr" data-atid="${esc(t.id)}"><div class="prt"><b>${esc(t.titre)}</b><small>${esc(t.piece)}${r.start?' · prévue '+(r.start===r.end?'le '+fmtJ(r.start):'du '+fmtJ(r.start)+' au '+fmtJ(r.end)):r.st==='bloque'?' · bloquée par un achat':''}${durTxt(t)?' · '+esc(durTxt(t)):''}</small></div>
    <label class="prs">Personne<select data-k="qui"><option value="">N’importe qui</option>${P.map(p=>`<option value="${esc(p.nom)}" ${p.nom===sug?'selected':''}>${esc(p.nom)}${p.nom===sug?' (proposé)':''}</option>`).join('')}<option value="__art">Un artisan</option></select></label></div>`).join('')||'<p class="hint">Toutes les tâches ont une personne.</p>';
  $('atDlg').showModal()}
$('atCancel').addEventListener('click',()=>$('atDlg').close());
$('atFrm').addEventListener('submit',async e=>{e.preventDefault();const chg=[];
  for(const r of $('atL').querySelectorAll('.atr')){const t=all.find(x=>x.id===r.dataset.atid),q=r.querySelector('[data-k=qui]').value;if(t&&q)chg.push([t,{qui:t.qui||'',art:!!t.art},q])}
  $('atDlg').close();if(!chg.length)return;
  for(const[t,,q]of chg){if(q==='__art'){t.qui='';t.art=true}else{t.qui=q;t.art=false}}render();
  const list=chg.map(c=>c[0]),back=()=>{for(const[t,o]of chg)Object.assign(t,o);render()};
  if(await writeMany(list))toast(`${list.length} tâche${list.length>1?'s':''} attribuée${list.length>1?'s':''}`,async()=>{back();await writeMany(list)});
  else back()});

/* ---------- Prix des achats, mis à jour en lot ---------- */
let prScope=null;
function openPrix(scope){if(!canWrite)return;prScope=scope;
  const ach=tasks.filter(t=>isAchat(t)||t.art).filter(t=>scope==='*sans'?!prevu(t):scope?t.piece===scope:true)
    .sort((a,b)=>num(a.pieceOrdre)-num(b.pieceOrdre)||num(a.ordre)-num(b.ordre));
  $('prT').textContent=scope==='*sans'?'Sans prix':scope?'Prix · '+scope:'Prix de tous les achats';
  $('prAdd').hidden=!scope||scope==='*sans';$('prAdd').textContent=scope&&scope!=='*sans'?'+ Ajouter un achat dans '+scope:'';
  let last='';
  $('prL').innerHTML=ach.length?ach.map(t=>{const g=scope&&scope!=='*sans'?'':t.piece!==last?(last=t.piece,`<div class="prg">${esc(t.piece)}</div>`):'';
    const deb=tasks.filter(x=>!x.fait&&needs(x,t.id));
    return g+`<div class="prr${prevu(t)?'':' np'}" data-prid="${esc(t.id)}"><div class="prt"><b>${esc(t.titre)}</b><small>${[t.mag,deb.length?'pour : '+deb.map(x=>x.titre).join(', '):''].filter(Boolean).map(esc).join(' · ')}</small></div>
      ${t.art?`<p class="prs prart">${ic('tool')} Artisan · ${t.fait?'travail fait':'travail à faire'}</p>`:`<label class="prs">Statut<select data-k="sa">${Object.entries(ST).map(([v,l])=>`<option value="${v}" ${(t.sa||'')===v?'selected':''}>${l}</option>`).join('')}</select></label>`}
      <label>Estimé (€)<input data-k="pe" type="number" min="0" step="1" inputmode="decimal" value="${num(t.pe)||''}" placeholder="?"></label>
      <label>Payé (€)<input data-k="pp" type="number" min="0" step="1" inputmode="decimal" value="${num(t.pp)||''}"></label></div>`}).join('')
    :`<p class="hint">${scope==='*sans'?'Tout a un prix.':'Aucun achat dans cette pièce pour l’instant.'}</p>`;
  prSum();$('prDlg').showModal();const f=$('prL').querySelector('.np input[data-k=pe]')||$('prL').querySelector('input');if(f)f.focus()}
function prSum(){let e=0,p=0,n=0,k=0;for(const r of $('prL').querySelectorAll('.prr')){const pe=num(r.querySelector('[data-k=pe]').value),pp=num(r.querySelector('[data-k=pp]').value);
    e+=pp||pe;p+=pp;k++;if(!pe&&!pp)n++;r.classList.toggle('np',!pe&&!pp)}
  $('prS').innerHTML=k?`Total : <b>${eur(e)}</b> prévus · <b>${eur(p)}</b> payés · reste <b>${eur(e-p)}</b>${n?` · <span style="color:var(--amb)">${n} sans prix</span>`:''}`:''}
$('prL').addEventListener('input',prSum);
$('prCancel').addEventListener('click',()=>$('prDlg').close());
$('prAdd').addEventListener('click',()=>{const pc=prScope;$('prDlg').close();openDlg(null,{piece:pc,cat:'Achat'})});
$('prFrm').addEventListener('submit',async e=>{e.preventDefault();const chg=[];
  for(const r of $('prL').querySelectorAll('.prr')){const t=all.find(x=>x.id===r.dataset.prid);if(!t)continue;
    const sel=r.querySelector('[data-k=sa]'),nx={pe:num(r.querySelector('[data-k=pe]').value),pp:num(r.querySelector('[data-k=pp]').value),sa:sel?sel.value:(t.sa||'')};
    if(t.cat==='Achat'&&nx.sa!==(t.sa||'')){nx.fait=nx.sa==='recu';nx.faitLe=nx.fait?today():''}
    if(Object.keys(nx).some(k=>k==='sa'?nx.sa!==(t.sa||''):k==='fait'?nx.fait!==!!t.fait:k==='faitLe'?false:nx[k]!==num(t[k])))chg.push([t,nx,clean(t)])}
  $('prDlg').close();if(!chg.length)return;
  for(const[t,nx]of chg)Object.assign(t,nx);render();
  const list=chg.map(c=>c[0]);
  if(await writeMany(list))toast(`${list.length} achat${list.length>1?'s':''} mis à jour`,async()=>{for(const[t,,o]of chg)remet(t,o);render();await writeMany(list)});
  else{for(const[t,,o]of chg)remet(t,o);render()}});
/* enveloppe d'une pièce, modifiée dans le tableau */
$('vAchats').addEventListener('change',async e=>{const i=e.target.closest('[data-env]');if(!i)return;const p=curProj();if(!p||!canWrite)return;
  const n=i.dataset.env,v=num(i.value),prev={...(p.env||{})};if(v===num(prev[n]))return;p.env={...prev,[n]:v};if(!v)delete p.env[n];render();
  if(await save('projets',p.id,clean(p)))toast(v?`Enveloppe « ${n} » : ${eur(v)}`:`Enveloppe « ${n} » retirée`,async()=>{p.env=prev;render();await save('projets',p.id,clean(p))});else{p.env=prev;render()}});
/* clic sur une ligne du tableau, le lien « sans prix » ou un chiffre */
$('vAchats').addEventListener('click',e=>{const el=e.target.closest('[data-prix]');if(el&&!e.target.closest('input'))openPrix(el.dataset.prix)});
$('vAchats').addEventListener('keydown',e=>{const el=e.target.closest&&e.target.closest('tr[data-prix],.kpi[data-prix]');if(el&&e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openPrix(el.dataset.prix)}});

/* ---------- Temps réel d'une tâche ---------- */
let hrId=null;
function openHr(id){const t=all.find(x=>x.id===id);if(!t||!canWrite)return;hrId=id;
  $('hrT').textContent=`« ${t.titre} » était estimée à ${fmtH(num(t.min),num(t.max))}. Le planning s’en sert pour corriger les durées des tâches suivantes.`;
  const mn=num(t.min),mx=num(t.max)||mn,v=[...new Set([mn,(mn+mx)/2,mx,mx*1.5,mx*2].map(x=>Math.round(x*2)/2).filter(x=>x>0))];
  $('hrP').innerHTML=v.map(x=>`<button type="button" data-hr="${x}">${x===mn&&mn===mx?'Comme prévu, ':''}${hh(x)}</button>`).join('');
  $('hrV').value=num(t.hr)||'';$('hrDlg').showModal();$('hrV').focus()}
$('hrP').addEventListener('click',e=>{const b=e.target.closest('[data-hr]');if(!b)return;$('hrV').value=b.dataset.hr;for(const x of $('hrP').children)x.classList.toggle('on',x===b)});
/* « C'est commandé » : la date de livraison, et l'aperçu des tâches qui entrent dans le planning avant de valider. */
let cmdId='',cmdN=null;
function cmdSim(a,liv){const att=new Set();{const pl=plan();for(const t of all){const r=pl.res.get(t.id);if(r&&r.st==='attente')att.add(t.id)}}
  const o={sa:a.sa,liv:a.liv,fait:a.fait};a.sa='commande';a.liv=liv||'';a.fait=false;planMemo.clear();const pl=plan(),out=[];
  for(const id of att){const r=pl.res.get(id),t=all.find(x=>x.id===id);if(t&&r&&r.start)out.push({t,d:r.start,who:[...new Set(r.parts.map(x=>x.who))]})}
  Object.assign(a,o);planMemo.clear();return out.sort((x,y)=>x.d.localeCompare(y.d))}
function cmdDraw(){const a=all.find(x=>x.id===cmdId);if(!a)return;const L=cmdSim(a,$('cmdLiv').value);cmdN=L;
  const enc=all.filter(t=>!t.fait&&needs(t,a.id)&&!L.some(x=>x.t.id===t.id));
  $('cmdP').innerHTML=(L.length?`<div class="lnkl">${ic('unlock')}<b>${L.length} tâche${L.length>1?'s entrent':' entre'} dans le planning</b></div><ul>${L.map(x=>`<li>${esc(x.t.titre)}<em>${fmtJ(x.d)}${x.who.length?' · '+esc(x.who.join(', ')):''}</em></li>`).join('')}</ul>`:'<p class="hint">Aucune tâche n’attendait seulement cet achat.</p>')
    +(enc.length?`<p class="hint">${enc.map(t=>'« '+esc(t.titre)+' »').join(', ')} attend${enc.length>1?'ent':''} encore un autre achat.</p>`:'')}
function openCmd(a){cmdId=a.id;$('cmdT').textContent=`« ${a.titre} » : c’est commandé`;$('cmdLiv').value=a.liv||addD(today(),delai(a));cmdDraw();$('cmdDlg').showModal()}
$('cmdLiv').addEventListener('input',cmdDraw);
$('cmdCancel').addEventListener('click',()=>$('cmdDlg').close());
$('cmdFrm').addEventListener('submit',e=>{e.preventDefault();const a=all.find(x=>x.id===cmdId);$('cmdDlg').close();if(!a)return;const L=cmdN||[],liv=$('cmdLiv').value;
  change(a,{sa:'commande',liv,fait:false,faitLe:''},`« ${a.titre} » : commandé`+(L.length?` — ${L.length} tâche${L.length>1?'s ajoutées':' ajoutée'} au planning à partir du ${fmtJ(L[0].d)}`:''))});
$('hrCancel').addEventListener('click',()=>$('hrDlg').close());
$('hrFrm').addEventListener('submit',async e=>{e.preventDefault();const t=all.find(x=>x.id===hrId);$('hrDlg').close();if(!t)return;
  t.hr=num($('hrV').value);render();if(await write(t.id,clean(t)))toast('Temps passé noté : '+hh(t.hr))});

/* ---------- Disponibilités ---------- */
let dDraft=null,dDirty=false,rDirty=false,sDirty=false,regFor='';
function openDispo(){if(!canWrite)return;const src=dsp();dDraft=JSON.parse(JSON.stringify(src));delete dDraft.defaut;delete dDraft.ancien;delete dDraft.g;dDraft.exc=dDraft.exc||[];
  for(const p of dDraft.personnes)p.orig=p.nom;
  dDirty=false;drawDispo();
  const old=Object.keys(dispoBy).length&&!(dispo&&dispo.g);
  $('dMsg').textContent=src.ancien?`Reprises des heures enregistrées pour « ${(projects.find(p=>p.id===src.ancien)||{}).nom||'un chantier'} ». Elles valent maintenant pour tous tes chantiers : vérifie-les, puis enregistre.`
    :src.defaut?'Valeurs par défaut, pas encore enregistrées.':old?'Les heures valent maintenant pour tous tes chantiers : vérifie-les, puis enregistre.':'';$('dMsg').className='hint'}
function drawDispo(){
  /* Une carte par personne : en semaine / le week-end ; « jour par jour » pour un horaire qui varie (ouvert d'office dans ce cas). */
  const same=a=>a.every(x=>num(x)===num(a[0]));
  $('dRows').innerHTML=dDraft.personnes.map((p,i)=>{const se=p.h.slice(0,5),we=p.h.slice(5),vr=!same(se)||!same(we);
    return`<div class="dp"><div class="dph"><input data-pn="${i}" value="${esc(p.nom)}" aria-label="Prénom" placeholder="Prénom"><button type="button" class="x" data-pdel="${i}" aria-label="Retirer ${esc(p.nom)}">✕</button></div>
      <div class="dpq"><label>En semaine<span class="qn"><input data-pw="${i}-s" type="number" min="0" max="24" step="0.5" inputmode="decimal" value="${same(se)?num(se[0]):''}" placeholder="${same(se)?'0':'varie'}"> h/jour</span></label>
        <label>Le week-end<span class="qn"><input data-pw="${i}-w" type="number" min="0" max="24" step="0.5" inputmode="decimal" value="${same(we)?num(we[0]):''}" placeholder="${same(we)?'0':'varie'}"> h/jour</span></label></div>
      <details class="dpd"${vr?' open':''}><summary>Jour par jour</summary><div class="dpj">${[0,1,2,3,4,5,6].map(j=>`<label>${JOURS[j]}<input class="h" data-ph="${i}-${j}" type="number" min="0" max="24" step="0.5" inputmode="decimal" value="${num(p.h[j])}" aria-label="${esc(p.nom)}, ${JOURS[j]}"></label>`).join('')}</div></details>
      <small class="dpt">${hh(p.h.reduce((a,b)=>a+num(b),0))} par semaine</small></div>`}).join('');
  $('dExc').innerHTML=dDraft.exc.map((x,i)=>`<tr><td><input type="date" data-e1="${i}" value="${esc(x.du)}" aria-label="Du"></td><td><input type="date" data-e2="${i}" value="${esc(x.au)}" aria-label="Au"></td><td><select data-eq="${i}" aria-label="Qui"><option value="">Tout le monde</option>${dDraft.personnes.filter(p=>p.nom).map(p=>`<option ${norm(p.nom)===norm(x.qui)?'selected':''}>${esc(p.nom)}</option>`).join('')}</select></td><td><input class="h" type="number" min="0" max="24" step="0.5" inputmode="decimal" data-eh="${i}" value="${num(x.h)}" aria-label="Heures par jour"></td><td><button type="button" class="x" data-edel="${i}" aria-label="Retirer l’exception">✕</button></td></tr>`).join('')
    ||'<tr><td colspan="5" style="color:var(--mute);padding:8px 4px">Aucune exception.</td></tr>';
}
$('dFrm').addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.pn!==undefined){const p=dDraft.personnes[d.pn],old=p.nom;p.nom=t.value.trim();for(const x of dDraft.exc)if(old&&norm(x.qui)===norm(old))x.qui=p.nom;drawDispo()}
  else if(d.ph){const[i,j]=d.ph.split('-');dDraft.personnes[i].h[j]=Math.min(24,num(t.value));drawDispo()}
  else if(d.pw){const[i,k]=d.pw.split('-'),v=Math.min(24,num(t.value)),h=dDraft.personnes[i].h;if(t.value!=='')for(const j of k==='s'?[0,1,2,3,4]:[5,6])h[j]=v;drawDispo()}
  else if(d.e1!==undefined)dDraft.exc[d.e1].du=t.value;else if(d.e2!==undefined)dDraft.exc[d.e2].au=t.value;
  else if(d.eq!==undefined)dDraft.exc[d.eq].qui=t.value;else if(d.eh!==undefined)dDraft.exc[d.eh].h=Math.min(24,num(t.value))});
$('dFrm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.pdel!==undefined||b.dataset.edel!==undefined||b.id==='dAddP'||b.id==='dAddE')dDirty=true;
  if(b.dataset.pdel!==undefined){dDraft.personnes.splice(b.dataset.pdel,1);drawDispo()}
  else if(b.dataset.edel!==undefined){dDraft.exc.splice(b.dataset.edel,1);drawDispo()}
  else if(b.id==='dAddP'){dDraft.personnes.push({nom:'',h:[0,0,0,0,0,0,0]});drawDispo();$('dRows').querySelector('.dp:last-child input').focus()}
  else if(b.id==='dAddE'){const t=today();dDraft.exc.push({du:t,au:t,qui:'',h:0});drawDispo()}});
$('dCancel').addEventListener('click',()=>{dDirty=false;$('hmDlg').close()});
for(const ev of['input','change'])$('dFrm').addEventListener(ev,()=>{dDirty=true});
$('dFrm').addEventListener('submit',async e=>{e.preventDefault();
  const ps=dDraft.personnes.filter(p=>p.nom),noms=ps.map(p=>norm(p.nom));
  const err=t=>{$('dMsg').textContent=t;$('dMsg').className='hint err'};
  if(!ps.length)return err('Ajoute au moins un Homie.');
  if(new Set(noms).size!==noms.length)return err('Deux Homies ont le même nom.');
  const exc=dDraft.exc.filter(x=>x.du).map(x=>({du:x.au&&x.au<x.du?x.au:x.du,au:x.au&&x.au<x.du?x.du:(x.au||x.du),qui:x.qui||'',h:num(x.h)})).sort((a,b)=>a.du.localeCompare(b.du));
  const d={personnes:ps.map(p=>({nom:p.nom,h:[0,1,2,3,4,5,6].map(j=>num(p.h[j]))})),exc};
  /* Une personne renommée : ses tâches suivent, dans tous les projets (après confirmation). */
  const rn=ps.filter(p=>p.orig&&norm(p.orig)!==norm(p.nom));
  const moved=all.filter(t=>rn.some(r=>norm(t.qui)===norm(r.orig)));
  if(moved.length){const pl=moved.length>1;
    if(!await confirmer('Renommer aussi dans les tâches ?',rn.map(r=>`« ${r.orig} » devient « ${r.nom} »`).join(', ')+`. ${moved.length} tâche${pl?'s':''} ser${pl?'ont':'a'} mise${pl?'s':''} à jour avec le nouveau nom.`,`Oui, mettre à jour ${moved.length} tâche${pl?'s':''}`))return}
  const prevD=dispo;dispo={...d,g:true};
  const prev=moved.map(t=>[t,clean(t)]);
  for(const t of moved){const r=rn.find(r=>norm(t.qui)===norm(r.orig));t.qui=r.nom}
  dDirty=false;$('hmDlg').close();render();
  if(!await save('reglages','dispo',dispo)){dispo=prevD;render();return}
  renomHomies(rn);
  if(moved.length){if(await writeMany(moved))toast(`Heures des Homies enregistrées · ${moved.length} tâche${moved.length>1?'s':''} mise${moved.length>1?'s':''} à jour`);else{for(const[t,o]of prev)Object.assign(t,o);render()}}
  else toast('Heures des Homies enregistrées, planning recalculé');
});

/* ---------- Export CSV (sauvegarde) ---------- */
$('bExport').addEventListener('click',()=>{
  const tous=view()==='accueil',src=tous?all:tasks,pn=id=>(projects.find(p=>p.id===id)||{}).nom||'',po=id=>num((projects.find(p=>p.id===id)||{}).ordre);
  const cols=[['projet','Chantier'],['piece','Pièce'],['titre','Tâche'],['qui','Personne'],['cat','Catégorie'],['min','Durée min (h)'],['max','Durée max (h)'],['hr','Temps réel (h)'],['fait','Fait'],['faitLe','Fait le'],['date','Date prévue'],['debut','À partir du'],['mag','Magasin'],['sa','Statut achat'],['pe','Prix estimé'],['pp','Prix payé'],['liv','Livraison'],['note','Note']];
  const cell=v=>{v=v===true?'oui':v===false?'non':String(v??'');return /[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const rows=[...src].sort((a,b)=>po(a.projet)-po(b.projet)||num(a.pieceOrdre)-num(b.pieceOrdre)||num(a.ordre)-num(b.ordre)).map(t=>cols.map(([k])=>cell(k==='sa'?ST[t.sa||'']:k==='projet'?pn(t.projet):t[k])).join(';'));
  const csv='﻿'+[cols.map(c=>c[1]).join(';'),...rows].join('\r\n');
  const slug=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'projet';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='homesoon-'+(tous?'tous-les-chantiers':slug(pn(cur)))+'-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
});

