/* HomeSoon — Connexion, Mon foyer, invitations, corbeille, et le démarrage de HomeSoon (en dernier).
   Fichier 11 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Connexion ---------- */
function showLogin(msg,err){document.body.classList.add('out');$('login').hidden=false;if(msg!==undefined){$('loginMsg').textContent=msg;$('loginMsg').className=err?'err':''}}
const authErr=m=>/invalid login|invalid credentials/i.test(m)?'E-mail ou mot de passe incorrect.'
  :/not confirmed/i.test(m)?(INSCRIPTION?'Ton compte n’est pas encore activé : clique sur le lien reçu par e-mail (regarde aussi dans les indésirables).':'Ce compte n’est pas encore confirmé. Demande à la personne qui t’a invité de le valider.')
  :/rate|security purposes|seconds|too many/i.test(m)?'Trop d’essais d’affilée : réessaie dans quelques minutes.'
  :/signups? not allowed|not found|otp_disabled/i.test(m)?'Cette adresse n’a pas été invitée. Demande à la personne qui gère HomeSoon de t’ajouter.'
  :/fetch|network|failed/i.test(m)?'Pas de connexion internet. Vérifie ton réseau et réessaie.'
  :'La connexion n’a pas marché. Réessaie dans un instant.';
$('loginFrm').addEventListener('submit',async e=>{
  e.preventDefault();const email=$('lEmail').value.trim(),password=$('lPw').value;if(!email||!password)return;
  $('lBtn').disabled=true;$('loginMsg').className='';$('loginMsg').textContent='Connexion…';
  const {error}=await sb.auth.signInWithPassword({email,password});
  $('lBtn').disabled=false;
  if(error)showLogin(authErr(error.message||''),true);
});
$('lLink').addEventListener('click',async()=>{
  const email=$('lEmail').value.trim();if(!email){showLogin('Saisis d’abord ton adresse e-mail.',true);$('lEmail').focus();return}
  $('lLink').disabled=true;$('loginMsg').className='';$('loginMsg').textContent='Envoi en cours…';
  const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname+(ENV==='test'?'?env=test':'')}});
  $('lLink').disabled=false;
  if(error)showLogin(authErr(error.message||''),true);
  else showLogin('C’est envoyé. Ouvre l’e-mail sur cet appareil et clique sur le lien. Tu ne le vois pas ? Regarde dans tes courriers indésirables (spam).');
});
/* ---------- Mon foyer : qui en fait partie, inviter, retirer, quitter ---------- */
let fyMb=null,fyInv=[];
async function drawFoyer(){const L=$('fyList'),pro=ROLE==='proprio';
  const r=await sb.rpc('membres_du_foyer');fyMb=!r.error&&Array.isArray(r.data)?r.data:null;
  fyInv=[];if(pro){const i=await sb.from('invitations').select('email,created_at').eq('foyer_id',FOYER);if(!i.error&&Array.isArray(i.data))fyInv=i.data}
  if(!fyMb){L.innerHTML='';$('fyQuit').hidden=true}  /* base pas encore à jour : seulement l'invitation, comme avant */
  else{L.innerHTML=fyMb.map(m=>`<div class="fyr"><span class="fym">${esc(m.email||'')}${m.moi?' <small>(toi)</small>':''}<br><small>${m.role==='proprio'?'Propriétaire du foyer':'Membre'}</small></span>${pro&&!m.moi?`<button type="button" data-fyout="${esc(m.user_id)}" data-fymail="${esc(m.email||'')}">Retirer</button>`:''}</div>`).join('')+
    fyInv.map(i=>`<div class="fyr"><span class="fym">${esc(i.email)}<br><small>Invitation en attente${i.created_at?' · valable jusqu’au '+fmtD(addD(String(i.created_at).slice(0,10),14)):''}</small></span><button type="button" data-fyinv="${esc(i.email)}">Annuler</button></div>`).join('');
    $('fyQuit').hidden=fyMb.length<2}
  $('invZone').hidden=$('invOk').hidden=!pro}
$('bInv').addEventListener('click',()=>{$('invMail').value='';$('invMsg').textContent='';$('invMsg').className='hint full';$('fyList').innerHTML='';$('invZone').hidden=$('invOk').hidden=ROLE!=='proprio';$('fyQuit').hidden=true;$('invDlg').showModal();drawFoyer().catch(e=>console.error(e))});
$('invCancel').addEventListener('click',()=>$('invDlg').close());
$('fyList').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.fyout){const mail=b.dataset.fymail||'cette personne';
    if(!await confirmer('Retirer du foyer ?',`${mail} ne verra plus tes chantiers et ne pourra plus les modifier. Ses notifications pour ce foyer s’arrêtent. Tu pourras l’inviter de nouveau plus tard.`,'Retirer'))return;
    const {error}=await sb.rpc('retirer_membre',{u:b.dataset.fyout});
    if(error){$('invMsg').className='hint full err';$('invMsg').textContent=error.message||'Ça n’a pas marché. Réessaie.';return}
    toast(`${mail} ne fait plus partie de ton foyer.`);drawFoyer()}
  if(b.dataset.fyinv){const {error}=await sb.from('invitations').delete().eq('foyer_id',FOYER).eq('email',b.dataset.fyinv);
    if(error){$('invMsg').className='hint full err';$('invMsg').textContent='L’invitation n’a pas pu être annulée. Réessaie.';return}
    toast('Invitation annulée.');drawFoyer()}});
$('fyQuit').addEventListener('click',async()=>{
  if(!await confirmer('Quitter ce foyer ?','Tu ne verras plus les chantiers de ce foyer, et eux restent aux autres. Tu repars avec un foyer vide, à toi.'+(ROLE==='proprio'?' Le membre le plus ancien devient propriétaire.':''),'Quitter le foyer'))return;
  const {error}=await sb.rpc('quitter_foyer');
  if(error){$('invMsg').className='hint full err';$('invMsg').textContent=error.message||'Ça n’a pas marché. Réessaie.';return}
  try{for(const k of Object.keys(localStorage))if(k.startsWith('hs_moi_')||k==='hs_notif_pers')localStorage.removeItem(k)}catch(_){}
  location.reload()});
$('invFrm').addEventListener('submit',async e=>{e.preventDefault();if(ROLE!=='proprio')return;
  const mail=$('invMail').value.trim();if(!mail){$('invMsg').className='hint full err';$('invMsg').textContent='Écris son adresse e-mail.';$('invMail').focus();return}
  const {error}=await sb.rpc('inviter',{adresse:mail});
  if(error){$('invMsg').className='hint full err';$('invMsg').textContent=error.message||'L’invitation n’a pas pu être envoyée.';return}
  $('invMail').value='';$('invMsg').className='hint full';$('invMsg').textContent='';
  toast('Invitation enregistrée : quand cette personne ouvrira HomeSoon avec cette adresse, on lui proposera de rejoindre ton foyer. Valable 14 jours.');
  if(fyMb)drawFoyer();else $('invDlg').close()});
/* ---------- Invitation reçue : elle se propose, ne s'impose pas (on garde son foyer tant qu'on n'a pas dit oui) ---------- */
async function invitationRecue(){if(!sb||!FOYER)return;
  const r=await sb.rpc('mes_invitations');const iv=!r.error&&Array.isArray(r.data)?r.data[0]:null;if(!iv||!iv.foyer_id)return;
  const n=projects.filter(p=>!p.archive).length,t=all.length;
  $('ivM').textContent=`${iv.par||'Quelqu’un'} t’invite à rejoindre son foyer « ${iv.foyer||'Mon foyer'} » sur HomeSoon : vous verrez et modifierez les mêmes chantiers.`+(iv.expire?` L’invitation est valable jusqu’au ${fmtD(String(iv.expire).slice(0,10))}.`:'');
  $('ivW').hidden=!t;$('ivW').textContent=t?`Attention : en rejoignant ce foyer, tu quittes le tien, et ce qu’il contient (${n>1?n+' chantiers':'ton chantier'}, ${t} tâche${t>1?'s':''} et achat${t>1?'s':''}) sera effacé.`:'';
  const d=$('ivDlg');d.returnValue='';d.showModal();$('ivLater').focus();
  const v=await new Promise(res=>d.addEventListener('close',()=>res(d.returnValue),{once:true}));
  if(v==='ok'){const {error}=await sb.rpc('accepter_invitation',{f:iv.foyer_id});
    if(error){toast(error.message||'Tu n’as pas pu rejoindre ce foyer. Réessaie.');return}
    try{for(const k of Object.keys(localStorage))if(k.startsWith('hs_moi_')||k==='hs_notif_pers')localStorage.removeItem(k)}catch(_){}
    location.reload()}
  else if(v==='no'){const {error}=await sb.rpc('refuser_invitation',{f:iv.foyer_id});toast(error?'Ça n’a pas marché. Réessaie plus tard.':'Invitation refusée.')}}
/* ---------- Corbeille : ce qui a été supprimé ces 30 derniers jours, à remettre d'un clic ---------- */
let corb=null,corbT=0;
async function loadCorb(force){if(!sb||!FOYER||!canWrite)return;if(!force&&Date.now()-corbT<20000)return drawCorb();corbT=Date.now();
  const {data,error}=await sb.from('corbeille').select('collection,id,data,supprime_le').eq('foyer_id',FOYER).order('supprime_le',{ascending:false}).limit(200);
  corb=error?null:(data||[]);drawCorb()}
function corbItems(){if(!corb)return[];const vu=new Set(),out=[];
  for(const r of corb){const k=r.collection+'/'+r.id;if(vu.has(k)||!r.data)continue;vu.add(k);
    if(r.collection==='tasks'&&!all.some(t=>t.id===r.id))out.push(r);else if(r.collection==='projets'&&!projects.some(p=>p.id===r.id))out.push(r)}
  return out.slice(0,30)}
function drawCorb(){const el=$('corbReg');if(!el)return;const L=corbItems();el.hidden=!corb||!FOYER;if(el.hidden)return;
  el.innerHTML=`<h2>🗑️ Corbeille</h2><p class="hint">Ce qui a été supprimé ces 30 derniers jours, par toi ou un Homie. Tu peux le remettre d’un clic.</p>`+
    (L.length?L.map(r=>{const d=r.data,pn=r.collection==='tasks'?((projects.find(p=>p.id===d.projet)||{}).nom||''):'';
      return`<div class="cbr"><span class="cbt">${esc(r.collection==='projets'?'Chantier « '+(d.nom||'')+' »':(d.titre||'Sans titre'))}<small>${r.collection==='projets'?'':esc([d.cat==='Achat'?'Achat':'Tâche',pn,d.piece].filter(Boolean).join(' · '))}${r.collection==='projets'?'':' · '}supprimé ${esc(fmtJ(String(r.supprime_le).slice(0,10)))}</small></span><button type="button" data-corb="${esc(r.collection+'/'+r.id)}">Remettre</button></div>`}).join(''):'<p class="empty">La corbeille est vide.</p>')}
$('corbReg').addEventListener('click',async e=>{const b=e.target.closest('[data-corb]');if(!b||!corb)return;
  const [c,...rest]=b.dataset.corb.split('/'),id=rest.join('/'),r=corb.find(x=>x.collection===c&&x.id===id);if(!r)return;b.disabled=true;
  /* Une tâche dont le chantier a aussi été supprimé : le chantier revient avec elle. */
  const pr=c==='tasks'&&r.data.projet&&!projects.some(p=>p.id===r.data.projet)?corb.find(x=>x.collection==='projets'&&x.id===r.data.projet):null;
  let ok=true;if(pr)ok=await save('projets',pr.id,pr.data);
  if(ok)ok=await save(c,id,r.data);
  if(ok){toast(`« ${r.data.titre||r.data.nom||'Élément'} » est de retour.`);await loadAll();loadCorb(true)}else b.disabled=false});
$('bDelMe').addEventListener('click',()=>{$('delOk').value='';$('delMsg').textContent='';$('delDlg').showModal();$('delOk').focus()});
$('delCancel').addEventListener('click',()=>$('delDlg').close());
$('delFrm').addEventListener('submit',async e=>{e.preventDefault();
  if($('delOk').value.trim().toUpperCase()!=='SUPPRIMER'){$('delMsg').className='hint err';$('delMsg').textContent='Écris SUPPRIMER pour confirmer.';return}
  const btn=$('delFrm').querySelector('.pri');btn.disabled=true;$('delMsg').className='hint';$('delMsg').textContent='Suppression en cours…';
  /* Seul dans son foyer : le foyer va être effacé, ses photos aussi (le stockage ne s'efface pas tout seul avec la base). */
  try{if(FOYER&&ROLE==='proprio'){const {data:mb}=await sb.from('membres').select('user_id').eq('foyer_id',FOYER);if(Array.isArray(mb)&&mb.length<=1)await effacerPhotos(FOYER)}}catch(e){console.error(e)}
  const {error}=await sb.rpc('supprimer_mon_compte');btn.disabled=false;
  if(error){$('delMsg').className='hint err';$('delMsg').textContent='La suppression n’a pas pu se faire. Réessaie ou écris-nous.';return}
  /* Cet appareil oublie le compte : notifications coupées, préférences locales effacées. */
  try{if('serviceWorker' in navigator){const r=await navigator.serviceWorker.getRegistration();const s=r&&r.pushManager&&await r.pushManager.getSubscription();if(s)await s.unsubscribe()}}catch(_){}
  try{for(const k of Object.keys(localStorage))if(k.startsWith('hs_'))localStorage.removeItem(k)}catch(_){}
  try{await sb.auth.signOut()}catch(_){}
  $('delDlg').close();showLogin('Ton compte a été supprimé.')});
/* Toutes les photos d'un foyer : photos/<foyer>/<tâche>/<fichier>. */
async function effacerPhotos(f){const st=sb.storage.from('photos'),out=[];
  const {data:dirs}=await st.list(f,{limit:1000});
  for(const d of dirs||[]){if(d.id){out.push(f+'/'+d.name);continue}
    const {data:fs}=await st.list(f+'/'+d.name,{limit:1000});for(const x of fs||[])if(x.id)out.push(f+'/'+d.name+'/'+x.name)}
  for(let i=0;i<out.length;i+=100)await st.remove(out.slice(i,i+100));
  return out.length}
$('bPw').addEventListener('click',()=>{$('pw1').value='';$('pw2').value='';$('pwMsg').textContent='';$('pwMsg').className='hint';$('pwDlg').showModal();$('pw1').focus()});
$('pwCancel').addEventListener('click',()=>$('pwDlg').close());
$('pwFrm').addEventListener('submit',async e=>{
  e.preventDefault();const a=$('pw1').value,b=$('pw2').value,msg=(t,err)=>{$('pwMsg').textContent=t;$('pwMsg').className='hint'+(err?' err':'')};
  if(a.length<6)return msg('Au moins 6 caractères.',true);
  if(a!==b)return msg('Les deux mots de passe ne sont pas identiques.',true);
  msg('Enregistrement…');
  const {error}=await sb.auth.updateUser({password:a});
  if(error){const m=error.message||'';return msg(/different|same/i.test(m)?'C’est déjà ton mot de passe actuel.':/weak|short|characters/i.test(m)?'Mot de passe trop faible, choisis-en un plus long.':'Le changement n’a pas marché. Réessaie dans un instant.',true)}
  $('pwDlg').close();toast('Mot de passe changé');
});
if(INSCRIPTION)$('lNew').hidden=false;
const loginBox=()=>$('login').querySelector('.box:not(#newBox)');
function modeNew(on){loginBox().hidden=on;$('newBox').hidden=!on;$('newMsg').textContent='';(on?$('nEmail'):$('lEmail')).focus();if(on&&$('lEmail').value)$('nEmail').value=$('lEmail').value}
$('lNew').addEventListener('click',()=>modeNew(true));
$('nBack').addEventListener('click',()=>modeNew(false));
$('newFrm').addEventListener('submit',async e=>{e.preventDefault();
  const email=$('nEmail').value.trim(),password=$('nPw').value,m=$('newMsg');m.className='err';
  if(password.length<8){m.textContent='Ton mot de passe doit faire au moins 8 caractères.';$('nPw').focus();return}
  if(password!==$('nPw2').value){m.textContent='Les deux mots de passe ne sont pas identiques.';$('nPw2').focus();return}
  if(!$('nOk').checked){m.textContent='Coche la case pour accepter les conditions.';return}
  $('nBtn').disabled=true;m.className='';m.textContent='Création du compte…';
  const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname+(ENV==='test'?'?env=test':'')}});
  $('nBtn').disabled=false;
  if(error){m.className='err';m.textContent=/signups? not allowed|disabled/i.test(error.message)?'Les inscriptions ne sont pas encore ouvertes. Reviens bientôt !':/registered|exists/i.test(error.message)?'Un compte existe déjà avec cette adresse : connecte-toi.':/rate|seconds|too many/i.test(error.message)?'Trop d’essais d’affilée : réessaie dans quelques minutes.':/password/i.test(error.message)?'Ce mot de passe est trop simple : choisis-en un plus long.':'Le compte n’a pas pu être créé. Réessaie.';return}
  if(data&&data.user&&Array.isArray(data.user.identities)&&!data.user.identities.length){m.className='err';m.textContent='Un compte existe déjà avec cette adresse : connecte-toi.';return}
  if(!data.session){$('newFrm').reset();m.className='ok';m.innerHTML='<b>Presque fini !</b> Ouvre l’e-mail que HomeSoon vient d’envoyer à <b>'+esc(email)+'</b> et clique sur « Activer mon compte ».<div class="spam"><b>📬 Tu ne le trouves pas ?</b> Regarde dans tes <b>courriers indésirables (spam)</b> : notre e-mail y arrive souvent. Marque-le comme « Courrier légitime » pour recevoir les suivants normalement. L’expéditeur est <b>HomeSoon</b> (confirmationappsoon@gmail.com).</div>'}
});
$('bOut').addEventListener('click',async()=>{await sb.auth.signOut();location.reload()});

function start(){
  if(started)return;started=true;canWrite=true;
  document.body.classList.remove('out');$('login').hidden=true;
  $('sync').textContent='Chargement des tâches…';render();
  monFoyer().then(()=>{Promise.resolve(loadAll()).then(invitationRecue).catch(e=>console.error(e));
    const rt={event:'*',schema:'public',table:'docs'};if(FOYER)rt.filter='foyer_id=eq.'+FOYER;
    sb.channel('docs-changes').on('postgres_changes',rt,scheduleReload).subscribe()});
  sb.auth.getUser().then(({data})=>{const md=data&&data.user&&data.user.user_metadata;if(md&&md.soonai&&typeof md.soonai==='object'){aiCfg={...AI_DEF,...md.soonai};if(view()==='reglages')drawAiSw()}const m=(data&&data.user&&data.user.email)||'';$('acctMail').textContent=m?'Connecté : '+m:'';$('acctI').textContent=(m[0]||'?').toUpperCase()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleReload()});
}

render();
if(!window.supabase||SUPABASE_KEY.startsWith('COLLE_ICI')){
  showLogin(!window.supabase?'La bibliothèque Supabase n’a pas pu se charger. Vérifie ta connexion.':'Configuration incomplète : colle la clé Supabase en haut du fichier assets/js/base.js.',true);
  $('lBtn').disabled=true;$('lLink').disabled=true;
}else{
  sb=ENV==='test'?window.supabase.createClient(TEST_URL,TEST_KEY):window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
  if(ENV==='test')document.body.classList.add('envtest');
  sb.auth.onAuthStateChange((ev,session)=>{if(session)start();else if(ev==='SIGNED_OUT')showLogin('')});
  sb.auth.getSession().then(({data})=>{if(data.session)start();else showLogin()});
}
