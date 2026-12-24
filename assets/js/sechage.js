/* ---------- Temps de séchage (version d'essai seulement tant que SECH_ON est faux en prod) ----------
   Une chape, un enduit, un plafonnage… : la suite de la pièce attend que ce soit sec, à partir du jour où la tâche finit (prévu ou réel).
   t.sec = nombre de jours choisi dans la fiche (0 = aucun). Sans choix, HomeSoon le devine d'après le titre (SECH_CAT) : rien n'est écrit.
   Le calcul est dans calculs.js (planCore : DR, sechPour) ; ici, ce qui est deviné et ce qui s'affiche. */
/* Jours prudents pour un débutant, dans une pièce aérée. Plâtre, ciment, enduit fin : Buildwise, « Enduisage intérieur, après travaux »
   (plâtre 20 à 24 j, ciment 10 à 14 j, enduit de 3 mm 3 à 5 j). Chape : au moins 28 j avant de coller un carrelage. Le sac a toujours le dernier mot. */
const SECH_NON=/^(acheter|commander|enlever|casser|demolir|arracher|retirer|demonter|decaper|poncer|peindre|repeindre|preparer|proteger|nettoyer|percer|isoler)\b|chape seche|\bjoints? silicone/;
const SECH_CAT=[
  {re:/\bchape\b|dalle (de |en )?beton|(couler|coulage).*(dalle|beton)|beton cire/,j:28,q:'une chape ou une dalle'},
  {re:/ragreage|ragreer/,j:2,q:'un ragréage'},
  {re:/plafonnage|plafonner|platrage|\bplatrer|platre projete/,j:21,q:'un plafonnage'},
  {re:/cimentage|cimenter|\bcrepi/,j:14,q:'un cimentage'},
  {re:/\benduit|\benduire|bandes? (a joints?|de joints?)|joints? (de |du |des )?(gyproc|placo|plaques?)/,j:3,q:'un enduit'},
  {re:/etancheite/,j:1,q:'une étanchéité'},
  {re:/(poser|pose|coller).*(carrel|faience)/,j:1,q:'un carrelage collé, avant les joints'}];
function sechDevine(t){if(!t||t.cat==='Achat')return null;const s=norm(t.titre);return SECH_NON.test(s)?null:SECH_CAT.find(c=>c.re.test(s))||null}
const sechMis=t=>t&&t.sec!==undefined&&t.sec!==null&&t.sec!=='';
/* jours de séchage d'une tâche : choisis, sinon devinés */
const sechJ=t=>{if(!SECH_ON||!t||t.cat==='Achat')return 0;if(sechMis(t))return Math.min(365,Math.round(num(t.sec)));const c=sechDevine(t);return c?c.j:0};
const sechTxt=n=>n===7||n===14||n===21||n===28?(n/7)+' semaine'+(n>7?'s':''):n+' jour'+(n>1?'s':'');
/* dernier jour de séchage : après le jour où la tâche a été faite, sinon après sa fin prévue */
function sechFin(t,r){const n=sechJ(t),d=t.fait?t.faitLe:r&&r.end;return n&&d?addD(d,n):''}
const sechCours=()=>{const td=today();return SECH_ON?tasks.filter(t=>t.fait&&t.faitLe&&sechFin(t)>=td):[]};
/* fin du message « C'est fait » */
const sechFait=t=>{const n=sechJ(t);return n&&etapeOf(t)>=0?` · laisse sécher ${sechTxt(n)}, jusqu’au ${fmtJ(addD(today(),n))}`:''};
/* carte « Ça sèche » de Ma semaine : ce qui est fait mais pas encore sec, et ce qui attend */
function sechHTML(pl){const el=$('wSech'),L=sechCours();el.hidden=!L.length;if(!L.length){el.innerHTML='';return}
  el.innerHTML=`<div class="dh"><h2>Ça sèche</h2></div><ul class="sechl">${L.map(t=>{const f=sechFin(t),n=tasks.filter(x=>!x.fait&&(r=>r&&r.sech&&r.sech.t===t)(pl.res.get(x.id))).sort((a,b)=>pl.res.get(a.id).start.localeCompare(pl.res.get(b.id).start))[0];
    return`<li><span class="seci">${ic('seche')}</span><div><b>${esc(t.titre)}</b><small>${t.piece?esc(t.piece)+' · ':''}sec après le ${fmtJ(f)}${n?` · ensuite « ${esc(n.titre)} », le ${fmtJ(pl.res.get(n.id).start)}`:''}</small>
      ${canWrite?`<div class="secb"><button type="button" class="ib" data-sechok="${esc(t.id)}">${ic('ok')}C’est sec</button><button type="button" class="ib" data-sechplus="${esc(t.id)}">${ic('clock')}Encore 2 jours</button></div>`:''}</div></li>`}).join('')}</ul>`}
/* barres hachurées du planning : les jours de séchage qui suivent la tâche, sur la ligne de qui l'a faite */
function sechItems(ds,W,res){const out=[];if(!SECH_ON)return out;
  for(const t of W){const r=res.get(t.id),f=sechFin(t,r);if(!f||etapeOf(t)<0)continue;const p=personOf(t),who=t.fait?(p?p.nom:t.art?'Artisan':''):r.parts[r.parts.length-1].who,d0=t.fait?t.faitLe:r.end;
    ds.forEach((d,i)=>{if(d>d0&&d<=f)out.push({t,who,h:0,i,sec:true})})}
  return out}
/* ---------- La fiche d'une tâche ---------- */
let fSec=null; /* null = deviné d'après le titre */
const sechOuvre=t=>{fSec=sechMis(t)?num(t.sec):null};
function sechMode(){const a=$('fCat').value.trim()==='Achat',l=$('fSechL'),add=$('fSechAdd');if(!SECH_ON){l.hidden=add.hidden=true;return}
  const c=sechDevine({titre:$('fTitre').value,cat:$('fCat').value.trim()}),n=fSec===null?(c?c.j:0):fSec;
  l.hidden=a||(!n&&!lnO.has('sec'));add.hidden=a||!l.hidden;
  $('fSumSech').textContent=n?sechTxt(n):'Aucun';
  $('fSumSechS').textContent=!n?'la suite de la pièce n’attend pas':(fSec===null?`habituel pour ${c.q} ; regarde aussi le sac`:'')||'la suite de la pièce attend que ce soit sec';
  for(const b of $('fSechP').children)b.classList.toggle('on',+b.dataset.sec===n);
  if(document.activeElement!==$('fSechN'))$('fSechN').value=n||''}
$('fSechP').addEventListener('click',e=>{const b=e.target.closest('[data-sec]');if(!b)return;fSec=+b.dataset.sec;lnO.delete('sec');fMode()});
$('fSechN').addEventListener('input',()=>{fSec=Math.min(365,Math.round(num($('fSechN').value)));fMode()});
$('fSechAdd').addEventListener('click',()=>{lnO.add('sec');fMode();$('fSechL').scrollIntoView({block:'nearest'});$('fSechP').children[1].focus()});
$('fTitre').addEventListener('input',()=>{if(SECH_ON)sechMode()});
/* lignes de la fiche (#fCtx) */
function sechCtx(t,r){if(!SECH_ON)return'';let b='';
  if(!t.fait&&r&&r.sech)b+=`<div class="lnkl">${ic('seche')}Commence quand « ${esc(r.sech.t.titre)} » est sec, à partir du ${fmtJ(r.sech.d)}</div>`;
  const f=etapeOf(t)>=0?sechFin(t,r):'';if(f&&f>=today())b+=`<div class="lnkl">${ic('seche')}${t.fait?'Sèche':'Séchera ensuite'} jusqu’au ${fmtJ(f)}</div>`;
  return b}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sechok],[data-sechplus]');if(!b||!canWrite)return;
  const t=all.find(x=>x.id===(b.dataset.sechok||b.dataset.sechplus));if(!t||!t.faitLe)return;
  const j=Math.max(0,Math.round((D(today())-D(t.faitLe))/864e5)-1);
  if(b.dataset.sechok)change(t,{sec:j},`« ${t.titre} » est sec : la suite peut commencer`);
  else change(t,{sec:sechJ(t)+2},`« ${t.titre} » sèche encore 2 jours : le planning s’est recalé`)});
