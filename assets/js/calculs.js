/* HomeSoon — Les calculs : planning, argent disponible, budget, dates de fin.
   Fichier 2 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Planning ---------- */
const isWork=t=>t.cat!=='Achat'&&!t.art&&mid(t)>0;
const delai=a=>num(a.del)||7;
/* Fournitures d'une tâche : les achats qu'elle attend (attends[] ; l'ancien champ attend, une seule fourniture, reste lu). */
const besoins=t=>[...new Set([...(Array.isArray(t.attends)?t.attends:[]),t.attend].filter(Boolean))];
const needs=(t,aid)=>besoins(t).includes(aid); /* délai de livraison d'un achat, en jours */
/* Écart entre temps réel et estimation, par catégorie (dès 2 tâches renseignées). */
function calib(){
  const m=new Map();let R=0,E=0,n=0;
  for(const t of all)if(t.fait&&num(t.hr)>0&&mid(t)>0){const k=t.cat||'';const o=m.get(k)||{r:0,e:0,n:0};o.r+=num(t.hr);o.e+=mid(t);o.n++;m.set(k,o);R+=num(t.hr);E+=mid(t);n++}
  const cl=v=>Math.min(3,Math.max(.5,v)),g=n>=2?cl(R/E):1;
  const by=new Map([...m].map(([k,o])=>[k,o.n>=2?cl(o.r/o.e):g]));
  return{g,n,f:t=>by.has(t.cat||'')?by.get(t.cat||''):g};
}
/* Rythme réel, par personne : travail fait / heures déclarées, sur 14 et 28 jours (moyenne des deux),
   tiré vers 100 % tant qu'il y a peu de recul, et borné entre 40 % et 130 %. Le travail coché sans personne
   est réparti entre tous au prorata de leurs heures. */
function rythme(td){
  const mine=all,P=people();
  const first=mine.filter(t=>t.fait&&isWork(t)&&t.faitLe).map(t=>t.faitLe).sort()[0];
  if(!first||!mine.some(t=>t.fait&&isWork(t)&&t.faitLe&&t.faitLe<td&&t.faitLe>=addD(td,-28)))return{r:1,ok:false,by:{}};
  const win=n=>{const from=[first,addD(td,-n)].sort().pop();if(from>addD(td,-5))return null;const av={},dn={};
    for(const p of P){av[p.nom]=0;dn[p.nom]=0;for(let d=from;d<td;d=addD(d,1))av[p.nom]+=capOf(p,d)}
    const tot=P.reduce((a,p)=>a+av[p.nom],0);
    for(const t of mine)if(t.fait&&isWork(t)&&t.faitLe&&t.faitLe>=from&&t.faitLe<td){const h=num(t.hr)||mid(t),q=norm(t.qui),pp=q&&P.find(x=>norm(x.nom)===q);
      if(pp)dn[pp.nom]+=h;else if(tot)for(const x of P)dn[x.nom]+=h*av[x.nom]/tot}
    return{av,dn,A:tot,D:P.reduce((a,p)=>a+dn[p.nom],0)}};
  const a=win(14);if(!a||!a.A)return{r:1,ok:false,by:{}};const b=win(28)||a;
  const rat=(d,v)=>Math.min(1.3,Math.max(.4,(d+6)/(v+6)));
  const by={};for(const p of P)by[p.nom]=(rat(a.dn[p.nom],a.av[p.nom])+rat(b.dn[p.nom],b.av[p.nom]))/2;
  return{r:(rat(a.D,a.A)+rat(b.D,b.A))/2,ok:true,by};
}
/* Un seul planning pour tous les projets en cours : les heures de chacun ne sont distribuées qu'une fois.
   Priorité : l'ordre des projets dans « Mes chantiers » (le premier se sert d'abord ; quand il ne peut pas avancer,
   le temps libre va au suivant). plan(pid) renvoie ce planning commun (mémorisé jusqu'au prochain affichage).
   opt.prevu : calcul « si chacun tient 100 % de ses heures », pour comparer.
   opt.complet : tout le chantier, comme si chaque achat pas commandé l'était dès que possible (date de fin de la version coach). */
const planMemo=new Map();
function plan(pid,opt){const k=opt&&opt.prevu?'p':opt&&opt.dispo?'d':opt&&opt.complet?'c':'n';if(!planMemo.has(k)){const f=fonds();planMemo.set(k,planCore({...(opt||{}),fonds:f&&f.map}))}return planMemo.get(k)}
/* ---------- Argent disponible (par chantier, facultatif) ----------
   Réglages › Le chantier : argent disponible maintenant + rentrées par mois. Les fournitures pas encore commandées et les artisans
   chiffrés sont financés dans l'ordre où le planning en a besoin ; ce qui dépasse l'argent du moment attend le 1er du mois où il
   sera là. Ce qui est déjà commandé, reçu ou fait et pas encore payé passe en premier. Rien n'est enregistré : c'est un calcul. */
const argentOn=p=>!!p&&(num(p.argent)>0||num(p.rentree)>0);
function fonds(){if(planMemo.has('f'))return planMemo.get('f');let out=null;
  const ps=projects.filter(p=>!p.archive&&argentOn(p));
  if(ps.length){const base=planCore({dispo:true}),td=today(),map=new Map(),by={};
    const need=t=>{const r=base.res.get(t.id);return r&&r.start||''};
    for(const p of ps){const dep=num(p.argent),mo=num(p.rentree),T=all.filter(t=>t.projet===p.id),paye=t=>num(t.pp)>0;
      let cum=0;const mv=[];
      for(const t of T){if(paye(t)||!(num(t.pe)>0))continue;
        if(t.cat==='Achat'){if(t.fait||t.sa==='recu'||t.sa==='commande')cum+=num(t.pe);
          else{const ns=T.filter(x=>!x.fait&&needs(x,t.id)).map(need).filter(Boolean).sort();mv.push({t,n:ns[0]||'9999-12-31'})}}
        else if(t.art){if(t.fait)cum+=num(t.pe);else mv.push({t,n:need(t)||'9999-12-31'})}}
      mv.sort((a,b)=>a.n.localeCompare(b.n)||num(a.t.ordre)-num(b.t.ordre));
      const quand=c=>{if(c<=dep)return td;if(mo<=0)return'';const k=Math.ceil((c-dep)/mo-1e-9),d=new Date(td+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()+k);return d.toISOString().slice(0,10)};
      let manque=0;
      for(const x of mv){cum+=num(x.t.pe);const d=quand(cum);if(d)map.set(x.t.id,{d,dep:cum<=dep});else{manque=cum-dep;map.set(x.t.id,{d:'',manque:true})}}
      by[p.id]={manque:Math.max(0,manque),total:cum}}
    out={map,by,base}}
  planMemo.set('f',out);return out}
const fondsDe=id=>{const f=fonds();return f&&f.map.get(id)};
const planAll=()=>plan();
const planFin=pid=>plan(pid,COACH_ON?{complet:true}:undefined); /* pour les dates de fin affichées */
function planCore(opt){
  const pids=actives().map(p=>p.id);if(cur&&!pids.includes(cur))pids.push(cur); /* un projet terminé qu'on regarde : en dernier */
  const prio=new Map(pids.map((id,i)=>[id,i])),inP=t=>prio.has(t.projet),pr=t=>prio.get(t.projet);
  const td=today(),P=people(),cal=calib(),ry=opt&&opt.prevu?{r:1,ok:false,by:{}}:rythme(td);
  const byId=new Map(all.map(t=>[t.id,t]));
  /* Les 7 prochains jours : les heures déclarées, entières. Au-delà : multipliées par le rythme réel de chacun. */
  const lim=addD(td,7),capP=(p,d)=>capOf(p,d)*(d<lim?1:(ry.by&&ry.by[p.nom]!==undefined?ry.by[p.nom]:ry.r));
  const cap=new Map(),capD=d=>{if(!cap.has(d)){const o={};for(const p of P)o[p.nom]=capP(p,d);cap.set(d,o)}return cap.get(d)};
  const capTot=d=>P.reduce((s,p)=>s+capP(p,d),0);
  /* Ce qui a déjà été fait aujourd'hui occupe une partie de la journée. */
  const c0=capD(td);
  for(const t of all)if(t.fait&&t.faitLe===td&&isWork(t)){const h=num(t.hr)||mid(t),p=personOf(t);
    if(p)c0[p.nom]=Math.max(0,c0[p.nom]-h);
    else{const tot=Object.values(c0).reduce((a,b)=>a+b,0);if(tot)for(const k in c0)c0[k]=Math.max(0,c0[k]-h*c0[k]/tot)}}
  const res=new Map(),days=new Map();
  const put=(t,d,who,h,fix)=>{const r=res.get(t.id);r.parts.push({d,who,h});if(!r.start||d<r.start)r.start=d;if(!r.end||d>r.end)r.end=d;
    if(!days.has(d))days.set(d,[]);days.get(d).push({t,who,h,fix,late:enRetard(t)})};
  const todo=all.filter(t=>!t.fait&&inP(t)&&t.cat!=='Achat');
  for(const t of todo){
    const r={parts:[],start:'',end:'',h:mid(t)*cal.f(t),st:'ok',why:'',from:'',liv:''};res.set(t.id,r);
    if(!mid(t)){r.h=2*cal.g;r.est=true} /* durée inconnue : 2 h en attendant qu'on l'estime */
    /* Fournitures pas encore reçues : la tâche commence à la dernière livraison. Sans date de livraison connue,
       on suppose une livraison après le délai de l'achat (7 jours par défaut) à compter d'aujourd'hui :
       tant que rien n'est commandé, la tâche — et la date de fin — glissent chaque jour. */
    r.achats=besoins(t).map(id=>byId.get(id)).filter(a=>a&&!a.fait&&a.sa!=='recu');
    /* Planning « seulement ce qui est prêt » : tant qu'un achat n'est pas commandé, la tâche attend hors du planning
       (opt.dispo, qui sert à calculer quand commander, fait comme si tout était là). */
    /* Aide à demander avant les travaux, suivie mais pas encore accordée : la tâche attend l'accord (primes.js) */
    const tout=!!opt&&(opt.dispo||opt.complet);
    if(!tout&&typeof prmAttend==='function'){const pa=prmAttend(t);if(pa){r.st='attente';r.prime=pa;r.why='attend l’accord';continue}}
    if(!tout){const nc=r.achats.find(a=>a.sa!=='commande');if(nc){r.st='attente';r.achat=nc;r.why='pas encore commandé';continue}}
    const F=opt&&opt.fonds;
    for(const a of r.achats){const known=a.sa==='commande'&&a.liv;if(opt&&opt.dispo&&!known)continue;
      const f=!known&&F&&F.get(a.id),od=f&&f.d>td?f.d:td,liv=known?a.liv:addD(od,delai(a));if(!r.liv||liv>r.liv){r.liv=liv;r.achat=a;r.suppose=!known;r.fonds=od>td?od:''}}
    if(r.liv)r.from=r.liv>td?r.liv:td;
    if(t.art&&F){const f=F.get(t.id);if(f&&f.d>td&&f.d>(r.from||td)){r.from=f.d;r.fondsArt=f.d}}
    /* opt.dispo : on fait comme si les achats sans date de livraison étaient déjà là, pour savoir quand on en aura besoin */
  }
  /* Dans une pièce, ce qui vient après une tâche en attente (étape suivante, ou plus loin dans la même étape) attend aussi. */
  {const rk0=t=>t.projet+'|'+t.piece,byR=new Map();
   for(const t of todo){const r=res.get(t.id);if(r.st==='attente'&&etapeOf(t)>=0){if(!byR.has(rk0(t)))byR.set(rk0(t),[]);byR.get(rk0(t)).push(t)}}
   if(byR.size)for(const t of todo){const r=res.get(t.id),L0=byR.get(rk0(t));if(r.st!=='ok'||!L0||etapeOf(t)<0)continue;
     const o=L0.find(x=>etapeOf(t)>etapeOf(x)||(etapeOf(t)===etapeOf(x)&&num(t.ordre)>num(x.ordre)));
     if(o){r.st='attente';r.achat=res.get(o.id).achat;r.prime=res.get(o.id).prime;r.why='après « '+o.titre+' »';r.apresT=o}}}
  if(!P.length){for(const r of res.values())if(r.st==='ok')r.st='nodispo';return{res,days,td,ry,cal,P,capTot,capP}}
  const q=todo.filter(t=>res.get(t.id).st==='ok');
  const late=q.filter(t=>t.date&&t.date<td).sort((a,b)=>a.date.localeCompare(b.date)||pr(a)-pr(b));
  const fixed=q.filter(t=>t.date&&t.date>=td).sort((a,b)=>a.date.localeCompare(b.date)||pr(a)-pr(b));
  const pinned=q.filter(t=>!t.date&&t.debut).sort((a,b)=>a.debut.localeCompare(b.debut)||pr(a)-pr(b));
  const rest=q.filter(t=>!t.date&&!t.debut).sort((a,b)=>pr(a)-pr(b)||num(a.pieceOrdre)-num(b.pieceOrdre)||num(a.ordre)-num(b.ordre));
  const rk=t=>t.projet+'|'+t.piece; /* une pièce = une pièce d'un projet */
  /* Étapes : dans chaque pièce, les tâches d'une étape passent après celles des étapes précédentes (les tâches sans étape gardent leur place). */
  const L=[...late,...pinned,...rest];
  for(const pc of new Set(L.map(rk))){const ix=[];L.forEach((t,i)=>{if(rk(t)===pc&&etapeOf(t)>=0)ix.push(i)});
    const st=ix.map(i=>L[i]).map((t,k)=>[t,k]).sort((a,b)=>etapeOf(a[0])-etapeOf(b[0])||a[1]-b[1]).map(x=>x[0]);ix.forEach((i,k)=>L[i]=st[k])}
  /* Séchage (sechage.js) : ce qui vient après une chape, un enduit… dans la pièce attend que ce soit sec, aussi quand la tâche est déjà faite. */
  const DR=new Map(),seche=(t,end)=>{const n=typeof sechJ==='function'?sechJ(t):0;if(!n||!end||etapeOf(t)<0)return;if(!DR.has(rk(t)))DR.set(rk(t),[]);DR.get(rk(t)).push({t,end,d:addD(end,n)})};
  for(const t of all)if(t.fait&&t.faitLe&&inP(t))seche(t,t.faitLe);
  const sechPour=t=>{const e=etapeOf(t);let o=null;if(e>=0)for(const x of DR.get(rk(t))||[]){const y=etapeOf(x.t);if(x.t!==t&&(y<e||(y===e&&num(x.t.ordre)<num(t.ordre)))&&(!o||x.d>o.d))o=x}return o};
  const endBy=new Map(),mark=t=>{const e=etapeOf(t),r=res.get(t.id);if(e<0||!r.end)return;const a=endBy.get(rk(t))||[];if(!a[e]||r.end>a[e])a[e]=r.end;endBy.set(rk(t),a);seche(t,r.end)};
  const after=t=>{const e=etapeOf(t),a=endBy.get(rk(t))||[];let d='',n=-1;for(let i=0;i<e;i++)if(a[i]&&a[i]>d){d=a[i];n=i}return{d:d&&addD(d,1),n}}; /* l'étape suivante démarre le lendemain */
  /* Dans une même étape d'une pièce, ce qui suit une tâche qui attend un achat attend aussi la fin de celle-ci
     (les joints après la pose du carrelage). Les autres tâches d'une étape peuvent avancer en parallèle. */
  const inStep=new Map(),stepKey=t=>rk(t)+'|'+etapeOf(t),stepFrom=t=>{if(etapeOf(t)<0)return'';const o=inStep.get(stepKey(t));return o?o.w:''};
  const stepMark=t=>{const e=etapeOf(t),r=res.get(t.id);if(e<0||!r.start)return;const k=stepKey(t),o=inStep.get(k)||{s:'',w:''};
    if(r.start>o.s)o.s=r.start;if(r.achat&&r.end&&addD(r.end,1)>o.w)o.w=addD(r.end,1);inStep.set(k,o)};
  /* 1. Les dates fixes sont posées sur leur jour, même si la journée déborde. */
  for(const t of fixed){const r=res.get(t.id),c=capD(t.date),p=personOf(t);
    const who=t.art?'Artisan':p?p.nom:Object.keys(c).sort((x,y)=>c[y]-c[x])[0];if(!t.art)c[who]-=r.h;put(t,t.date,who,r.h,true);mark(t);stepMark(t)}
  /* 2. Les tâches en retard, puis toutes les autres dans l'ordre des listes, remplissent les heures libres. */
  /* Les tâches déplacées à la main (« à partir du ») passent avant les autres, à partir de leur jour. */
  for(const t of L){const r=res.get(t.id),p=personOf(t),af=after(t);let left=r.h,d0=[r.from||td,t.debut||td].sort().pop(),d=[d0,af.d||td,stepFrom(t)||td].sort().pop(),n=0;
    if(af.d&&af.d>d0)r.apres={e:af.n,d:af.d};
    {const x=sechPour(t),s=x&&addD(x.d,1);if(s&&s>d){d=s;r.sech={t:x.t,d:s};delete r.apres}}
    /* Tâche confiée à un artisan : elle a sa place dans le planning mais ne prend pas vos heures (8 h par jour ouvré). */
    if(t.art){let k=0;const nd=Math.max(1,Math.ceil(r.h/8));while(k<nd&&n<730){if(wd(d)<5){put(t,d,'Artisan',r.h/nd,false);k++}d=addD(d,1);n++}mark(t);stepMark(t);continue}
    /* Chaque jour, une seule personne travaille sur la tâche (celle qui a le plus de temps libre, la même que la veille à égalité),
       et jamais moins d'une heure, sauf si c'est tout ce qui reste à faire ou toute sa journée. */
    let last='';
    while(left>.01&&n<730){const c=capD(d),ok=w=>{const P0=P.find(x=>x.nom===w);return c[w]>.01&&c[w]>=Math.min(1,left,P0?capP(P0,d):1)-.01};
      const w=p?(ok(p.nom)?p.nom:null):Object.keys(c).filter(ok).sort((x,y)=>c[y]-c[x]||(y===last)-(x===last))[0];
      if(w){const h=Math.min(left,c[w]);c[w]-=h;left-=h;put(t,d,w,h,false);last=w}
      d=addD(d,1);n++}
    if(left>.01)r.st='horizon';mark(t);stepMark(t);
  }
  /* un jour fixé qui tombe pendant le séchage : on ne le déplace pas, on prévient (alertsOf) */
  for(const t of fixed){const x=sechPour(t);if(x&&t.date>x.end&&t.date<=x.d)res.get(t.id).pasSec=x}
  return{res,days,td,ry,cal,P,capTot,capP};
}
/* Date limite de commande d'un achat : le jour où la première tâche qu'il débloque pourrait commencer
   s'il était déjà là, moins son délai de livraison. '' si rien ne l'attend ou si sa livraison est connue. */
function cmdAvant(a){if(a.fait||a.sa==='recu'||(a.sa==='commande'&&a.liv))return'';const pl=plan(null,{dispo:true});let s='';
  for(const t of all)if(!t.fait&&needs(t,a.id)){const r=pl.res.get(t.id);if(r&&r.start&&(!s||r.start<s))s=r.start}
  return s?addD(s,-delai(a)):''}
/* Chantier pas encore commencé (rien de fait, rien de commandé) : un achat n'y est pas « en retard ». */
const neuf=pid=>!all.some(t=>t.projet===pid&&(t.fait||t.sa==='commande'||t.sa==='recu'));
const cmdTxt=a=>{const c=cmdAvant(a),td=today();if(!c)return'';const f=fondsDe(a.id);
  if(f&&f.manque)return'pas encore financé';if(f&&f.d>td&&f.d>=c)return`à commander à partir du ${fmtJ(f.d)}, quand l’argent sera là`;
  return c<td?(neuf(a.projet)||COACH_ON?'à commander dès que possible':'en retard : à commander dès que possible'):c===td?'à commander aujourd’hui':'à commander avant le '+fmtJ(c)};
const cmdUrg=a=>{const c=cmdAvant(a),f=fondsDe(a.id);if(f&&(f.manque||f.d>today()))return false;return c&&c<=addD(today(),3)};
/* Budget d'un chantier : les achats et artisans chiffrés, ou l'enveloppe de la pièce si elle est plus grande,
   plus une marge pour les imprévus (10 % par défaut, réglable dans Réglages › Le chantier). */
const margeOf=p=>p&&p.marge!==undefined&&p.marge!==''?num(p.marge):10;
function budgetOf(pid=cur){const p=projects.find(x=>x.id===pid)||{},env=p.env||{},m=margeOf(p);
  const T=all.filter(t=>t.projet===pid),items=T.filter(t=>isAchat(t)||t.art),noms=[...new Set([...T.map(t=>t.piece),...Object.keys(env).filter(k=>num(env[k]))])];
  const rooms=noms.map(n=>{const it=items.filter(t=>t.piece===n),pr=it.reduce((s,t)=>s+prevu(t),0),pa=it.reduce((s,t)=>s+num(t.pp),0),e=num(env[n]);return{n,it,prevu:pr,paid:pa,est:it.reduce((s,t)=>s+num(t.pe),0),env:e,base:Math.max(e,pr)}});
  const base=rooms.reduce((s,r)=>s+r.base,0),imp=Math.round(base*m/100),paid=items.reduce((s,t)=>s+num(t.pp),0);
  return{items,rooms,base,imp,prob:base+imp,paid,marge:m}}
/* Ce qui va probablement sortir du portefeuille ces prochains jours (prix estimés pas encore payés) */
function aSortir(pid=cur,jours=30){const td=today(),lim=addD(td,jours),pl=plan(),out=[];
  for(const t of all){if(t.projet!==pid||!(isAchat(t)||t.art)||num(t.pp)||!num(t.pe))continue;let d='';
    if(t.art){if(t.fait)continue;const r=pl.res.get(t.id);d=r&&r.start||''}
    else{if(t.sa==='recu'||t.fait)continue;const f=t.sa==='commande'?null:fondsDe(t.id);if(f&&f.manque)continue;d=t.sa==='commande'?(t.liv||td):[cmdAvant(t)||td,f?f.d:''].sort().pop()}
    if(d&&d<=lim)out.push({t,d:d<td?td:d,amt:num(t.pe)})}
  return out.sort((a,b)=>a.d.localeCompare(b.d))}
/* À la réception d'un achat (ou à la fin du travail d'un artisan) : proposer de noter le prix payé. */
const payX=t=>num(t.pp)?null:num(t.pe)?{label:`Payé ${eur(num(t.pe))} ?`,fn:()=>change(t,{pp:num(t.pe)},`« ${t.titre} » : ${eur(num(t.pe))} payés`)}:{label:'Noter le prix payé',fn:()=>openPrix(t.piece)};
/* Date de fin d'un ensemble de tâches : '' si rien à faire, '>' si au-delà de 2 ans. */
function finOf(pl,list){let e='',far=false,bl=0,att=0;
  for(const t of list){const r=pl.res.get(t.id);if(!r)continue;if(r.st==='horizon')far=true;else if(r.st==='attente')att++;else if(r.st==='bloque'||r.st==='sansduree'||r.st==='nodispo')bl++;else if(r.end>e)e=r.end}
  return{e,far,bl,att}}

function render(){if(started)introFor(view());queueMicrotask(()=>{phHydrate();prepRappels()});
  pickCur();planMemo.clear();
  const v=view(),inP=v!=='accueil'&&v!=='maison';
  if(started)LS.set('hs_dans',inP?'1':'0');
  for(const[id,k]of[['tabS','soonai'],['tabB','bord'],['tabT','taches'],['tabA','achats'],['tabR','reglages']]){if(v===k)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current')}
  $('list').hidden=v!=='taches';$('vAchats').hidden=v!=='achats';$('vProj').hidden=v!=='accueil';$('vMaison').hidden=v!=='maison';$('vBord').hidden=v!=='bord';$('vSoon').hidden=v!=='soonai';$('vReg').hidden=v!=='reglages';
  for(const el of document.querySelectorAll('[data-only2]'))el.hidden=!el.dataset.only2.split(' ').includes(v);
  $('aiBtn').hidden=$('aiBtn').hidden||!canWrite||!$('aiDlg').hidden;if(!['bord','taches','achats','reglages'].includes(v)&&!$('aiDlg').hidden)closeAI();
  $('kpis').hidden=v!=='accueil'; /* sur l'accueil, renderHome le cache s'il n'y a encore aucune tâche */

  $('plafond').disabled=!canWrite;$('tabR').hidden=!canWrite;if(!canWrite)for(const id of['addBtn','addProj','addAch'])$(id).hidden=true;
  const ps=actives(),cp=curProj();if(cp&&cp.archive)ps.push(cp);
  document.body.classList.toggle('nochant',started&&!projects.length);
  $('projSel').innerHTML=ps.map(p=>`<option value="${esc(p.id)}" ${p.id===cur?'selected':''}>${esc(p.nom)}${p.archive?' (terminé)':''}</option>`).join('');
  $('projSel').hidden=!inP||!ps.length;$('crumb').hidden=!inP&&v!=='maison';$('crMa').hidden=v!=='maison';$('tabs').hidden=!inP;
  if(inP||v==='maison'){$('crHome').removeAttribute('aria-current');$('crHome').title='Revenir à la liste de mes chantiers'}else{$('crHome').setAttribute('aria-current','page');$('crHome').removeAttribute('title')}
  document.title=v==='maison'?'Ma maison · HomeSoon':inP&&cp?cp.nom+' · HomeSoon':'HomeSoon';
  if(v==='maison'){renderMaison();return}
  $('s3').hidden=false;$('s1').hidden=false;
  const pl=v==='bord'||v==='soonai'?plan(cur):v==='accueil'?planAll():null;
  if(v==='accueil'){renderHome(pl);return}
  const rs=rooms(),all=tasks;
  const cats=[...new Set(all.map(t=>t.cat).filter(Boolean))].sort();
  /* catégories proposées : la liste standard, puis celles des tâches qui n'en sont pas une variante (casse, accents, pluriel) */
  {const key=c=>norm(c).replace(/s$/,''),seen=new Set(),l=[];for(const c of[...etapes().flatMap(e=>e.cats),...cats]){const k=key(c);if(!seen.has(k)){seen.add(k);l.push(c)}}
   $('dlCats').innerHTML=l.map(c=>`<option value="${esc(c)}">`).join('')}
  $('dlMag').innerHTML=[...new Set(all.map(t=>t.mag).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
  if(v==='bord'){renderBord(pl);return}
  if(v==='soonai'){renderSoon(pl);return}
  if(v==='achats'){renderAchats(rs);return}
  if(v==='reglages'){renderReg();return}
  $('list').innerHTML=piecesHTML();
  if(lEdit){const i=$('list').querySelector('.ldin');if(i){i.focus();i.select()}}
  if(qaFocus){const i=[...$('list').querySelectorAll('.qadd')].find(x=>x.dataset.qadd===qaFocus);qaFocus='';if(i)i.focus()}
}
