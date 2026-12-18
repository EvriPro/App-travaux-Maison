/* HomeSoon — Enregistrement dans Supabase, journal d’erreurs, clics et menus.
   Fichier 8 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Enregistrement dans Supabase ---------- */
/* VER : date de dernière modification de chaque fiche, telle que lue en base. Si un autre Homie l'a changée entre-temps,
   on ne l'écrase pas : on recharge sa version et on prévient (sinon le dernier qui enregistre effacerait l'autre sans le dire). */
const VER=new Map(),verK=(c,id)=>c+'/'+id;
function noteVer(rows){for(const r of rows||[])if(r&&r.id&&r.updated_at)VER.set(verK(r.collection||'tasks',r.id),r.updated_at)}
/* Les enregistrements d'une même fiche partent l'un après l'autre (deux clics rapides ne se marchent pas dessus). */
const SAVEQ=new Map();
function save(collection,id,data,del){const k=verK(collection,id),p=(SAVEQ.get(k)||Promise.resolve()).then(()=>save1(collection,id,data,del)),fin=p.catch(()=>{});
  SAVEQ.set(k,fin);fin.then(()=>{if(SAVEQ.get(k)===fin)SAVEQ.delete(k)});return p}
/* Journal d'erreurs : chaque souci (enregistrement refusé, plantage de la page) est noté en base, dans la table « erreurs »,
   pour qu'on puisse le corriger sans attendre qu'on nous le signale. Seulement le message d'erreur, jamais le contenu du chantier. */
let jN=0;
function journal(ou,msg){try{if(!sb||!started||jN>=20)return;jN++;
  Promise.resolve(sb.from('erreurs').insert({ou:String(ou).slice(0,60),message:String(msg||'').slice(0,500),page:location.hash.slice(0,40),appareil:navigator.userAgent.slice(0,200)})).catch(()=>{})}catch(e){}}
window.addEventListener('error',e=>journal('page',(e.message||'')+' @'+String(e.filename||'').split('/').pop()+':'+(e.lineno||'')));
window.addEventListener('unhandledrejection',e=>journal('promesse',(e.reason&&e.reason.message)||String(e.reason)));
async function save1(collection,id,data,del){
  if(!sb||!canWrite){toast('Pas de connexion : ce changement n’est pas enregistré.');return false}
  const k=verK(collection,id),vu=VER.get(k),now=new Date().toISOString();
  const q=del?sb.from('docs').delete().match(R({collection,id}))
             :vu?sb.from('docs').update({data,updated_at:now}).match(R({collection,id})).eq('updated_at',vu).select('collection,id,updated_at')
             :sb.from('docs').upsert(R({collection,id,data,updated_at:now}),UPS()).select('collection,id,updated_at');
  const {data:rows,error}=await q;
  if(error){console.error(error);journal('enregistrement',error.message);const exp=/JWT|auth|401|403/i.test(error.message||'');toast(exp?'Ta connexion a expiré : ce changement n’est pas enregistré.':pleinTxt(error)||'Ce changement n’a pas pu être enregistré. Vérifie ta connexion et réessaie.',null,exp?{label:'Me reconnecter',fn:async()=>{await sb.auth.signOut();location.reload()}}:null);return false}
  if(del){VER.delete(k);return true}
  if(vu&&Array.isArray(rows)&&!rows.length){ /* modifiée (ou supprimée) entre-temps par quelqu'un d'autre */
    await loadAll();const t=collection==='tasks'?all.find(x=>x.id===id):null;
    toast(t?`Quelqu’un vient de modifier « ${t.titre||'cette tâche'} » en même temps que toi : j’affiche sa version. Refais ton changement si besoin.`:'Quelqu’un vient de modifier ou de supprimer cette fiche en même temps que toi : j’affiche la version à jour. Refais ton changement si besoin.');
    return false}
  noteVer(rows);return true;
}
const write=(id,data,del)=>save('tasks',id,data,del);
/* Un Homie renommé : ce téléphone (« c'est moi », notifications) et les téléphones du foyer abonnés à son programme suivent le nouveau nom. */
function renomHomies(rn){if(!rn.length)return;
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k.startsWith('hs_moi_')||k==='hs_notif_pers')){const v=localStorage.getItem(k),r=rn.find(r=>norm(r.orig)===norm(v));if(r&&v)localStorage.setItem(k,r.nom)}}}catch(e){}
  if(notif.pers){const r=rn.find(r=>norm(r.orig)===norm(notif.pers));if(r)notif.pers=r.nom}
  if(sb&&FOYER)for(const r of rn)sb.rpc('renommer_homie',{f:FOYER,ancien:r.orig,nouveau:r.nom}).then(x=>{if(x&&x.error)console.error(x.error)},e=>console.error(e))}
/* Place maximale du foyer atteinte (place_foyer.sql) : la base l'explique elle-même, on montre son message. */
const pleinTxt=e=>{const m=String(e&&e.message||'');return /place maximale|nombre maximal/.test(m)?m:''};
/* Plusieurs tâches d'un coup, uniquement à la suite d'une action explicite (renommage, réorganisation). */
async function writeMany(list){
  if(!sb||!canWrite){toast('Pas de connexion : modification non enregistrée.');return false}
  const now=new Date().toISOString();
  const {data:rows,error}=await sb.from('docs').upsert(list.map(t=>R({collection:'tasks',id:t.id,data:clean(t),updated_at:now})),UPS()).select('collection,id,updated_at');
  if(!error)noteVer(rows);
  if(error){console.error(error);journal('enregistrement',error.message);toast(pleinTxt(error)||'Ces changements n’ont pas pu être enregistrés. Vérifie ta connexion et réessaie.');return false}
  return true;
}
async function monFoyer(){
  /* Nouvelle base : chaque compte appartient à un foyer. Ancienne base (pas de table membres) : on continue sans. */
  const {data,error}=await sb.from('membres').select('foyer_id,role').order('created_at').limit(1);
  if(error||!data||!data.length){FOYER=null;ROLE=null}else{FOYER=data[0].foyer_id;ROLE=data[0].role}
  $('bInv').hidden=!FOYER;$('bDelMe').hidden=!FOYER;
}
async function loadAll(){
  /* Supabase rend au plus 1 000 lignes par lecture : on lit par paquets jusqu'au bout. */
  let data=[],error=null;
  for(let i=0;;i+=1000){let qd=sb.from('docs').select('collection,id,data,updated_at');if(FOYER)qd=qd.eq('foyer_id',FOYER);
    const r=await qd.order('collection').order('id').range(i,i+999);if(r.error){error=r.error;break}const d=r.data||[];data=data.concat(d);if(d.length<1000)break}
  if(error){console.error(error);journal('chargement',error.message);const exp=/JWT|auth|401|403/i.test(error.message||'');$('sync').textContent=exp?'Ta connexion a expiré : reconnecte-toi (Mon compte → Se déconnecter, puis reconnecte-toi).':'Impossible de charger tes données. Vérifie ta connexion internet puis recharge la page.';toast(exp?'Ta connexion a expiré.':'Impossible de charger tes données.',null,{label:exp?'Me reconnecter':'Recharger',fn:exp?async()=>{await sb.auth.signOut();location.reload()}:()=>location.reload()});return}
  VER.clear();noteVer(data);
  /* Une fiche abîmée (photo vide, liste qui n'en est pas une…) ne doit jamais empêcher d'ouvrir HomeSoon (tests exploratoires du 11 déc.). */
  all=data.filter(r=>r.collection==='tasks').map(r=>{const t={...(r.data&&typeof r.data==='object'&&!Array.isArray(r.data)?r.data:{}),id:r.id};
    if(t.photos!==undefined)t.photos=Array.isArray(t.photos)?t.photos.filter(p=>p&&typeof p.p==='string'):[];return t});
  projects=data.filter(r=>r.collection==='projets').map(r=>({...r.data,id:r.id}));
  const dz=data.find(r=>r.collection==='reglages'&&r.id==='dispo');dispo=dz&&dz.data&&Array.isArray(dz.data.personnes)?{exc:[],...dz.data}:null;
  etapesBy={};etpC.clear();for(const r of data)if(r.collection==='reglages'&&r.id.startsWith('etapes_')&&r.data&&Array.isArray(r.data.etapes))etapesBy[r.id.slice(7)]=r.data.etapes;
  notifsReg=(data.find(r=>r.collection==='reglages'&&r.id==='notifs')||{}).data||null;maisonReg=(data.find(r=>r.collection==='reglages'&&r.id==='maison')||{}).data||null;
  dispoBy={};for(const r of data)if(r.collection==='reglages'&&r.id.startsWith('dispo_')&&r.data&&Array.isArray(r.data.personnes))dispoBy[r.id.slice(6)]={exc:[],...r.data};
  /* Anciennes données sans chantier : un chantier « Maison » est montré, et les tâches sans chantier y sont rangées,
     en mémoire seulement (rien n'est écrit en base sans action de l'utilisateur). */
  if(!projects.length&&all.length){
    const b=data.find(r=>r.collection==='reglages'&&r.id==='budget');
    projects.push({id:DEF,nom:'Maison',ordre:1,archive:false,plafond:b?num(b.data.plafond):0,cree:today()}); /* en mémoire : enregistré au premier changement */
  }
  const home=projects.some(p=>p.id===DEF)?DEF:projects.length?[...projects].sort(byOrd)[0].id:'';
  for(const t of all)if(!t.projet&&home)t.projet=home; /* en mémoire seulement : rien n'est écrit en base sans action de l'utilisateur */
  notifCheck();
  $('sync').textContent=(ENV==='test'?'BASE DE TEST · ':'')+(FOYER?'Enregistré en ligne · partagé avec ton foyer':'Enregistré en ligne · partagé avec les membres invités');
  render();
}
const scheduleReload=()=>{clearTimeout(reloadT);reloadT=setTimeout(loadAll,300)};

const clean=t=>{const o={...t};delete o.id;return o};
async function change(t,nx,msg,x,y){const prev=clean(t),back=()=>{for(const k of Object.keys(nx))delete t[k];Object.assign(t,prev);render()};Object.assign(t,nx);render();
  if(await write(t.id,clean(t)))toast(msg,async()=>{back();await write(t.id,prev)},x,y);else back()} /* pas enregistré : l'écran revient comme avant (le message d'erreur reste) */

document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.closest('#fCtx')&&!b.dataset.ed)$('dlg').close();
  if(b.closest('#fCtx')&&b.dataset.ed){$('dlg').close();openDlg(b.dataset.ed);return}
  const seg=b.closest('.seg');if(seg)seg.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  if(b.dataset.s){st.s=b.dataset.s;render()}
  else if(b.dataset.a){st.a=b.dataset.a;render()}
  else if(b.dataset.g){st.g=b.dataset.g;render()}
  else if(b.dataset.ck){if(!canWrite)return;const t=all.find(x=>x.id===b.dataset.ck);if(!t)return;const f=!t.fait;const nx={fait:f,faitLe:f?today():''};
    if(t.cat==='Achat'){if(f)nx.sa='recu';else if(t.sa==='recu')nx.sa=''}
    change(t,nx,f?'« '+t.titre+' » '+(t.cat==='Achat'?'reçu':'fait'):'Remis à faire',f&&(t.cat==='Achat'||t.art)?payX(t):f&&isWork(t)?{label:'Noter le temps passé',fn:()=>openHr(t.id)}:null,f&&t.cat!=='Achat'&&photosOk()?{label:'📷 Photo',fn:()=>pickPhoto(t.id)}:null)}
  else if(b.dataset.sa!==undefined){if(!canWrite)return;const t=all.find(x=>x.id===b.dataset.id);if(!t||(t.sa||'')===b.dataset.sa)return;const nx={sa:b.dataset.sa};
    if(t.cat==='Achat'){nx.fait=b.dataset.sa==='recu';nx.faitLe=nx.fait?today():''}
    change(t,nx,'« '+t.titre+' » : '+ST[b.dataset.sa].toLowerCase(),b.dataset.sa==='recu'?payX(t):null)}
  else if(b.dataset.buy!==undefined)goTo('wBuy');
  else if(b.dataset.moi!==undefined){LS.set('hs_moi_'+cur,b.dataset.moi);render()}
  else if(b.dataset.attrib!==undefined)openAttrib();
  else if(b.dataset.newproj!==undefined)openGuide();
  else if(b.dataset.pup||b.dataset.pdn){const act=actives(),i=act.findIndex(p=>p.id===(b.dataset.pup||b.dataset.pdn)),j=b.dataset.pup?i-1:i+1;if(i<0||j<0||j>=act.length)return;
    const a=act[i],c=act[j],oa=num(a.ordre),oc=num(c.ordre),na=oc===oa?oa+(j>i?1:-1):oc;a.ordre=na;c.ordre=oa;render();
    if(await save('projets',a.id,clean(a))&&await save('projets',c.id,clean(c)))toast(`« ${a.nom} » passe en priorité ${j+1} — planning recalculé`,async()=>{a.ordre=oa;c.ordre=oc;render();await save('projets',a.id,clean(a));await save('projets',c.id,clean(c))});
    else{a.ordre=oa;c.ordre=oc;render()}}
  else if(b.dataset.newroom2!==undefined){location.hash='#taches';pieceOpen='';setTimeout(openRoomDlg,80)}
  else if(b.dataset.sortir!==undefined){$('kSortir').classList.toggle('open');render()}
  else if(b.dataset.msave!==undefined){const p=curProj();if(!p||!canWrite)return;const a=num($('mArg').value),r=num($('mRent').value);if(!a&&!r){$('mRent').focus();return}
    const old={argent:p.argent,rentree:p.rentree};p.argent=a;p.rentree=r;render();
    if(await save('projets',p.id,clean(p)))toast('Achats étalés selon votre argent',async()=>{Object.assign(p,old);render();await save('projets',p.id,clean(p))})}
  else if(b.dataset.mchg!==undefined){location.hash='#reglages';setTimeout(()=>{const x=$('sArg');if(x){x.scrollIntoView({block:'center'});x.focus()}},120)}
  else if(b.dataset.ryok!==undefined){LS.set('hs_ryok_'+cur,b.dataset.ryok);render()}
  else if(b.dataset.rattrape!==undefined){const t=today(),sat=addD(t,(5-wd(t)+7)%7||7);openHomies({exc:{du:sat,au:sat,qui:'',h:6},msg:'Une journée de rattrapage a été ajoutée samedi prochain : ajuste-la puis enregistre.'})}
  else if(b.dataset.later!==undefined){const t=all.find(x=>x.id===b.dataset.later);if(!t)return;const r=plan(cur).res.get(t.id),st=(r&&r.start)||today(),nd=addD(st>today()?st:today(),1);
    change(t,t.date?{date:nd}:{debut:nd},`« ${t.titre} » repoussée au ${fmtJ(nd)} — le planning s’est recalé`)}
  else if(b.dataset.bloque!==undefined||b.dataset.addf!==undefined){openDlg(b.dataset.bloque||b.dataset.addf);lnOpen('four');$('fFourIn').focus()}
  else if(b.dataset.relie){const [aid,tid]=b.dataset.relie.split('|'),a=all.find(x=>x.id===aid),t=all.find(x=>x.id===tid);if(!a||!t||!canWrite)return;
    const ids=[...besoins(t).filter(x=>x!==aid),aid];change(t,{attends:ids,attend:ids[0]},`« ${a.titre} » : il faut l’avoir avant « ${t.titre} »`)}
  else if(b.dataset.relmenu){const a=all.find(x=>x.id===b.dataset.relmenu);if(!a||!canWrite)return;closeMenus();const ts=all.filter(t=>t.projet===cur&&t.piece===a.piece&&t.cat!=='Achat'&&!t.fait);
    const m=document.createElement('div');m.className='lmenu';m.id='lMenu';m.innerHTML=ts.map(t=>`<button type="button" data-relie="${esc(a.id)}|${esc(t.id)}">${esc(t.titre)}</button>`).join('')||'<span style="padding:8px">Aucun travail dans cette pièce</span>';
    document.body.appendChild(m);const r=b.getBoundingClientRect();m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=(r.bottom+4)+'px'}
  else if(b.dataset.acmd!==undefined){const a=all.find(x=>x.id===b.dataset.acmd);if(!a||!canWrite)return;openCmd(a)}
  else if(b.dataset.arecu!==undefined){const a=all.find(x=>x.id===b.dataset.arecu);if(!a||!canWrite)return;change(a,{sa:'recu',fait:true,faitLe:today()},`« ${a.titre} » : reçu`,payX(a))}
  else if(b.dataset.sacyc!==undefined){const t=all.find(x=>x.id===b.dataset.sacyc);if(!t||!canWrite)return;const nx={sa:{'':'commande',commande:'recu',recu:''}[t.sa||'']};
    if(nx.sa==='commande'&&all.some(x=>!x.fait&&needs(x,t.id))){openCmd(t);return}
    if(nx.sa==='recu'){nx.fait=true;nx.faitLe=today()}else{nx.fait=false;nx.faitLe=''}change(t,nx,'« '+t.titre+' » : '+ST[nx.sa].toLowerCase(),nx.sa==='recu'?payX(t):null)}
  else if(b.dataset.piece!==undefined){pieceOpen=b.dataset.piece;render();scrollTo(0,0)}
  else if(b.dataset.newroom!==undefined)openRoomDlg();
  else if(b.dataset.banx!==undefined){LS.set('hs_ban_'+cur,'1');render()}
  else if(b.dataset.newtask!==undefined)openDlg(null);
  else if(b.dataset.allal!==undefined){alAll=true;render()}
  else if(b.dataset.goroom!==undefined){pieceOpen=b.dataset.goroom;if(location.hash==='#taches'){render();scrollTo(0,0)}else location.hash='#taches'}
  else if(b.dataset.gopers!==undefined){const n=b.dataset.gopers;if(!canWrite)return;openHomies();
    setTimeout(()=>{const i=[...document.querySelectorAll('#dRows [data-pn]')].find(x=>norm(x.value)===norm(n));if(i){i.focus();const c=i.closest('.dp');c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash')}},80)}
  else if(b.dataset.day!==undefined){selD=b.dataset.day===selD?'':b.dataset.day;render();if(selD)goTo('dSec')}
  else if(b.dataset.gnav!==undefined){gOff=b.dataset.gnav==='0'?0:gOff+Number(b.dataset.gnav);render()}
  else if(b.dataset.popen){setCur(b.dataset.popen);location.hash='#soonai'}
  else if(b.dataset.prioedit!==undefined){const on=$('pList').classList.toggle('ordre');b.textContent=on?'Terminé':'Changer l’ordre';b.setAttribute('aria-pressed',on)}
  else if(b.dataset.dispo!==undefined)openHomies();
  else if(b.dataset.free!==undefined){const t=all.find(x=>x.id===b.dataset.gt);if(!t)return;freeMenu(b,t)}
  else if(b.dataset.ed)openDlg(b.dataset.ed);
});
/* Menu d'une tâche sans personne, dans le planning : l'attribuer, ou ouvrir sa fiche. */
function freeMenu(btn,t){closeMenus();const m=document.createElement('div');m.className='lmenu';m.id='lMenu';
  m.innerHTML=`<p class="lmh">« ${esc(t.titre)} »<br><small>personne n’est désigné : à qui l’attribuer ?</small></p>`+people().map(p=>`<button type="button" data-mq="${esc(p.nom)}">${badge(p.nom)} ${esc(p.nom)}${p.nom===btn.dataset.free?' <small>(proposé)</small>':''}</button>`).join('')+`<button type="button" data-mq="__art">${ic('tool')} Un artisan</button><button type="button" data-mopen>Ouvrir la fiche</button>`;
  document.body.appendChild(m);const r=btn.getBoundingClientRect();m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';
  m.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;closeMenus();if(b.dataset.mopen!==undefined)openDlg(t.id);else if(b.dataset.mq==='__art')change(t,{qui:'',art:true},`« ${t.titre} » : confiée à un artisan`);else change(t,{qui:b.dataset.mq},`« ${t.titre} » attribuée à ${b.dataset.mq}`)})}
/* Cliquer sur une tâche l'ouvre ; la case à cocher et les liens gardent leur rôle. */
document.addEventListener('click',e=>{if(e.target.closest('button,a,input,select,label,.hdl'))return;
  const r=e.target.closest('.task.row,.it.row,.lr.row');if(r&&!getSelection().toString()){const k=r.querySelector('.tt[data-ed]');if(k)k.click();return}
});
document.addEventListener('click',e=>{if(e.target.closest('button'))return;const c=e.target.closest('[data-card]');if(c){setCur(c.dataset.card);location.hash='#soonai'}});
/* Aller à une section du tableau de bord (sous la barre de filtres collante), ou à la liste des tâches. */
function goTo(id){if(id==='taches'){location.hash='#taches';return}
  const el=$(id);if(!el)return;const ft=$('cp'),off=getComputedStyle(ft).position==='sticky'?ft.offsetHeight:0;
  scrollTo({top:el.getBoundingClientRect().top+scrollY-off-12,behavior:'smooth'});
  const f=el.matches('.dh')?el:el.querySelector('.dh')||el;f.classList.remove('flash');void f.offsetWidth;f.classList.add('flash')}
$('gPer').addEventListener('change',e=>{fb.per=e.target.value;gOff=0;saveFb();render()});
/* Menu compte : se ferme après un choix, en cliquant ailleurs ou avec Échap. */
$('acct').addEventListener('click',e=>{if(e.target.closest('.menu button,.menu a'))$('acct').open=false});
document.addEventListener('click',e=>{if($('acct').open&&!$('acct').contains(e.target))$('acct').open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('acct').open){$('acct').open=false;$('acct').querySelector('summary').focus()}});
$('projSel').addEventListener('change',e=>{setCur(e.target.value);render();scrollTo(0,0)});
$('aq').addEventListener('input',e=>{st.aq=e.target.value;render()});
$('addBtn').addEventListener('click',()=>{if(view()==='taches'&&!pieceOpen)openRoomDlg();else openDlg(null,view()==='taches'?{piece:pieceOpen}:null)});
$('addAch').addEventListener('click',()=>openDlg(null));
$('toastX').addEventListener('click',()=>{$('toast').classList.remove('on');const f=xact;xact=null;if(f)f()});
$('toastY').addEventListener('click',()=>{$('toast').classList.remove('on');const f=yact;yact=null;if(f)f()});
$('toastC').addEventListener('click',()=>$('toast').classList.remove('on'));
$('toastB').addEventListener('click',()=>{$('toast').classList.remove('on');const f=undo;undo=null;if(f)f()});
$('bCancel').addEventListener('click',()=>$('dlg').close());
addEventListener('hashchange',()=>{render();scrollTo(0,0)});

