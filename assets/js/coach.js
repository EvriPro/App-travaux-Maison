/* ---------- Ma semaine, version coach (COACH_ON, base.js) ----------
   HomeSoon dit quoi faire maintenant, pas quand on aurait dû finir. Deux pages dans l'onglet Ma semaine :
   - #bord : À faire maintenant (ce que rien ne bloque), N'oublie pas (achats, « sinon tu ne pourras pas… »), Bientôt, Déjà fait, date de fin en bas ;
   - #planning : date de fin, jour par jour ou tableau, dates à retenir.
   Rien d'enregistré dans le chantier : tout vient de planCore (calculs.js) et de sechage.js. Seul le conseil du jour appelle SoonAi (une fois par jour au plus). Règles : CONVENTIONS.md, « Ma semaine, version coach ». */
let coBrv=null; /* tâche qu'on vient de cocher : {id, av: ids qui étaient déjà prêtes} */
const coQ=t=>`« ${esc(t.titre)} »`;
const coTri=(a,b)=>etapeOf(a)-etapeOf(b)||num(a.ordre)-num(b.ordre);
/* x vient-elle avant t dans la même pièce ? (étape précédente, ou plus haut dans la même étape) */
const coAvant=(x,t,meme)=>x!==t&&x.cat!=='Achat'&&x.piece===t.piece&&etapeOf(x)>=0&&etapeOf(t)>=0&&(etapeOf(x)<etapeOf(t)||(meme&&etapeOf(x)===etapeOf(t)&&num(x.ordre)<num(t.ordre)));
/* Ce qui empêche de commencer une tâche aujourd'hui, en mots, ou '' si elle est prête. Les heures des Homies ne comptent pas. */
function coBloque(t,pl){const td=pl.td,r=pl.res.get(t.id);if(!r)return'';
  if(r.st==='attente')return r.apresT?`après ${coQ(r.apresT)}`:r.prime?`quand l’aide « ${esc(r.prime.nom)} » sera accordée`:`il faut d’abord ${coQ(r.achat)}`;
  const a=[...(r.achats||[])].sort((x,y)=>(y.liv||'').localeCompare(x.liv||''))[0];
  if(a)return`après la livraison de ${coQ(a)}${a.liv&&a.liv>=td?', '+jourDit(a.liv,td):''}`;
  const av=tasks.filter(x=>!x.fait&&(coAvant(x,t)||(coAvant(x,t,true)&&((pl.res.get(x.id)||{}).achats||[]).length))).sort(coTri).pop();
  if(av)return`après ${coQ(av)}`;
  const s=tasks.filter(x=>x.fait&&coAvant(x,t,true)&&sechFin(x)>=td).sort((x,y)=>sechFin(x).localeCompare(sechFin(y))).pop();
  if(s)return`quand ${coQ(s)} sera sec, après le ${fmtJ(sechFin(s))}`;
  if(t.date&&t.date>td)return`jour choisi : ${jourDit(t.date,td)}`;
  if(t.debut&&t.debut>td)return t.debut===addD(td,1)?'pas avant demain':`pas avant le ${fmtJ(t.debut)}`;
  if(t.art)return r.fondsArt?`un artisan, à partir du ${fmtJ(r.fondsArt)}, quand l’argent sera là`:'un artisan s’en charge';
  return''}
/* Pourquoi elle est prête : ce qui vient de la débloquer */
function coPourquoi(t,td){const L=tasks.filter(x=>x.fait&&x.faitLe&&coAvant(x,t,true)).sort((a,b)=>a.faitLe.localeCompare(b.faitLe));
  const s=L.filter(x=>sechJ(x)&&sechFin(x)>=addD(td,-21)).pop();if(s)return`Débloqué : ${coQ(s)} est sec`;
  if(besoins(t).some(id=>all.some(a=>a.id===id)))return'Débloqué : tu as tout ce qu’il te faut';
  const p=L.filter(x=>x.faitLe>=addD(td,-14)).pop();return p?`Débloqué : ${coQ(p)} est fait`:'Rien ne la bloque'}
/* Les tâches prêtes, dans l'ordre du planning, et les autres, par date probable */
function coListes(pl,todo){const rang=new Map();for(const d of[...pl.days.keys()].sort())for(const x of pl.days.get(d))if(!rang.has(x.t.id))rang.set(x.t.id,rang.size);
  const R=t=>rang.has(t.id)?rang.get(t.id):1e6,piece=(a,b)=>num(a.pieceOrdre)-num(b.pieceOrdre)||num(a.ordre)-num(b.ordre);
  const full=plan(cur,{complet:true}).res,S=t=>(full.get(t.id)||{}).start||'9999',pret=[],bientot=[];
  for(const t of todo){const q=coBloque(t,pl);if(q)bientot.push({t,q});else pret.push(t)}
  return{pret:pret.sort((a,b)=>R(a)-R(b)||piece(a,b)),bientot:bientot.sort((a,b)=>S(a.t).localeCompare(S(b.t))||piece(a.t,b.t))}}
/* Date de fin de tout le chantier, comme si les achats étaient commandés à temps (plan complet) */
function coFin(todo){const f=finOf(plan(cur,{complet:true}),todo),an=f.e&&f.e.slice(0,4)!==today().slice(0,4)&&f.e>addD(today(),300)?' '+f.e.slice(0,4):'';
  if(!todo.length)return{net:'terminé',flou:'terminé'};if(f.far)return{net:'dans plus de 2 ans',flou:'dans plus de 2 ans'};if(!f.e)return{net:'à estimer',flou:'à estimer'};
  const d=D(f.e),j=d.getUTCDate(),m=d.toLocaleDateString('fr-BE',{month:'long',timeZone:'UTC'}),net=`vers le ${j===1?'1er':j} ${m}${an}`;
  return{e:f.e,net,flou:f.e<=addD(today(),21)?net:j<=10?`vers début ${m}${an}`:j<=20?`vers la mi-${m}${an}`:`vers fin ${m}${an}`}}
const coH=(t,pl)=>{const r=pl.res.get(t.id);return r&&r.est?'≈ 2 h':hh(r?r.h:mid(t))};
const coPlus=(n,mot,html)=>`<details class="nxs"><summary class="nxh">${ic('liste')}${n} ${mot}</summary><ul class="coli">${html}</ul></details>`;
const coSuite=t=>{const L=tasks.filter(x=>!x.fait&&coAvant(t,x,true)).sort(coTri).slice(0,2);return L.length?`<p class="comu">Ensuite : ${L.map(x=>esc(x.titre)).join(', puis ')}</p>`:''};
/* « A », « B » ou « C » : ce qu'on ne pourra pas faire sans l'achat */
const coNi=L=>L.slice(0,2).map(coQ).join(' ni ')+(L.length>2?` (et ${L.length-2} autre${L.length>3?'s':''})`:'');
function coGrande(t,pl){const a=aideOf(t);return`<div class="nx"><div class="cps">${chipP(t.piece)}<span class="chp mt">${ic('clock')}${coH(t,pl)}</span>${personOf(t)?chipW(personOf(t).nom):''}</div>
  <h3><button type="button" class="nxt" data-ed="${esc(t.id)}" title="Ouvrir la tâche">${esc(t.titre)}</button></h3><p class="cook">${ic('unlock')}<span>${coPourquoi(t,pl.td)}</span></p>${coSuite(t)}
  ${canWrite?`<div class="nxb"><button type="button" class="pri" data-ck="${esc(t.id)}">${ic('ok')}C’est fait</button><button type="button" data-later="${esc(t.id)}">${ic('tard')}Pas maintenant</button><button type="button" data-bloque="${esc(t.id)}">${ic('stop')}C’est bloqué</button></div>`:''}
  ${a?`<details class="nxa"><summary>${ic('aide')}Comment s’y prendre ?</summary><div class="aide">${aideHTML(a)}</div></details>`:''}</div>`}
const coPetite=(t,pl)=>`<li class="cot">${canWrite?`<button class="ck" data-ck="${esc(t.id)}" aria-pressed="false" aria-label="Marquer fait : ${esc(t.titre)}" title="Marquer fait"><span></span></button>`:''}<button type="button" class="coo" data-ed="${esc(t.id)}"><b>${esc(t.titre)}</b><small>${esc(t.piece||'')}${t.piece?' · ':''}${coPourquoi(t,pl.td)}</small></button><em>${coH(t,pl)}</em></li>`;
const coLigne=(t,q,e)=>`<li><button type="button" class="coo" data-ed="${esc(t.id)}"><b>${esc(t.titre)}</b><small>${q}</small></button>${e?`<em>${e}</em>`:''}</li>`;
/* Les achats qui débloquent des tâches : à commander maintenant (ou bientôt), quand l'argent sera là, et livraisons attendues */
function coAchats(td){const L=[];
  for(const a of tasks){if(!isAchat(a)||a.art||a.cat!=='Achat'||a.fait||a.sa==='recu')continue;const deb=tasks.filter(t=>!t.fait&&needs(t,a.id)).sort(coTri);if(!deb.length)continue;
    if(a.sa==='commande'){if(a.liv&&a.liv<td)L.push({a,deb,c:'',k:'liv'});continue}
    const F=fondsDe(a.id),c=cmdAvant(a);L.push({a,deb,c,F,k:F&&(F.manque||F.d>td)?'argent':c&&c>addD(td,30)?'loin':'cmd'})}
  return L.sort((x,y)=>(x.c||'9999').localeCompare(y.c||'9999')||num(x.a.pieceOrdre)-num(y.a.pieceOrdre)||num(x.a.ordre)-num(y.a.ordre))}
function coAchat({a,deb,c,F,k},td){const s=k==='liv'?`Il devait arriver le ${fmtJ(a.liv)}. Demande des nouvelles : il faut l’avoir pour ${coQ(deb[0])}.`:`Sinon, tu ne pourras pas faire ${coNi(deb)}.`;
  const j=delai(a),q=k==='argent'?(F.manque?'Pas encore financé':`À commander à partir du ${fmtJ(F.d)}, quand l’argent sera là`):k==='liv'?'':c>td?`Idéalement avant le ${fmtJ(c)}`:`Compte environ ${j%7===0?j/7+' semaine'+(j>7?'s':''):j+' jour'+(j>1?'s':'')} de livraison`;
  return`<li${TICKET_ON?` class="${tkCl(a).trim()}"`:''}>${tkTal(a)}<div class="coah"><button type="button" class="coo" data-ed="${esc(a.id)}"><b>${esc(a.titre)}</b></button>${num(a.pe)?`<em>${eur(num(a.pe))}</em>`:''}</div><p>${s}</p>${q?`<p class="comu">${q}</p>`:''}
    ${canWrite&&k!=='argent'?`<div class="sab">${k==='liv'?`<button type="button" data-arecu="${esc(a.id)}">${ic('boite')}C’est arrivé</button><button type="button" data-ed="${esc(a.id)}">${ic('cal')}Nouvelle date</button>`:`<button type="button" data-acmd="${esc(a.id)}">${ic('camion')}C’est commandé</button><button type="button" data-arecu="${esc(a.id)}">${ic('boite')}Je l’ai déjà</button>`}</div>`:''}</li>`}
/* Le bravo après « C'est fait » : la pièce avance, et ce que ça vient de débloquer */
function coBravo(pret){const t=coBrv&&tasks.find(x=>x.id===coBrv.id);if(!t||!t.fait){coBrv=null;return''}
  const W=tasks.filter(x=>x.piece===t.piece&&x.cat!=='Achat'),reste=W.filter(x=>!x.fait),s=stats(W),n=pret.filter(x=>!coBrv.av.has(x.id)),sec=etapeOf(t)>=0&&sechFin(t)>=today()&&reste.length?sechFin(t):'';
  return`<section class="bcard cobr" aria-live="polite">${mascot('bravo')}<h2>${coQ(t)}, c’est fait !</h2><p>${!reste.length?`C’était la dernière tâche. <b>${esc(t.piece||'Tout')}</b> : terminé, bravo !`:`${t.piece?`<b>${esc(t.piece)}</b> : ${s.p} % fait. `:''}${sec?`Laisse sécher jusqu’au ${fmtJ(sec)}, je te préviens ici quand la suite est prête.`:''}`}</p>
    ${n.length?`<p class="cook">${ic('unlock')}<span>Tu viens de débloquer</span></p><div class="cps">${n.slice(0,4).map(chipT).join('')}</div>`:''}<div class="sab"><button type="button" data-cobrv>${ic('ok')}Continuer</button></div></section>`}
function coachHTML(pl,todo,W){const td=pl.td,surPlan=location.hash==='#planning',vide=!tasks.length;
  $('coMain').hidden=surPlan;$('coPlan').hidden=!surPlan;$('wNext').hidden=!vide;for(const el of document.querySelectorAll('.coz'))el.hidden=vide;
  if(vide){$('coPlanT').innerHTML=coRetour;for(const id of['coTog','coJours','coDates','pCard'])$(id).hidden=true;return}
  const F=coFin(todo);if(surPlan){coachPlan(pl,todo,W,F);return}
  const me=moi(),P=people(),{pret,bientot}=coListes(pl,todo),mien=t=>{const p=personOf(t);return!me||!p||p.nom===me},A=coAchats(td),cs=coBrv?null:coConseil(pl,pret,bientot,A),prem=cs&&cs.ids&&(cs.p||[])[0],L=pret.filter(mien).sort((a,b)=>(b.id===prem)-(a.id===prem)),cmd=A.filter(x=>x.k==='cmd'||x.k==='liv'),tard=A.filter(x=>x.k==='argent'||x.k==='loin');
  const br=coBravo(pret),chips=P.length>1?`<div class="wch" role="group" aria-label="Pour qui">${['',...P.map(p=>p.nom)].map(n=>`<button type="button" data-moi="${esc(n)}" aria-pressed="${me===n}">${n?badge(n)+' '+esc(n):'Tout le monde'}</button>`).join('')}</div>`:'';
  const dit=!todo.length?'<b>Tout est fait sur ce chantier. Bravo !</b>':L.length?`<b>${L.length>1?`${L.length} tâches sont prêtes.`:'Une tâche est prête.'}</b> ${L.length>1?'Commence par celle du dessus, ou choisis celle qui te tente.':'Le reste attend son tour.'}`
    :pret.length?`<b>Rien pour ${esc(me)} pour l’instant.</b> Regarde ce qui est prêt pour tout le monde.`:cmd.length?'<b>La suite attend un achat.</b> Regarde « N’oublie pas » : c’est ce qui débloque ton chantier.':'<b>Rien à faire pour l’instant.</b> Profites-en pour souffler : la suite est dans « Bientôt ».';
  $('coDit').innerHTML=br||(cs&&cs.ids?coCsH(cs):`<div class="sai">${mascot(todo.length?'content':'bravo',false)}<p>${dit}${cs==='cours'?'<small class="cocsa" role="status">Je cherche mon conseil du jour<span class="sodots" aria-hidden="true"><i></i><i></i><i></i></span></small>':''}</p></div>`);
  $('coNow').hidden=!todo.length||(!L.length&&P.length<2);
  $('coNow').innerHTML=`<div class="dh"><h2>À faire maintenant</h2></div>${chips}`+(L.length?coGrande(L[0],pl)+(L.length>1?`<ul class="coli">${L.slice(1,3).map(t=>coPetite(t,pl)).join('')}</ul>`:'')+(L.length>3?coPlus(L.length-3,`autre${L.length>4?'s':''} tâche${L.length>4?'s':''} prête${L.length>4?'s':''}`,L.slice(3).map(t=>coPetite(t,pl)).join('')):''):'<p class="empty" style="padding:12px 0">Rien de prêt pour l’instant.</p>');
  const aid=tasks.filter(t=>!t.fait&&(r=>r&&r.st==='attente'&&r.prime&&!r.apresT&&(prmSuivi(t)[r.prime.k]||{}).st==='suivie')(pl.res.get(t.id)));
  const dvf=dpCartes();
  $('coOub').hidden=!dvf.length&&!cmd.length&&!tard.length&&!aid.length;
  $('coOub').innerHTML=`<div class="dh"><h2>N’oublie pas</h2></div><ul class="coach">${dvf.join('')}${cmd.slice(0,3).map(x=>coAchat(x,td)).join('')}${aid.map(t=>`<li><div class="coah"><b>Demander l’aide « ${esc(pl.res.get(t.id).prime.nom)} »</b></div><p>Elle se demande avant les travaux : ${coQ(t)} attend l’accord.</p><div class="sab"><button type="button" data-ed="${esc(t.id)}">${ic('prix')}Voir l’aide</button></div></li>`).join('')}</ul>`
    +(cmd.length>3?`<details class="nxs"><summary class="nxh">${ic('achat')}${cmd.length-3} autre${cmd.length>4?'s':''} achat${cmd.length>4?'s':''}</summary><ul class="coach">${cmd.slice(3).map(x=>coAchat(x,td)).join('')}</ul></details>`:'')
    +(tard.length?`<details class="nxs"><summary class="nxh">${ic('tard')}Plus tard (${tard.length})</summary><ul class="coach">${tard.map(x=>coAchat(x,td)).join('')}</ul></details>`:'');
  $('coBie').hidden=!bientot.length;
  const bl=x=>coLigne(x.t,`${x.t.piece?esc(x.t.piece)+' · ':''}${x.q}`);
  $('coBie').innerHTML=`<div class="dh"><h2>Bientôt</h2></div><ul class="coli">${bientot.slice(0,4).map(bl).join('')}</ul>${bientot.length>4?coPlus(bientot.length-4,`autre${bientot.length>5?'s':''} tâche${bientot.length>5?'s':''}`,bientot.slice(4).map(bl).join('')):''}`;
  const fait=W.filter(t=>t.fait).sort((a,b)=>(b.faitLe||'').localeCompare(a.faitLe||'')),sem=fait.filter(t=>t.faitLe&&t.faitLe>addD(td,-7)),V=sem.length?sem:fait;
  $('coFait').hidden=!fait.length;
  $('coFait').innerHTML=`<div class="dh"><h2>Déjà fait</h2></div><p><b>${sem.length?`${sem.length} tâche${sem.length>1?'s':''} ces 7 derniers jours, bravo !`:`${fait.length} tâche${fait.length>1?'s':''} depuis le début.`}</b></p><p class="comu">${V.slice(0,4).map(t=>esc(t.titre)).join(', ')}${V.length>4?` et ${V.length-4} autre${V.length>5?'s':''}`:''}</p>`;
  $('coEnd').innerHTML=`<div class="cofin"><span>Fin des travaux<small>à votre rythme actuel</small></span><b>${esc(F.flou)}</b></div><a class="ib" href="#planning">${ic('cal')}Voir le planning</a>`;
  $('coNot').innerHTML=notifNote()}
/* ---------- Le conseil du jour de SoonAi ----------
   Les listes ci-dessus disent ce qui est possible ; SoonAi y cherche une idée que les règles ne voient pas (regrouper, profiter d'un séchage…).
   Un appel au plus par jour et par chantier sur cet appareil, et seulement si le chantier a changé depuis le dernier conseil. Le contexte est
   court (coCsCtx), pas tout le chantier. Le conseil est gardé sur l'appareil et disparaît dès qu'une tâche dont il parle est faite ou repoussée. */
const CO_CS_Q=`Donne-moi ton conseil du jour : UNE idée que ma liste ne montre pas déjà, et ce que j'y gagne. Cherche dans cet ordre :
1. "meme_travail" : le même travail prêt dans plusieurs pièces. Le faire à la suite évite de ressortir et de nettoyer deux fois les outils.
2. "debloque" : la tâche prête qui en débloque le plus. Dis lesquelles.
3. "ca_seche" ou "achats_qui_debloquent" : quoi faire pendant l'attente, ou quoi commander d'abord.
4. Peu d'heures aujourd'hui : la petite tâche qui tient dedans.
Une simple suite de deux tâches dans la même pièce n'est PAS une idée : la liste la montre déjà. Si tu n'as que ça, ne conseille rien.
Règles : appuie-toi seulement sur le JSON, n'invente ni tâche, ni date, ni durée, ni technique. Ne conseille jamais de commencer une tâche de "bientot" avant que sa raison soit levée. Ne dis jamais que quelque chose est en retard. Deux phrases, 180 caractères au plus : l'idée, puis le gain. Pas d'identifiant ni de total d'heures dans le texte. La première tâche de "taches" est celle par laquelle commencer.
Ta réponse en texte est uniquement ce JSON, sans rien autour : {"conseil":"…","taches":["t1"]}. Si tu n'as rien d'utile : {"conseil":"","taches":[]}.`;
const CO_CS_V='v2-'; /* à changer quand les consignes changent : chacun reçoit un nouveau conseil le lendemain */
let coCsBusy='';const coCsRate=new Set(); /* chantier en cours d'appel ; chantiers où l'appel a échoué (pas de nouvel essai avant de rouvrir) */
const coCsLit=()=>{try{const c=JSON.parse(LS.get('hs_conseil_'+cur)||'null');return c&&typeof c==='object'?c:null}catch(e){return null}};
const coCsGarde=(pid,c)=>LS.set('hs_conseil_'+pid,JSON.stringify(c));
/* Ce qui, en changeant, mérite un nouveau conseil */
function coCsSig(pret,bientot,A){const s=JSON.stringify([pret.map(t=>t.id).sort(),bientot.map(x=>x.t.id).sort(),A.map(x=>x.a.id+x.k).sort()]);let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return CO_CS_V+s.length+'-'+h.toString(36)}
/* Le résumé envoyé : les tâches prêtes, les suivantes, les achats qui débloquent, ce qui sèche, les heures. Des numéros courts à la place des identifiants. */
function coCsCtx(pl,pret,bientot,A){const td=pl.td,ids=new Map(),nu=t=>{const k='t'+(ids.size+1);ids.set(k,t.id);return k},brut=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
  const T=t=>{const e=etapeOf(t),q=personOf(t);return{id:nu(t),titre:t.titre,piece:t.piece||'',etape:e>=0?etapeNom(e):'',heures:Math.round(((pl.res.get(t.id)||{}).h||mid(t)||2)*10)/10,qui:q?q.nom:''}};
  /* Des indices calculés ici, pour que SoonAi n'ait pas à les deviner : ce que chaque tâche prête débloque, et le même travail dans plusieurs pièces */
  const dbl=t=>bientot.filter(x=>x.t!==t&&x.q.startsWith(`après ${coQ(t)}`)&&x.t.piece===t.piece).map(x=>x.t.titre).slice(0,4),G=new Map();
  for(const t of pret.slice(0,15)){const e=etapeOf(t);if(e>=0&&t.piece)G.set(e,[...(G.get(e)||[]),t])}
  const meme=[...G].filter(([,L])=>new Set(L.map(t=>t.piece)).size>1).slice(0,3).map(([e,L])=>({etape:etapeNom(e),taches:L.slice(0,5).map(t=>`${t.titre} (${t.piece})`)}));
  return{ids,ctx:{meme_travail:meme,aujourdhui:td,jour:JOURS[wd(td)],heures_aujourdhui:people().map(p=>({nom:p.nom,h:capOf(p,td)})),
    pret:pret.slice(0,15).map(t=>{const d=dbl(t);return d.length?{...T(t),debloque:d}:T(t)}),bientot:bientot.slice(0,15).map(x=>({...T(x.t),raison:brut(x.q)})),
    achats_qui_debloquent:A.filter(x=>x.k!=='loin').slice(0,6).map(x=>({titre:x.a.titre,pour:x.deb.slice(0,4).map(t=>t.titre),livraison_jours:delai(x.a),etat:x.k==='liv'?'livraison attendue':x.k==='argent'?'argent pas encore là':'à commander'})),
    ca_seche:sechCours().filter(t=>etapeOf(t)>=0).slice(0,5).map(t=>({titre:t.titre,piece:t.piece||'',sec_apres_le:sechFin(t)})),
    fait_cette_semaine:tasks.filter(t=>t.fait&&t.cat!=='Achat'&&t.faitLe>addD(td,-7)).slice(0,6).map(t=>t.titre)}}}
/* La réponse de SoonAi, vérifiée : {t, ids} ou null si elle n'est pas utilisable */
function coCsOk(txt,ids){try{const m=String(txt||'').match(/\{[\s\S]*\}/),o=m&&JSON.parse(m[0]);if(!o||typeof o.conseil!=='string')return null;const t=o.conseil.replace(/\s+/g,' ').trim();
    if(!t)return null;if(t.length>400||/retard|\bt\d+\b/i.test(t))return null;
    const L=(Array.isArray(o.taches)?o.taches:[]).map(String);if(!L.length||L.some(k=>!ids.has(k)))return null;return{t,ids:[...new Set(L.map(k=>ids.get(k)))].slice(0,3)}}catch(e){return null}}
/* Encore valable ? Toutes ses tâches sont là et pas faites, et celles qui étaient prêtes le sont toujours. */
const coCsVu=(c,pret)=>!!c&&!!c.t&&!c.lu&&Array.isArray(c.ids)&&c.ids.length>0&&c.ids.every(id=>tasks.some(t=>t.id===id&&!t.fait))&&(c.p||[]).every(id=>pret.some(t=>t.id===id));
async function coCsAppel(pid,sig,pl,pret,bientot,A){coCsBusy=pid;const{ids,ctx}=coCsCtx(pl,pret,bientot,A),P=new Set(pret.map(t=>t.id));let r=null;
  try{r=await sb.functions.invoke(ASSIST_FN,{body:{outils:[],message:CO_CS_Q,historique:[],contexte:ctx}})}catch(e){r=null}
  coCsBusy='';
  if(!r||r.error||!r.data)coCsRate.add(pid); /* pas de réseau, limite du jour : la page reste utile sans conseil */
  else{const o=coCsOk(r.data.texte,ids);coCsGarde(pid,{d:pl.td,sig,...(o?{t:o.t,ids:o.ids,p:o.ids.filter(i=>P.has(i))}:{t:''})})}
  if(cur===pid&&view()==='bord')render()}
/* Le conseil à montrer, ou 'cours' pendant que SoonAi réfléchit, ou null. Lance l'appel s'il est temps. */
function coConseil(pl,pret,bientot,A){const c=coCsLit(),ok=coCsVu(c,pret);if(coCsBusy===cur)return ok?c:'cours';
  if(!canWrite||!sb||!sb.functions||!navigator.onLine||coCsBusy||coCsRate.has(cur)||pret.length+bientot.length<3||(c&&c.d===pl.td))return ok?c:null;
  const sig=coCsSig(pret,bientot,A);if(c&&c.sig===sig)return ok?c:null;
  coCsAppel(cur,sig,pl,pret,bientot,A);return ok?c:'cours'}
const coCsTx=c=>`Ton conseil du jour : « ${c.t} » Explique-moi pourquoi et comment m’y prendre.`;
const coCsH=c=>`<section class="bcard cocs" aria-label="Le conseil de SoonAi"><div class="cocst">${mascot('content',false)}<div><h2>Mon conseil du jour</h2><p>${esc(c.t)}</p></div></div>
    <div class="cps">${c.ids.map(id=>tasks.find(t=>t.id===id)).filter(Boolean).map(chipT).join('')}</div>
    <div class="sab"><button type="button" data-cocs="plus">${ic('aide')}Explique-moi</button><button type="button" data-cocs="lu">${ic('ok')}Compris</button></div></section>`;
const coRetour=`<a class="ib" href="#bord">${ic('retour')}Ma semaine</a>`;
/* ---------- La page Planning ---------- */
const coVue=()=>LS.get('hs_plvue')||(innerWidth<800?'jours':'tableau');
function coachPlan(pl,todo,W,F){const td=pl.td,v=coVue(),s=stats(W),att=todo.filter(t=>(pl.res.get(t.id)||{}).st==='attente').length,man=((fonds()||{by:{}}).by[cur]||{}).manque||0,full=plan(cur,{complet:true}).res;
  const h=todo.filter(t=>!t.art).reduce((a,t)=>a+((full.get(t.id)||{}).h||0),0);let wk=0;for(let i=0;i<7;i++)for(const p of people())wk+=capOf(p,addD(td,i));
  HELP.finc=`Il reste environ <b>${hh(h)}</b> de travail, et vous avez prévu <b>${hh(wk)}</b> cette semaine. Je place les tâches dans vos heures, avec les livraisons et les temps de séchage, et je tiens compte de votre rythme réel.<br><br>Ce n’est pas un ultimatum : la date bouge toute seule avec votre avancement.`;
  $('coPlanT').innerHTML=`${coRetour}<section class="bcard"><div class="dh"><h2>Fin des travaux <button type="button" class="info" data-help="finc" aria-label="Pourquoi cette date ?">i</button></h2><span>à votre rythme</span></div><p class="cobig">${esc(F.net)}</p>
    <div class="mini" role="img" aria-label="${s.p} % du travail fait"><i style="width:${s.p}%"></i></div><p class="comu">${s.p} % du travail est fait.${att?' La date compte tout le chantier, si les achats sont commandés à temps.':''}${man?` Il manque environ ${eur(man)} pour tout financer.`:''}</p></section>`;
  $('coTog').hidden=false;for(const b of $('coTog').children)b.setAttribute('aria-pressed',b.dataset.covue===v);
  $('pCard').hidden=v!=='tableau';$('coJours').hidden=v!=='jours';if(v!=='tableau')$('dSec').hidden=true;
  let H='';
  for(let i=0,n=0;i<28&&n<7;i++){const d=addD(td,i),m=new Map();for(const x of pl.days.get(d)||[]){if(x.t.projet!==cur)continue;const g=m.get(x.t.id)||{t:x.t,h:0,w:new Set()};g.h+=x.h;g.w.add(x.who);m.set(x.t.id,g)}
    if(!m.size)continue;n++;H+=`<h3>${i===0?'Aujourd’hui':i===1?'Demain':fmtJ(d).replace(/^./,c=>c.toUpperCase())}</h3><ul class="coli">${[...m.values()].map(g=>coLigne(g.t,[g.t.piece?esc(g.t.piece):'',[...g.w].map(w=>w==='Artisan'?'un artisan':esc(w)).join(' et ')].filter(Boolean).join(' · '),hh(g.h))).join('')}</ul>`}
  $('coJours').innerHTML=`<div class="dh"><h2>Jour par jour</h2></div>${H||'<p class="empty" style="padding:12px 0">Rien de prévu pour l’instant.</p>'}${att?`<p class="comu">${att} tâche${att>1?'s':''} s’ajouter${att>1?'ont':'a'} ici quand ${att>1?'leurs achats seront commandés':'son achat sera commandé'}.</p>`:''}`;
  const R=[];for(const t of todo){const r=pl.res.get(t.id)||{};if(t.art&&r.start)R.push({d:r.start,t,q:'un artisan'});else if(t.date&&t.date>=td)R.push({d:t.date,t,q:'jour choisi'})}
  for(const a of tasks)if(a.cat==='Achat'&&!a.fait&&a.sa==='commande'&&a.liv&&a.liv>=td)R.push({d:a.liv,t:a,q:'livraison'});
  for(const x of coAchats(td))if((x.k==='cmd'||x.k==='loin')&&x.c>td)R.push({d:x.c,t:x.a,q:`à commander avant, pour ${coQ(x.deb[0])}`});
  for(const t of sechCours())if(etapeOf(t)>=0)R.push({d:sechFin(t),t,q:'fin du séchage'});
  R.sort((a,b)=>a.d.localeCompare(b.d));$('coDates').hidden=!R.length;
  $('coDates').innerHTML=`<div class="dh"><h2>Dates à retenir</h2></div><ul class="coli">${R.slice(0,8).map(x=>coLigne(x.t,x.q,jourDit(x.d,td))).join('')}</ul>`}
/* ---------- Mise en place : les cartes existantes changent de page, rien n'est dupliqué ---------- */
if(COACH_ON){const w=$('vBord').firstElementChild;w.classList.add('cowrap');document.body.classList.add('coachon');
  w.insertAdjacentHTML('beforeend',`<div id="coMain"><div class="coz" id="coDit"></div>
      <div class="cogrid"><div class="cocol coz"><section class="bcard" id="coNow" aria-label="À faire maintenant" style="order:1"></section><section class="bcard" id="coBie" aria-label="Bientôt" style="order:4"></section></div>
      <div class="cocol coz"><section class="bcard" id="coOub" aria-label="N’oublie pas" style="order:3"></section><section class="bcard cofait" id="coFait" aria-label="Déjà fait" style="order:6"></section><section class="bcard" id="coEnd" aria-label="Fin des travaux" style="order:7"></section><div id="coNot" style="order:8"></div></div></div></div>
    <div id="coPlan" hidden><div id="coPlanT"></div><div class="cotog" id="coTog" role="group" aria-label="Affichage du planning"><button type="button" data-covue="jours">${ic('liste')}Jour par jour</button><button type="button" data-covue="tableau">${ic('cal')}Tableau</button></div><section class="bcard" id="coJours" aria-label="Jour par jour"></section><section class="bcard" id="coDates" aria-label="Dates à retenir"></section></div>`);
  $('coMain').prepend($('wNext'));$('wPluie').style.order=2;$('coOub').before($('wPluie'));$('wSech').style.order=5;$('coBie').after($('wSech'));
  $('coJours').after($('pCard'),$('dSec').parentNode);$('coPlan').append($('surv'),$('wRooms'));
  for(const b of document.querySelectorAll('#aiEx [data-aiex]'))if(/retard/.test(b.textContent))b.textContent='Qu’est-ce que je peux faire aujourd’hui ?';
  /* avant que la tâche soit cochée (enregistrement.js) : retenir ce qui était déjà prêt, pour dire ce qu'elle débloque */
  document.addEventListener('click',e=>{const b=e.target.closest('#coMain [data-ck]');if(!b||!canWrite)return;const pl=plan(cur);
    coBrv={id:b.dataset.ck,av:new Set(coListes(pl,tasks.filter(t=>t.cat!=='Achat'&&!t.fait)).pret.map(t=>t.id))};scrollTo({top:0,behavior:'smooth'})},true);
  document.addEventListener('click',e=>{const b=e.target.closest('[data-cobrv],[data-covue]');if(!b)return;if(b.dataset.covue)LS.set('hs_plvue',b.dataset.covue);else coBrv=null;render()});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-cocs]');if(!b)return;const c=coCsLit();if(!c)return;
    if(b.dataset.cocs==='plus'){openAI();aiSend(coCsTx(c))}else{coCsGarde(cur,{...c,lu:1});render()}});
  addEventListener('hashchange',()=>{coBrv=null})}
