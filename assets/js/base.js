/* HomeSoon — Réglages de connexion, petits outils communs, étapes du chantier, dates, heures des Homies, couleurs et pastilles.
   Fichier 1 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ============ CONFIGURATION ============
   Colle ici les deux valeurs de ton projet Supabase
   (Supabase > Project Settings > API Keys). */
const SUPABASE_URL = 'https://tqkeftptfuofnjrpknym.supabase.co';
const SUPABASE_KEY = 'sb_publishable_NEzMMKexYmIFF1j0--XcVQ_CxjOcXB0';
/* Base de test (projet « HomeSoon Test ») : ajouter ?env=test à l'adresse. */
const TEST_URL = 'https://psyihndutbxjlunexcwc.supabase.co';
const TEST_KEY = 'sb_publishable_7EOtAQuJ_TBBW55LJCtnoA_FKg9Wm6A';
/* La base de test n'est utilisée que si l'adresse contient ?env=test : sans ce paramètre, toujours la prod. */
const ENV=(()=>{try{localStorage.removeItem('hs_env');return (new URLSearchParams(location.search).get('env')==='test'||/\/test\/(index\.html)?$/.test(location.pathname))&&!TEST_KEY.startsWith('COLLE_ICI')?'test':'prod'}catch(e){return 'prod'}})();
const VOIX_CHOIX=true; /* Réglages › Voix de SoonAi (Siwis, Pierre) : en prod depuis le 30 déc. (false = voix du téléphone, réglage caché) */
const VOIX_ON=true; /* Parler à SoonAi (micro + réponse lue à voix haute) : en prod depuis le 20 déc. (false = le cacher partout) */
const PRIMES_ON=true; /* Aides et primes : en prod depuis le 20 déc. (false = les cacher partout) */
const BIL_ON=true; /* Bilan du lundi : SoonAi félicite pour la semaine passée (false = le cacher partout) */
const ENT_ON=true; /* Ma maison › Entretiens : en prod depuis le 20 déc. (false = le cacher partout) */
const SECH_ON=true; /* Temps de séchage dans le planning : en prod depuis le 24 déc. (false = le cacher partout) */
const METEO_ON=true; /* Alerte pluie pour les tâches dehors : en prod depuis le 24 déc. (false = la cacher partout) */
const DEVIS_ON=true; /* Comparer les devis d'un artisan (devis.js) : en prod depuis le 24 déc. (false = les cacher partout) */
const DVPDF_ON=true; /* Un devis PDF partagé depuis un mail, lu par SoonAi (devis-pdf.js) : en prod depuis le 31 déc. (false = le cacher ; retirer aussi share_target du manifeste) */
const COACH_ON=true; /* Ma semaine, version coach (coach.js), et conseil du jour de SoonAi (false = l'ancienne Ma semaine partout) */
const TICKET_ON=true; /* Un achat a la forme d'un ticket, coloré selon son état : en prod depuis le 28 déc. (false = l'ancien aspect partout) */
if(TICKET_ON)document.documentElement.classList.add('tkon');
const INSCRIPTION=true; /* inscription libre : chaque nouveau compte reçoit son propre foyer */
let FOYER=null,ROLE=null; /* foyer du compte connecté (null = ancienne base sans foyers) */
const R=o=>FOYER?{foyer_id:FOYER,...o}:o;
const UPS=()=>FOYER?{onConflict:'foyer_id,collection,id'}:undefined;
/* ======================================= */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=v=>{const n=Number(v);return Number.isFinite(n)&&n>=0?n:0};
const ttl=t=>canWrite?`<button type="button" class="tt lk" data-ed="${esc(t.id)}" title="Ouvrir pour voir ou modifier">${esc(t.titre)}</button>`:`<div class="tt">${esc(t.titre)}</div>`;
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const DEF='p1';
let all=[],tasks=[],projects=[],cur=LS.get('hs_projet')||'';
let maisonReg=null,mTab='pieces'; /* Ma maison : note des pièces (reglages/maison), partie affichée */
let sb=null,started=false,canWrite=false,st={s:'todo',room:'',cat:'',q:'',a:'open',g:'piece',aq:''},editId=null,undo=null,tmr=null,reloadT=null;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fmtH=(a,b)=>{a=Math.round(a);b=Math.round(b);return a===b?a+' h':a+'–'+b+' h'};
const fmtD=s=>s?fmtJ(s):'';
const EUR=new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
const eur=v=>EUR.format(Math.round(v));
/* ---------- Étapes du chantier ---------- */
/* Dans une pièce, une tâche ne commence pas avant la fin prévue des étapes précédentes. L'étape vient de la catégorie. */
const ETAPES=['Démolition','Plomberie et électricité','Murs, isolation, plâtre','Sols','Carrelage','Menuiserie et équipements','Peinture','Finitions et nettoyage'];
/* [catégorie proposée, étape, mots-clés (début de mot, sans accents)] */
const CATK=[
  ['Démolition',0,['demol','demont','arrach','casser','depose','enlever','vider','gravats']],
  ['Plomberie',1,['plomb','tuyau','evacuation','arrivee','chauffage','radiateur','chauffe eau']],
  ['Électricité',1,['electricite','electrique','prise','interrupteur','cabl','gaine','eclairage','spot','luminaire','vmc','ventilation']],
  ['Isolation',2,['isol','doublage']],
  ['Plâtrerie',2,['platr','placo','gyproc','plafonnage','plafonner','cimentage','cloison','enduit','reboucher','faux plafond','murs']],
  ['Sols',3,['ragreage','chape','parquet','lino','stratifie','vinyle','sol ','sols ','revetement de sol']],
  ['Carrelage',4,['carrel','faience','joint','etancheite']],
  ['Menuiserie',5,['menuis','meuble','mobilier','porte','fenetre','plinthe','plan de travail','etagere','placard','escalier']],
  ['Sanitaires',5,['sanitaire','douche','baignoire','vasque','lavabo','wc ','robinet','mitigeur','evier']],
  ['Équipements',5,['equipement','electromenager','credence','hotte']],
  ['Peinture',6,['peint','peindre','peins','sous couche','poncer','poncage','lasure','vernis','tapisserie','papier peint']],
  ['Finitions',7,['finition','nettoy','silicone','retouche','menage','decoration']]];
const CATG=[['Menuiserie',5,['installer','monter','montage','poser']]]; /* mots trop généraux : seulement si rien d'autre */
function catMatch(x){const s=' '+norm(x).replace(/[^a-z0-9]+/g,' ')+' ';
  for(const L of[CATK,CATG]){let b=null;for(const[c,e,ks]of L)for(const k of ks){const i=s.indexOf(' '+k);if(i>=0&&(!b||i<b.i||(i===b.i&&k.length>b.l)))b={c,e,i,l:k.length}}if(b)return b}return null}
/* Étapes du projet (Réglages › Les étapes du chantier) : [{n:nom, cats:[catégories]}], dans l'ordre.
   Par défaut : les 8 étapes ci-dessus avec leurs catégories. Enregistrées dans reglages/etapes_<projet>. */
let etapesBy={};
const defEtapes=()=>ETAPES.map((n,i)=>({n,cats:CATK.filter(x=>x[1]===i).map(x=>x[0])}));
const etapes=(pid=cur)=>etapesBy[pid]||defEtapes();
const etapeNom=(k,pid)=>(etapes(pid)[k]||{}).n||'';
const catKey=c=>norm(c).replace(/s$/,'');
const etpC=new Map();
/* Étape d'une tâche : la catégorie est cherchée dans les étapes du projet ; sinon, on reconnaît sa famille
   (« Finition », « Gyproc / finition »…) et on prend l'étape où se trouve la catégorie proposée correspondante. */
const etapeOf=t=>{if(!t||!t.cat||t.cat==='Achat')return -1;const pid=t.projet||cur,k=pid+'|'+t.cat;
  if(!etpC.has(k)){const E=etapes(pid),find=c=>E.findIndex(e=>e.cats.some(x=>catKey(x)===catKey(c)));let i=find(t.cat);
    if(i<0)i=E.findIndex(e=>catKey(e.n)===catKey(t.cat));
    if(i<0){const m=catMatch(t.cat);if(m)i=find(m.c)}etpC.set(k,i)}return etpC.get(k)};
const guessCat=titre=>{const m=catMatch(titre);return m&&m!==null?m.c:''};
const rooms=()=>{const m=new Map();for(const t of tasks){const r=m.get(t.piece)||{n:t.piece,o:num(t.pieceOrdre),list:[]};r.o=Math.min(r.o,num(t.pieceOrdre));r.list.push(t);m.set(t.piece,r)}return[...m.values()].sort((a,b)=>a.o-b.o||String(a.n).localeCompare(b.n))};
const mid=t=>(num(t.min)+num(t.max))/2;
const isAchat=t=>t.cat==='Achat'||num(t.pe)>0||num(t.pp)>0;
const prevu=t=>num(t.pp)>0?num(t.pp):num(t.pe);
const ST={'':'À acheter',commande:'Commandé',recu:'Reçu'};
const view=()=>{const h=location.hash;if(started&&!projects.length)return'accueil';return h.startsWith('#maison')?'maison':h==='#reglages'?'reglages':h==='#achats'?'achats':h==='#taches'?'taches':h==='#bord'||(COACH_ON&&h==='#planning')?'bord':h==='#soonai'?'soonai':h==='#accueil'||h==='#projets'?'accueil':LS.get('hs_dans')==='1'?'soonai':'accueil'};
const byOrd=(a,b)=>num(a.ordre)-num(b.ordre)||String(a.nom).localeCompare(String(b.nom));
const actives=()=>projects.filter(p=>!p.archive).sort(byOrd);
const curProj=()=>projects.find(p=>p.id===cur);
/* remet l'objet t dans l'état o (même objet, même id) : sert à « Annuler » */
const remet=(t,o)=>{for(const k of Object.keys(t))if(k!=='id')delete t[k];Object.assign(t,o)};
const newId=pre=>pre+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function pickCur(){
  if(projects.length&&!projects.some(p=>p.id===cur)){const a=actives();cur=(a[0]||[...projects].sort(byOrd)[0]).id}
  if(cur)LS.set('hs_projet',cur);
  tasks=all.filter(t=>t.projet===cur);
}
function setCur(id){if(id===cur)return;cur=id;pieceOpen='';LS.set('hs_projet',id)}
/* une date dépassée : jamais dit dans la version coach, la tâche est simplement à faire */
const enRetard=t=>!COACH_ON&&!!t.date&&t.date<today();
function stats(list){
  const done=list.filter(t=>t.fait),r=list.filter(t=>!t.fait),ach=list.filter(isAchat),td=today();
  const tot=list.reduce((s,t)=>s+mid(t),0),dn=done.reduce((s,t)=>s+mid(t),0);
  return{n:list.length,done:done.length,p:tot?Math.round(dn/tot*100):list.length?Math.round(done.length/list.length*100):0,
    min:r.reduce((s,t)=>s+num(t.min),0),max:r.reduce((s,t)=>s+num(t.max),0),late:r.filter(enRetard).length,
    proj:ach.reduce((s,t)=>s+prevu(t),0),paid:ach.reduce((s,t)=>s+num(t.pp),0)};
}

/* ---------- Dates ---------- */
const D=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))};
const addD=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const wd=s=>(D(s).getUTCDay()+6)%7; /* 0 = lundi */
const JOURS=['lun.','mar.','mer.','jeu.','ven.','sam.','dim.'];
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const fmtJ=s=>{const d=D(s),y=d.getUTCFullYear();return JOURS[wd(s)]+' '+d.getUTCDate()+' '+MOIS[d.getUTCMonth()]+(y!==new Date().getFullYear()?' '+y:'')}; /* l'année seulement si ce n'est pas l'année en cours */
const fmtL=s=>{const d=D(s);return d.getUTCDate()+' '+MOIS[d.getUTCMonth()]+(d.getUTCFullYear()!==D(today()).getUTCFullYear()?' '+d.getUTCFullYear():'')};
const hh=v=>{v=Math.round(v*2)/2;return String(v).replace('.',',')+' h'};
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

/* ---------- Disponibilités ---------- */
/* Chaque projet a ses personnes et ses heures (reglages/dispo_<projet>).
   Tant qu'un projet n'a rien d'enregistré, il reprend en lecture les anciennes
   disponibilités communes (reglages/dispo) : rien n'est écrit tant qu'on n'enregistre pas. */
let dispo=null,dispoBy={}; /* {personnes:[{nom,h:[lun…dim]}], exc:[{du,au,qui,h}]} */
/* Les heures appartiennent aux personnes, pas aux projets : un seul réglage (reglages/dispo) pour tous les projets.
   Les anciens réglages par projet (reglages/dispo_<projet>) ne sont relus que s'il n'y a pas encore d'heures communes. */
function defDispo(){
  const noms=[...new Set(all.map(t=>String(t.qui||'').trim()).filter(q=>q&&!/[&+,/]| et /i.test(q)))].slice(0,4);
  return{personnes:(noms.length?noms:['Moi']).map(nom=>({nom,h:[2,2,2,2,2,6,6]})),exc:[],defaut:true};
}
/* Ordre : heures communes déjà enregistrées dans ce nouveau format (g) ; sinon les heures d'un projet, plus récentes que
   les anciennes heures communes ; sinon les anciennes heures communes ; sinon des valeurs par défaut. Rien n'est écrit avant « Enregistrer ». */
const dsp=()=>{if(dispo&&dispo.g)return dispo;const id=(actives().find(x=>dispoBy[x.id])||{}).id||Object.keys(dispoBy)[0];return id?{...dispoBy[id],ancien:id}:dispo||defDispo()};
const people=()=>dsp().personnes.filter(p=>p.nom);
const personOf=t=>{const q=norm(t.qui);return q?people().find(p=>norm(p.nom)===q)||null:null};
/* Une couleur par personne, dans l'ordre des disponibilités (laiton, bleu ardoise, sauge, prune). */
const PCOL=['#2f6db5','#8a3fa0','#0f7b7b','#c25a12','#b5367a','#5d7a12','#8a5a2b','#4b5bb5']; /* 8 couleurs : au-delà de 8 Homies, elles reviennent */
const colOf=n=>{const i=people().findIndex(p=>norm(p.nom)===norm(n));return i<0?'#6b6b6b':PCOL[i%PCOL.length]};
const IC={regle:'<path d="M2 11.5 11.5 2l2.5 2.5L4.5 14z"/><path d="M5 8.5l1.2 1.2M7 6.5l1.7 1.7M9 4.5l1.2 1.2"/>',ai:'<path d="M8 1.5l1.4 3.6L13 6.5 9.4 7.9 8 11.5 6.6 7.9 3 6.5l3.6-1.4z"/><path d="M13 11l.6 1.4 1.4.6-1.4.6L13 15l-.6-1.4-1.4-.6 1.4-.6z"/>',piece:'<path d="M2.5 7.5 8 3l5.5 4.5V13h-11z"/><path d="M6.5 13V9.5h3V13"/>',achat:'<path d="M1.5 2.5h2l1.6 7.5h7l1.4-5.5H4.3"/><circle cx="6" cy="13" r="1"/><circle cx="11.5" cy="13" r="1"/>',
  cal:'<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/>',lock:'<rect x="3.5" y="7" width="9" height="6.5" rx="1.2"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
  unlock:'<rect x="3.5" y="7" width="9" height="6.5" rx="1.2"/><path d="M5.5 7V5a2.5 2.5 0 0 1 4.8-1"/>',clock:'<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>',
  tool:'<path d="M10.5 2.5a3 3 0 0 0-2.8 4L2.5 11.7a1.3 1.3 0 0 0 1.8 1.8l5.2-5.2a3 3 0 0 0 4-2.8l-1.8 1.8-1.8-.4-.4-1.8z"/>'};
IC.gear='<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v1.8M8 12.7v1.8M14.5 8h-1.8M3.3 8H1.5M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3M12.6 12.6l-1.3-1.3M4.7 4.7 3.4 3.4"/>';IC.eur='<path d="M12 4.2A5 5 0 1 0 12 11.8"/><path d="M2.5 6.8h6.5M2.5 9.2h6.5"/>';
/* Icônes d'action (une icône = un seul sens, partout ; toujours avec un mot à côté). Voir CONVENTIONS.md, « Boutons à icône ». */
Object.assign(IC,{ok:'<path d="M3 8.5 6.5 12 13 4.5"/>',plus:'<path d="M8 3v10M3 8h10"/>',edit:'<path d="M2.5 13.5l.7-3L10.5 3.2l2.3 2.3-7.3 7.3z"/><path d="M9.2 4.5l2.3 2.3"/>',retour:'<path d="M13 8H3.5M7 4 3 8l4 4"/>',
  stop:'<circle cx="8" cy="8" r="5.5"/><path d="M4.2 11.8l7.6-7.6"/>',aide:'<path d="M6 11.5h4M6.5 13.8h3"/><path d="M5.8 9.6A4 4 0 1 1 10.2 9.6c-.4.4-.5.9-.5 1.6H6.3c0-.7-.1-1.2-.5-1.6z"/>',liste:'<path d="M6 4h7.5M6 8h7.5M6 12h7.5"/><path d="M2.5 4h.6M2.5 8h.6M2.5 12h.6"/>',
  graph:'<path d="M2.5 13.5h11"/><path d="M4.5 11V8M8 11V3.5M11.5 11V6"/>',ordre:'<path d="M5 13V3M2.5 5.5 5 3l2.5 2.5M11 3v10M8.5 10.5 11 13l2.5-2.5"/>',absent:'<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3M6.3 8.7l3.4 3M9.7 8.7l-3.4 3"/>',
  homie:'<circle cx="6.5" cy="5.5" r="2.5"/><path d="M2 13.5c0-2.7 2-4.3 4.5-4.3 1 0 2 .3 2.7.8M12 9v4.5M9.8 11.3h4.4"/>',gens:'<circle cx="6" cy="5.5" r="2.3"/><path d="M1.8 13c0-2.5 1.8-4 4.2-4s4.2 1.5 4.2 4"/><path d="M10.5 3.5a2.2 2.2 0 0 1 0 4M12 9.5c1.5.5 2.3 1.7 2.3 3.5"/>',
  photo:'<path d="M2 5h3l1-1.7h4L11 5h3v8H2z"/><circle cx="8" cy="8.8" r="2.3"/>',boite:'<path d="M2.5 5 8 2.3 13.5 5v6L8 13.7 2.5 11z"/><path d="M2.5 5 8 7.7 13.5 5M8 7.7v6"/>',question:'<circle cx="8" cy="8" r="5.8"/><path d="M6.3 6.3a1.8 1.8 0 1 1 2.5 1.7c-.6.3-.8.6-.8 1.2M8 11.2v.1"/>',
  vite:'<path d="M9 1.8 3.5 9H8l-1 5.2L12.5 7H8z"/>',prix:'<path d="M2.5 8.3V3h5.3l5.7 5.7-5.2 5.2z"/><path d="M5.3 5.8v.1"/>',garantie:'<path d="M8 1.8 13 3.7v4c0 3-2 5.2-5 6.5-3-1.3-5-3.5-5-6.5v-4z"/><path d="M5.8 8l1.6 1.6 3-3.2"/>',
  entretien:'<path d="M13 8a5 5 0 0 1-9 3M3 8a5 5 0 0 1 9-3"/><path d="M12.3 2.3V5H9.6M3.7 13.7V11h2.7"/>',pdf:'<path d="M8 2v7.5M4.8 6.5 8 9.7l3.2-3.2M2.5 11v2.5h11V11"/>',cloche:'<path d="M4 11V7a4 4 0 0 1 8 0v4l1 1.2H3z"/><path d="M6.7 14h2.6"/>',cle:'<circle cx="5" cy="11" r="2.5"/><path d="M6.8 9.2 13 3M11 5l1.8 1.8"/>',sortir:'<path d="M6.5 2.5h-4v11h4M6.5 8h7M10.5 5l3 3-3 3"/>',
  camion:'<path d="M1.5 4h8v7.5h-8zM9.5 6.5h2.7l2.3 2.5v2.5h-5"/><circle cx="4.5" cy="12" r="1.3"/><circle cx="11.7" cy="12" r="1.3"/>',tard:'<path d="M2.5 8h8M7.5 4.5 11 8l-3.5 3.5M13.5 3.5v9"/>',alerte:'<path d="M8 2.5 14.2 13H1.8z"/><path d="M8 6.5v3M8 11.2v.1"/>',
  seche:'<path d="M4 1.5h8M4 14.5h8M5 1.5v2.7L8 8l3-3.8V1.5M5 14.5v-2.7L8 8l3 3.8v2.7"/>',pluie:'<path d="M4.5 9.5a3 3 0 0 1 .2-6 3.8 3.8 0 0 1 7.2 1.2 2.4 2.4 0 0 1-.4 4.8z"/><path d="M5.5 11.5l-.8 2.2M8.4 11.5l-.8 2.2M11.3 11.5l-.8 2.2"/>',
  /* pièces */
  cuisine:'<path d="M3 6.5h10V12a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 12z"/><path d="M1.5 8H3M13 8h1.5M6 4.3V2.5M10 4.3V2.5"/>',bain:'<path d="M1.8 8.5h12.4V10a3 3 0 0 1-3 3H4.8a3 3 0 0 1-3-3z"/><path d="M3.5 8.5V4a1.7 1.7 0 0 1 3.3-.5M4.5 13v1.3M11.5 13v1.3"/>',wc:'<path d="M3.5 2.5h3v5.5h-3z"/><path d="M3.5 8H13c0 2.3-1.5 3.7-3.5 4v2h-4v-2.5C4.3 11 3.5 9.7 3.5 8z"/>',
  salon:'<path d="M3.5 7.5V5A1.5 1.5 0 0 1 5 3.5h6A1.5 1.5 0 0 1 12.5 5v2.5"/><path d="M1.8 8.8a1.3 1.3 0 0 1 2.6 0V10h7.2V8.8a1.3 1.3 0 0 1 2.6 0v3.7H1.8zM3.5 12.5V14M12.5 12.5V14"/>',chambre:'<path d="M1.8 3.5v10M1.8 11.5h12.4M14.2 13.5V9.3a1.5 1.5 0 0 0-1.5-1.5H6.5v3.7"/><circle cx="4.2" cy="8.2" r="1.2"/>',
  porte:'<path d="M4 13.5v-11h8v11M2 13.5h12M9.8 8v.6"/>',garage:'<path d="M2 13.5v-8L8 2.5l6 3v8M4.5 13.5V8h7v5.5M4.5 10.7h7"/>',jardin:'<path d="M8 13.8V8.5M8 10.5c-2 0-3-.8-3.3-2"/><circle cx="8" cy="5.5" r="3.5"/>',bureau:'<path d="M1.8 6h12.4M3 6v7.5M13 6v7.5M9 6v3.5h4M5 6V3h4v3"/>',escalier:'<path d="M2 13.5h3v-3h3v-3h3v-3h3"/>',lave:'<rect x="3" y="2" width="10" height="12" rx="1.3"/><circle cx="8" cy="8.8" r="2.8"/><path d="M5 4.2h1.5"/>',facade:'<path d="M2 3.5h12v9H2zM2 6.5h12M2 9.5h12M6 3.5v3M10 6.5v3M6 9.5v3"/>'});
/* L'icône d'une pièce, devinée d'après son nom (sinon la maison) */
const RIC=[[/cuisine|kitchen/,'cuisine'],[/\bwc\b|toilet/,'wc'],[/bain|douche|\bsdb\b/,'bain'],[/salon|sejour|living|salle a manger/,'salon'],[/chambre|dressing|parent/,'chambre'],[/entree|hall|couloir/,'porte'],[/garage|atelier|carport/,'garage'],[/jardin|terrasse|exterieur|cour\b|balcon/,'jardin'],[/bureau/,'bureau'],[/cave|escalier|sous-sol|palier/,'escalier'],[/buanderie|lave/,'lave'],[/facade/,'facade']];
const icP=n=>{const x=RIC.find(([r])=>r.test(norm(n)));return ic(x?x[1]:'piece')};
const ic=k=>`<svg class="svi" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
/* Pastilles : Pièce (maison), Achat (chariot, pointillés), Personne (sa couleur), Tâche. Un clic mène à ce qu'elles désignent. */
const chipP=n=>`<button type="button" class="chp pc" data-goroom="${esc(n)}" title="Ouvrir la pièce « ${esc(n)} »">${icP(n)}${esc(n)}</button>`;
/* Les classes du ticket d'un achat (« Tickets » dans app.css) : ambre à acheter, bleu commandé, vert reçu */
const tkCl=a=>TICKET_ON?` tkt ${a.fait||a.sa==='recu'?'tkok':a.sa==='commande'?'tkcmd':'tkach'}`:'';
/* Le talon du ticket : l'icône de l'état */
const tkTal=a=>TICKET_ON?`<span class="tktal">${ic(a.fait||a.sa==='recu'?'ok':a.sa==='commande'?'camion':'achat')}</span>`:'';
const achSt=a=>a.fait||a.sa==='recu'?'reçu':a.sa==='commande'?'commandé'+(a.liv?', livré le '+fmtJ(a.liv):''):'à commander';
const chipA=(a,st)=>`<button type="button" class="chp ac${a.fait||a.sa==='recu'?' recu':''}" data-ed="${esc(a.id)}" title="Ouvrir l’achat">${ic('achat')}${esc(a.titre)}${st?` <small>· ${esc(achSt(a))}</small>`:''}</button>`;
const chipW=n=>n==='Artisan'?`<span class="chp mt">${ic('tool')}un artisan</span>`:n?`<button type="button" class="chp pe" data-gopers="${esc(n)}" title="Voir les heures de ${esc(n)}">${badge(n)}${esc(n)}</button>`:'';
const chipT=t=>`<button type="button" class="chp tk" data-ed="${esc(t.id)}" title="Ouvrir la tâche">${esc(t.titre)}</button>`;
const badge=(n,s)=>`<span class="who${s?' s':''}" style="background:${colOf(n)}" title="${esc(n)}">${esc(String(n).slice(0,2))}</span>`;
function capOf(p,day){let h=num(p.h[wd(day)]);for(const e of dsp().exc||[])if(e.du&&day>=e.du&&day<=(e.au||e.du)&&(!e.qui||norm(e.qui)===norm(p.nom)))h=num(e.h);return h}

