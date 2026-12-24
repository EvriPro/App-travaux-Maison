/* ---------- Alerte pluie pour les tâches dehors (version d'essai seulement tant que METEO_ON est faux en prod) ----------
   HomeSoon regarde la pluie prévue là où est la maison, et prévient quand une tâche dehors tombe un jour de pluie.
   Il propose le prochain jour sec : rien ne bouge sans un clic. t.deh = « c'est dehors » choisi dans la fiche ; sinon deviné d'après le titre et la pièce.
   Prévisions : Open-Meteo (sans compte ni clé, gratuit tant que HomeSoon est sans abonnement ni publicité ; citer la source avec un lien).
   Vie privée : seul un point approximatif part vers Open-Meteo, la ville de référence de la zone du code postal (MET_Z), jamais le code postal ni l'adresse.
   Gardé sur l'appareil 3 h (hs_meteo), rien en base. */
/* deux premiers chiffres du code postal : ville de référence : latitude : longitude */
const MET_Z='10 11 12:Bruxelles:50.9:4.3|13:Wavre:50.7:4.6|14:Nivelles:50.6:4.3|15:Hal:50.7:4.2|16:Sint-Pieters-Leeuw:50.8:4.2|17:Asse:50.9:4.2|18:Vilvorde:50.9:4.4|19:Zaventem:50.9:4.5|20 21 26:Anvers:51.2:4.4|22:Herentals:51.2:4.8|23:Turnhout:51.3:4.9|24:Mol:51.2:5.1|25:Lierre:51.1:4.6|28:Malines:51.0:4.5|29:Brasschaat:51.3:4.5|30:Louvain:50.9:4.7|31:Haacht:51.0:4.6|32:Aarschot:51.0:4.8|33:Tirlemont:50.8:4.9|34:Landen:50.8:5.1|35:Hasselt:50.9:5.3|36:Genk:51.0:5.5|37:Tongres:50.8:5.5|38:Saint-Trond:50.8:5.2|39:Lommel:51.2:5.3|40 41:Liège:50.6:5.6|42:Hannut:50.7:5.1|43:Waremme:50.7:5.3|44:Ans:50.7:5.5|45:Huy:50.5:5.2|46:Visé:50.7:5.7|47:Eupen:50.6:6.0|48:Verviers:50.6:5.9|49:Malmedy:50.4:6.0|50 51:Namur:50.5:4.9|53:Andenne:50.5:5.1|55:Dinant:50.3:4.9|56:Philippeville:50.2:4.5|60 61 62:Charleroi:50.4:4.4|64:Chimay:50.0:4.3|65:Thuin:50.3:4.3|66:Bastogne:50.0:5.7|67:Arlon:49.7:5.8|68:Libramont:49.9:5.4|69:Marche-en-Famenne:50.2:5.3|70:Mons:50.5:4.0|71:La Louvière:50.5:4.2|72:Colfontaine:50.4:3.9|73:Saint-Ghislain:50.4:3.8|75:Tournai:50.6:3.4|76:Péruwelz:50.5:3.6|77:Mouscron:50.7:3.2|78 79:Ath:50.6:3.8|80 82:Bruges:51.2:3.2|83:Knokke-Heist:51.4:3.3|84:Ostende:51.2:2.9|85:Courtrai:50.8:3.3|86:Furnes:51.1:2.7|87:Tielt:51.0:3.3|88:Roulers:50.9:3.1|89:Ypres:50.9:2.9|90:Gand:51.0:3.7|91:Saint-Nicolas:51.2:4.1|92:Termonde:51.0:4.1|93:Alost:50.9:4.0|94:Ninove:50.8:4.0|95:Grammont:50.8:3.9|96 97:Audenarde:50.9:3.6|98:Deinze:51.0:3.5|99:Eeklo:51.2:3.6';
const MET_MM=2,MET_P=50,MET_J=10,MET_H=3; /* un jour de pluie : au moins 2 mm, avec au moins 50 % de risque ; 10 jours de prévisions, relues toutes les 3 h */
const MET_SRC='<a class="metsrc" href="https://open-meteo.com/" target="_blank" rel="noopener">Météo : Open-Meteo.com</a>';
const DEH_T=/facade|gouttiere|cheneau|corniche|toiture|\btoit\b|terrasse|\bjardin|\ballee|cloture|portail|pergola|carport|bardage|\bcrepi|pelouse|gazon|\bhaie|exterieur|dehors|balcon|\bpaver|\bpaves?\b|klinker|drainage|trottoir/;
const DEH_NON=/interieur|isol.*toit|plafond/,DEH_P=/jardin|terrasse|exterieur|\bcour\b|balcon|facade|\btoit|allee/;
const dehDevine=(titre,piece)=>{const s=norm(titre);return!DEH_NON.test(s)&&(DEH_T.test(s)||DEH_P.test(norm(piece)))};
const dehors=t=>!!t&&t.cat!=='Achat'&&(t.deh===true||t.deh===false?t.deh:dehDevine(t.titre,t.piece));
function metLieu(){const cp=String(prmFoyer().cp||'');if(!/^[1-9]\d{3}$/.test(cp))return null;
  for(const z of MET_Z.split('|')){const[k,n,la,lo]=z.split(':');if(k.split(' ').includes(cp.slice(0,2)))return{n,la,lo}}return null}
let met=(()=>{try{return JSON.parse(LS.get('hs_meteo'))||{}}catch(e){return{}}})(),metEss=0; /* {k:lieu, t:quand, d:{jour:[mm, % de risque]}} */
const metCle=()=>{const l=metLieu();return l?l.la+','+l.lo:''};
/* prévisions utilisables : le bon lieu, et pas plus vieilles qu'un jour (hors ligne) */
const metJ=()=>METEO_ON&&met.d&&met.k&&met.k===metCle()&&Date.now()-met.t<864e5?met.d:null;
const metPluie=d=>{const j=metJ(),x=j&&j[d];return!!x&&x[0]>=MET_MM&&(x[1]===null||x[1]>=MET_P)};
const metDeh=pl=>{const lim=addD(pl.td,MET_J);return tasks.filter(t=>!t.fait&&dehors(t)&&(r=>r&&r.start&&r.start<lim)(pl.res.get(t.id)))};
/* Lire les prévisions, seulement si une tâche dehors est prévue bientôt. Sans réseau : pas d'alerte, pas de message d'erreur. */
async function metMaj(pl){if(!METEO_ON||!started||!navigator.onLine)return;const l=metLieu(),k=metCle();if(!l||!metDeh(pl).length)return;
  if((met.k===k&&Date.now()-met.t<MET_H*36e5)||Date.now()-metEss<18e5&&metEss)return;metEss=Date.now();
  try{const c=new AbortController(),tm=setTimeout(()=>c.abort(),8000);
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${l.la}&longitude=${l.lo}&daily=precipitation_sum,precipitation_probability_max&timezone=Europe%2FBrussels&forecast_days=${MET_J}`,{signal:c.signal,referrerPolicy:'no-referrer',credentials:'omit'});clearTimeout(tm);
    if(!r.ok)return;const j=(await r.json()).daily,d={},n=x=>typeof x==='number'&&isFinite(x)?x:null;if(!j||!Array.isArray(j.time))return;
    j.time.forEach((s,i)=>{const mm=n((j.precipitation_sum||[])[i]);if(/^\d{4}-\d{2}-\d{2}$/.test(s)&&mm!==null)d[s]=[mm,n((j.precipitation_probability_max||[])[i])]});
    if(!Object.keys(d).length)return;met={k,t:Date.now(),d};metEss=0;LS.set('hs_meteo',JSON.stringify(met));if(['bord','soonai'].includes(view()))render()}
  catch(e){}}
/* le prochain jour sec où quelqu'un a du temps (un jour ouvré pour un artisan) */
function metSec(t,d0){const j=metJ()||{},p=personOf(t);
  for(const d of Object.keys(j).sort())if(d>d0&&!metPluie(d)&&(t.art?wd(d)<5:p?capOf(p,d)>0:people().some(x=>capOf(x,d)>0)))return d;return''}
const metVu=(id,d)=>LS.get('hs_pluie_'+id)===d;
/* les tâches dehors du chantier prévues un jour de pluie : {t, wet:[jours], sec:jour sec proposé} */
function metAlertes(pl){if(!metJ())return[];const out=[];
  for(const t of metDeh(pl)){const r=pl.res.get(t.id),wet=[...new Set(r.parts.map(p=>p.d))].filter(metPluie).sort();
    if(wet.length&&!metVu(t.id,wet[0]))out.push({t,wet,sec:wet[0]===r.start?metSec(t,wet[0]):''})}
  return out.sort((a,b)=>a.wet[0].localeCompare(b.wet[0]))}
const metB=x=>canWrite?`${x.sec?`<button type="button" class="pri" data-metdec="${esc(x.t.id)}|${x.sec}">${ic('cal')}Passer au ${fmtJ(x.sec)}</button>`:''}<button type="button" data-metok="${esc(x.t.id)}|${x.wet[0]}">${ic('ok')}Je garde</button>`:'';
/* carte de Ma semaine, dans « À ton attention » ; renvoie le nombre d'alertes */
function metHTML(pl){const el=$('wPluie');el.hidden=true;el.innerHTML='';if(!METEO_ON)return 0;metMaj(pl);
  if(!metLieu()){if(canWrite&&PRIMES_ON&&!LS.get('hs_pluie_non')&&metDeh(pl).length){el.hidden=false;
      el.innerHTML=`<div class="sai">${mascot('reflechit',false)}<p><b>Une tâche dehors arrive.</b> Dis-moi où est ta maison, je te préviens s’il va pleuvoir.</p><div class="sab"><button type="button" data-prmfoyer>${ic('edit')}Mon code postal</button><button type="button" data-metnon>Non merci</button></div></div>`}
    return 0}
  const L=metAlertes(pl);if(!L.length)return 0;el.hidden=false;
  el.innerHTML=`<div class="dh"><h2>Pluie prévue</h2><span>région de ${esc(metLieu().n)}</span></div><ul class="atto">${L.map(x=>`<li><div class="ath"><span>${ttl(x.t)}</span></div>
    <span class="wh">${ic('pluie')} ${x.wet.slice(0,3).map(d=>jourDit(d,pl.td)).join(', ')}${x.wet.length>3?'…':''}</span>
    <small>C’est dehors${x.t.piece?' · '+esc(x.t.piece):''}.${x.sec?'':x.wet[0]===pl.res.get(x.t.id).start?' Pas de jour sec en vue pour l’instant.':' Prévois de quoi couvrir, ou avance sur autre chose ce jour-là.'}${x.t.art?' Vois avec l’artisan.':''}</small>
    ${canWrite?`<div class="sab">${metB(x)}</div>`:''}</li>`).join('')}</ul><p class="metp">${MET_SRC}</p>`;
  return L.length}
/* ligne sous le planning quand des jours de pluie y sont marqués */
const metLeg=ds=>{const el=$('gMeteo'),n=METEO_ON&&ds.some(metPluie);el.hidden=!n;el.innerHTML=n?`${ic('pluie')} pluie prévue, région de ${esc(metLieu().n)} · ${MET_SRC}`:''};
/* carte de SoonAi en grand */
const metSoon=pl=>METEO_ON?(metMaj(pl),metAlertes(pl)).slice(0,1).map(x=>({k:'a',ic:'pluie',h:'Pluie prévue '+jourDit(x.wet[0],pl.td),n:x.t.titre,d:'C’est dehors'+(x.sec?' : on peut l’attendre d’un jour sec.':'.'),ed:x.t.id,b:metB(x)+MET_SRC})):[];
/* ---------- La fiche d'une tâche : « C'est dehors » ---------- */
let fDehV=null; /* null = deviné */
const metOuvre=t=>{fDehV=t.deh===true||t.deh===false?t.deh:null};
function metMode(){const a=$('fCat').value.trim()==='Achat';$('fDehL').hidden=!METEO_ON||a;$('fDeh').checked=fDehV===null?dehDevine($('fTitre').value,$('fPiece').value):fDehV}
$('fDeh').addEventListener('change',()=>{fDehV=$('fDeh').checked});
for(const k of['fTitre','fPieceN'])$(k).addEventListener('input',()=>{if(METEO_ON)metMode()});
if(METEO_ON){$('pfT').textContent='Où est ta maison ?';$('pfH').textContent='Ça sert à trier les aides et à te prévenir de la pluie. Pour la météo, seule la région est demandée, jamais ton adresse. Tu peux passer chaque question.'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-metdec],[data-metok],[data-metnon]');if(!b)return;
  if(b.dataset.metnon!==undefined){LS.set('hs_pluie_non','1');render();return}
  const[id,d]=(b.dataset.metdec||b.dataset.metok).split('|'),t=all.find(x=>x.id===id);if(!t)return;
  if(b.dataset.metok){LS.set('hs_pluie_'+id,d);render()}
  else if(canWrite)change(t,t.date?{date:d}:{debut:d},`« ${t.titre} » passe au ${fmtJ(d)}, un jour sec : le planning s’est recalé`)});
