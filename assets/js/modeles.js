/* HomeSoon — Nouvelle pièce (modèles de travaux), prix indicatifs, aide pour débutant.
   Fichier 3 sur 11 : ils se chargent dans l’ordre de index.html (voir CONVENTIONS.md, « Fichiers »). */
/* ---------- Nouvelle pièce : quelle pièce, puis quels travaux ----------
   Une pièce (RT) coche par défaut des briques de travaux (BR). Chaque brique cochée produit ses tâches et ses fournitures,
   avec des durées pour un débutant et des prix indicatifs (milieu de gamme, à corriger avec les vrais prix). Une brique confiée
   à un artisan : ses tâches passent « artisan », et sa main-d'œuvre estimée va sur la première. Une ligne :
   {k:clé d'aide, t:titre, c:catégorie, h:[min,max] heures, a:[clés des fournitures attendues], pe:prix estimé, art}. */
const rH=x=>x<4?Math.max(.5,Math.round(x*2)/2):Math.round(x);
const H=(a,b)=>[rH(a),rH(Math.max(a,b))];
const eu=x=>Math.round(x/10)*10;
/* Mesures d'une pièce (projets.mes[nom]) : s surface au sol (m²), h hauteur sous plafond (m), po portes, fe fenêtres.
   Ce qui n'est pas noté prend la valeur habituelle : 2,5 m, une porte, une fenêtre sauf WC, hall, garage et extérieur. */
const MES0={h:2.5,po:1,fe:1},FE0={wc:0,hall:0,garage:0,ext:0};
const mesDe=(m,rt)=>{m=m||{};const v=(k,d)=>m[k]===undefined||m[k]===''||m[k]===null?d:num(m[k]);return{s:v('s',0),h:v('h',MES0.h)||MES0.h,po:v('po',MES0.po),fe:v('fe',rt in FE0?FE0[rt]:MES0.fe)}};
/* pièce à peu près carrée ; murs = périmètre × hauteur, moins les portes (≈ 2 m²) et les fenêtres (≈ 1,5 m²) */
const geo=(s,m)=>{const M=mesDe(m),c=m&&m.plan?planCalc(m.plan,M.h):null;if(c)return{per:c.per,murs:c.murs};
  const per=4*Math.sqrt(Math.max(1,s));return{per,murs:Math.max(0,per*M.h-M.po*2-M.fe*1.5)}};
/* ---------- Plan d'une pièce : projets.mes[nom].plan ----------
   {f:'r' rectangle | 'l' en L, d:[longueur, largeur, (en L) longueur et profondeur du coin en moins], o:[ouvertures]},
   une ouverture : {t:'p' porte | 'f' fenêtre, m:n° du mur (0 = en haut, puis dans le sens des aiguilles d'une montre),
   d:distance depuis le coin où commence le mur, l:largeur, ht:hauteur}, tout en mètres. Les coins se calculent (planCoins).
   Enregistrer un plan remet aussi s, h, po, fe à jour : le reste de HomeSoon les lit comme avant, et geo() prend
   le vrai tour de la pièce et les vraies ouvertures au lieu d'une pièce « à peu près carrée ». */
const OUV0={p:{l:.83,ht:2.04},f:{l:1.2,ht:1.25}},PL_MAX=16;
/* Forme « Dessiner » (f:'c') : c = les coins posés au doigt, dans l'ordre, en mètres (z:false tant que la pièce n'est pas fermée,
   jamais enregistré). Les coins sont ramenés contre (0,0) sauf pour l'éditeur (brut), qui garde la place sur le quadrillage. */
const segCroise=(a,b,c,d)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
function planLibre(P){const c=((P&&P.c)||[]).map(p=>[num(p[0]),num(p[1])]),n=c.length;if(n<3)return{e:'peu'};if(P.z===false)return{e:'ouvert'};if(n>PL_MAX)return{e:'trop'};
  let s=0;c.forEach((p,i)=>{const q=c[(i+1)%n];s+=p[0]*q[1]-q[0]*p[1]});if(s/2<.05)return{e:s<0?'sens':'plat'};
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(segCroise(c[i],c[(i+1)%n],c[j],c[(j+1)%n]))return{e:'croise'}}
  if(c.some((p,i)=>murLong(c,i)<.05))return{e:'plat'};return{c}}
function planCoins(P,brut){if(P&&P.f==='c'){const r=planLibre(P);if(!r.c)return null;if(brut)return r.c;const x0=Math.min(...r.c.map(p=>p[0])),y0=Math.min(...r.c.map(p=>p[1]));return r.c.map(p=>[p[0]-x0,p[1]-y0])}
  const[A,B,a,b]=((P&&P.d)||[]).map(num);if(!(A>0&&B>0&&A<=100&&B<=100))return null;
  if(P.f==='l')return a>0&&b>0&&a<A&&b<B?[[0,0],[A,0],[A,B-b],[A-a,B-b],[A-a,B],[0,B]]:null;
  return[[0,0],[A,0],[A,B],[0,B]]}
const murLong=(C,i)=>{const p=C[i],q=C[(i+1)%C.length];return Math.hypot(q[0]-p[0],q[1]-p[1])};
function planCalc(P,h,brut){const C=planCoins(P,brut);if(!C)return null;h=num(h)||MES0.h;let s=0,per=0;
  C.forEach((p,i)=>{const q=C[(i+1)%C.length];s+=p[0]*q[1]-q[0]*p[1];per+=murLong(C,i)});s=Math.abs(s)/2;
  const O=(P.o||[]).filter(o=>o.m<C.length),PO=O.filter(o=>o.t==='p'),ouv=O.reduce((x,o)=>x+num(o.l)*Math.min(h,num(o.ht)),0),murs=Math.max(0,per*h-ouv);
  return{C,s,per,murs,plinthes:Math.max(0,per-PO.reduce((x,o)=>x+num(o.l),0)),peint:Math.ceil(murs*2/10),po:PO.length,fe:O.length-PO.length}}
/* Le dessin : cotes dehors, n° des murs dedans (o.edit), portes qui s'ouvrent vers l'intérieur, fenêtres en bleu */
function planSVG(P,o={}){const c=planCalc(P,o.h,!!o.k);if(!c)return'';const C=c.C,X=Math.max(...C.map(p=>p[0])),Y=Math.max(...C.map(p=>p[1]));
  const W=o.w||320,Hh=o.hh||220,m=o.mini?4:40,k=o.k||Math.min((W-2*m)/X,(Hh-2*m)/Y),ox=o.k?o.ox:(W-k*X)/2,oy=o.k?o.oy:(Hh-k*Y)/2,T=p=>[ox+k*p[0],oy+k*p[1]],f=x=>x.toFixed(1),sw=o.mini?2:5;
  let s=`<svg class="plsvg${o.mini?' mini':''}" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" role="img" aria-label="Plan : ${fmtM2(c.s)}"><polygon points="${C.map(p=>T(p).map(f).join(',')).join(' ')}" class="plsol" stroke-width="${sw}"/>`,top='';
  const pris=[];
  C.forEach((p,i)=>{const q=C[(i+1)%C.length],L=murLong(C,i),u=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=[u[1],-u[0]],A=T(p),B=T(q),M=[(A[0]+B[0])/2,(A[1]+B[1])/2];
    if(o.sel===i)s+=`<line x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}" class="plsel"/><circle cx="${f(A[0])}" cy="${f(A[1])}" r="5" class="plcoin"/>`;
    for(const x of(P.o||[]).filter(x=>x.m===i)){const d=Math.max(0,Math.min(num(x.d),L-num(x.l))),a=T([p[0]+u[0]*d,p[1]+u[1]*d]),b=T([p[0]+u[0]*(d+num(x.l)),p[1]+u[1]*(d+num(x.l))]),r=k*num(x.l);
      s+=`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" class="plgap" stroke-width="${sw+2}"/>`;
      if(x.t==='f')s+=`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" class="plfen" stroke-width="${o.mini?1.5:3}"/>`;
      else if(!o.mini){const pts=[];for(let j=0;j<=12;j++){const t=j/12*Math.PI/2;pts.push(f(a[0]+r*(Math.cos(t)*u[0]-Math.sin(t)*n[0]))+','+f(a[1]+r*(Math.cos(t)*u[1]-Math.sin(t)*n[1])))}
        s+=`<polyline points="${pts.join(' ')}" class="plarc"/><line x1="${f(a[0])}" y1="${f(a[1])}" x2="${pts[12].split(',')[0]}" y2="${pts[12].split(',')[1]}" class="plporte"/>`}}
    if(o.edit)s+=`<line x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}" class="plhit" data-w="${i}"><title>Mur ${i+1}</title></line>`;
    if(!o.mini){const t=fmtNb(L)+' m',w=t.length*7+10,e=Math.abs(n[0])*(w/2+6)+Math.abs(n[1])*15,
      /* la cote se met au milieu du mur, ou un peu à côté si elle chevauche une autre (coins rentrants) */
      pos=v=>{const tx=A[0]+(B[0]-A[0])*v+n[0]*e,ty=A[1]+(B[1]-A[1])*v+n[1]*e;return[tx,ty,pris.reduce((x,r)=>x+Math.max(0,Math.min(r[0]+r[2]/2,tx+w/2)-Math.max(r[0]-r[2]/2,tx-w/2))*Math.max(0,Math.min(r[1]+10,ty+10)-Math.max(r[1]-10,ty-10)),0)+Math.abs(v-.5)*40]},
      [tx,ty]=[.5,.35,.65,.2,.8].map(pos).sort((a,b)=>a[2]-b[2])[0];pris.push([tx,ty,w]);
      top+=`<g class="plcote${o.sel===i?' on':''}"${o.edit?` data-w="${i}"`:''}><rect x="${f(tx-w/2)}" y="${f(ty-10)}" width="${w}" height="20" rx="6"/><text x="${f(tx)}" y="${f(ty+4.5)}">${t}</text></g>`;
      if(o.edit)top+=`<g class="plnum"><circle cx="${f(M[0]-n[0]*16)}" cy="${f(M[1]-n[1]*16)}" r="9"/><text x="${f(M[0]-n[0]*16)}" y="${f(M[1]-n[1]*16+4)}">${i+1}</text></g>`}});
  if(!o.mini){const cx=C.reduce((x,p)=>x+p[0],0)/C.length,cy=C.reduce((x,p)=>x+p[1],0)/C.length,Q=T(P.f==='l'?[num(P.d[0]-P.d[2])/2,num(P.d[1])/2]:P.f==='c'?centre(C):[cx,cy]);top+=`<text x="${f(Q[0])}" y="${f(Q[1]+6)}" class="plm2">${fmtM2(c.s)}</text>`}
  return s+top+(o.extra||'')+'</svg>'}
const planRes=(c,h)=>`<div class="plr"><span>Sol et plafond</span><b>${fmtM2(c.s)}</b></div><div class="plr"><span>Murs<small>portes et fenêtres déduites, ${fmtNb(h)} m de haut</small></span><b>${fmtM2(c.murs)}</b></div>
    <div class="plr"><span>Plinthes<small>le tour de la pièce sans le passage des portes</small></span><b>${fmtNb(Math.round(c.plinthes*10)/10)} m</b></div>
    <div class="plr"><span>Peinture des murs<small>2 couches, 10 m² par litre</small></span><b>≈ ${c.peint} L</b></div>`;
const centre=C=>{let a=0,x=0,y=0;C.forEach((p,i)=>{const q=C[(i+1)%C.length],f=p[0]*q[1]-q[0]*p[1];a+=f;x+=(p[0]+q[0])*f;y+=(p[1]+q[1])*f});return a?[x/3/a,y/3/a]:C[0]};
const planDe=nom=>{const m=mesPiece(nom);return m&&m.plan&&planCoins(m.plan)?m:null};
/* ---------- Fenêtre « Plan de la pièce » ---------- */
let plNom='',plP=null,plSel=0;
const plLab={r:['Longueur','Largeur'],l:['Longueur','Largeur','Coin en moins : longueur','Coin en moins : profondeur']};
function openPlan(nom,lecture){mesNom=plNom=nom;const m=mesPiece(nom)||{},P=m.plan||{};
  plP={f:['l','c'].includes(P.f)?P.f:'r',d:[...(P.d||[])],c:(P.c||[]).map(p=>[...p]),o:(P.o||[]).map(x=>({...x}))};if(plP.f==='c')plLibreVue(1);plSel=0;$('plT').textContent='Plan : '+nom;$('plH').value=fmtNb(mesDe(m).h).replace(',','.');
  if(!m.plan){for(let i=0;i<(m.po===undefined?1:num(m.po));i++)plAjout('p',2,true);for(let i=0;i<num(m.fe);i++)plAjout('f',0,true)}
  $('plDel').hidden=!m.plan||lecture;$('plSave').hidden=!!lecture;$('plCancel').textContent=lecture?'Fermer':'Annuler';$('plEdit').disabled=$('plEdit2').disabled=!!lecture;$('planDlg').classList.toggle('lecture',!!lecture);plForme();$('planDlg').showModal()}
const voirPlan=nom=>openPlan(nom,true);
function plForme(){$('plFormes').querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===plP.f));
  $('plCotes').classList.toggle('libre',plP.f==='c');
  $('plCotes').innerHTML=plP.f==='c'?`<p class="hint">Touche le quadrillage pour poser les coins, un par un, puis touche le premier coin pour fermer la pièce. Fais glisser un coin pour le déplacer (au cm près, les cotes suivent).</p>
    <div class="pltools"><button type="button" data-lib="undo">↶ Retirer le dernier coin</button><button type="button" data-lib="raz">Tout effacer</button><span class="plzoom"><button type="button" data-lib="moins" aria-label="Voir plus grand">−</button><button type="button" data-lib="plus" aria-label="Voir de plus près">+</button></span></div>`:plLab[plP.f].map((t,i)=>`<label>${t}<span class="qn"><input data-d="${i}" type="number" min="0.1" max="100" step="0.01" inputmode="decimal" value="${plP.d[i]===undefined||plP.d[i]===null?'':plP.d[i]}"> m</span></label>`).join('');plOuv();plDraw()}
function plOuv(){const C=planCoins(plP),nm=i=>'Mur '+(i+1)+(C?' ('+fmtNb(murLong(C,i))+' m)':''),N=C?C.length:plP.f==='l'?6:plP.f==='c'?Math.max(3,plP.c.length):4,cpt={p:0,f:0};
  $('plOuv').innerHTML=plP.o.map((x,j)=>`<div class="plo" data-o="${j}"><b>${x.t==='p'?'Porte':'Fenêtre'} ${++cpt[x.t]}</b>
    <label class="plmur">Sur le<select data-k="m">${Array.from({length:N},(_,i)=>`<option value="${i}"${x.m===i?' selected':''}>${nm(i)}</option>`).join('')}</select></label>
    <label>Largeur<span class="qn"><input data-k="l" type="number" min="0.3" max="10" step="0.01" inputmode="decimal" value="${x.l}"> m</span></label>
    <label>Hauteur<span class="qn"><input data-k="ht" type="number" min="0.3" max="5" step="0.01" inputmode="decimal" value="${x.ht}"> m</span></label>
    <label>Depuis le coin<span class="qn"><input data-k="d" type="number" min="0" max="100" step="0.01" inputmode="decimal" value="${x.d===null?'':x.d}"> m</span></label>
    <button type="button" class="plx" data-ox="${j}" aria-label="Retirer">×</button></div>`).join('')}
/* Une ouverture ajoutée sans position se met au milieu de la place libre du mur (dès que le mur a une longueur) */
function plAjout(t,m,sans){plP.o.push({t,m,d:null,...OUV0[t]});if(!sans){plPlacer();plOuv();plDraw()}}
function plPlacer(){const C=planCoins(plP);if(!C)return;for(const x of plP.o){if(x.m>=C.length)x.m=0;if(x.d!==null&&x.d!==undefined&&x.d!=='')continue;
  const L=murLong(C,x.m),autres=plP.o.filter(y=>y!==x&&y.m===x.m&&y.d!==null&&y.d!==''),pris=autres.map(y=>[num(y.d),num(y.d)+num(y.l)]).sort((a,b)=>a[0]-b[0]);
  let best=null,deb=0;for(const[a,b]of[...pris,[L,L]]){if(a-deb>=num(x.l)&&(!best||a-deb>best[1]-best[0]))best=[deb,a];deb=Math.max(deb,b)}
  x.d=Math.round(((best?(best[0]+best[1])/2:L/2)-num(x.l)/2)*100)/100;if(x.d<0)x.d=0}}
const LIB_E={peu:'Touche le quadrillage pour poser les coins de la pièce (au moins 3).',ouvert:'Touche le premier coin (le rond terre cuite) pour fermer la pièce.',trop:'Pas plus de '+PL_MAX+' coins par pièce.',croise:'Deux murs se croisent : déplace un coin.',plat:'Deux coins sont au même endroit : déplace ou retire un coin.',sens:'Deux murs se croisent : déplace un coin.'};
function plErr(c){if(!c&&plP.f==='c')return LIB_E[planLibre(plP).e]||'';if(!c)return plP.f==='l'?'Note les quatre cotes : le coin en moins doit être plus petit que la pièce.':'Note la longueur et la largeur de la pièce.';
  const h=num($('plH').value)||MES0.h;for(const x of plP.o){const L=murLong(c.C,x.m),nm=(x.t==='p'?'La porte':'La fenêtre')+' du mur '+(x.m+1);
    if(!(num(x.l)>0&&num(x.ht)>0))return nm+' : note sa largeur et sa hauteur.';if(num(x.d)+num(x.l)>L+.005)return nm+' dépasse du mur ('+fmtNb(L)+' m).';if(num(x.ht)>h+.005)return nm+' est plus haute que le plafond.'}
  if(plP.o.length>40)return'Pas plus de 40 portes et fenêtres par pièce.';return''}
function plDraw(){plPlacer();const h=num($('plH').value)||MES0.h,c=planCalc(plP,h),e=plErr(c);
  plP.o.forEach((x,j)=>{const i=document.querySelector(`.plo[data-o="${j}"] [data-k="d"]`);if(i&&i.value===''&&x.d!==null)i.value=x.d});
  $('plDessin').innerHTML=plP.f==='c'?plLibreSVG(h,c):c?planSVG(plP,{h,edit:1,sel:plSel,w:340,hh:plP.f==='l'?250:230}):`<p class="plvide">${ic('regle')} Le plan se dessine dès que les cotes sont notées.</p>`;
  $('plErr').textContent=e;$('plErr').hidden=!e;$('plErr').classList.toggle('err',!(plP.f==='c'&&['peu','ouvert'].includes(planLibre(plP).e)));
  $('plRes').innerHTML=c?planRes(c,h):''}
$('plFormes').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b||b.dataset.f===plP.f)return;const f=b.dataset.f;
  /* vers « Dessiner » : la forme déjà tapée devient des coins qu'on peut déplacer, portes et fenêtres restent où elles sont */
  if(f==='c'){const C=plP.f!=='c'&&planCoins(plP);plP.c=C?C.map(p=>[p[0]+.5,p[1]+.5]):[];plP.z=C?true:false;plP.f='c';if(!C)plP.o.forEach(x=>{x.d=null});plLibreVue(1);plForme();return}
  const mp=plP.f==='r'?[0,1,4,5]:plP.f==='l'?[0,1,1,2,2,3]:[];plP.f=f;plP.d=plP.d.slice(0,2);plP.o.forEach(x=>{x.m=mp[x.m]||0;x.d=null});plSel=mp[plSel]||0;plForme()});
/* ---------- Forme « Dessiner » : le quadrillage, les coins posés et déplacés au doigt ----------
   Un carreau = 50 cm ; on s'accroche aux 10 cm, et à l'alignement du coin d'avant et du premier (murs bien droits). */
const LIB_Z=[4,6,8,10,14,20,30];let plZ=8,plDrag=null;
const plK=()=>(340-20)/plZ;
function plLibreVue(ajuste){if(!ajuste)return;const C=(plP.c||[]),m=Math.max(0,...C.map(p=>p[0]),...C.map(p=>p[1]/.75))+1;plZ=LIB_Z.find(z=>z>=Math.max(m,8))||30}
function plLibreSVG(h,c){const k=plK(),W=340,Hh=Math.round(20+k*plZ*.75),f=x=>x.toFixed(1),T=p=>[10+k*p[0],10+k*p[1]],C=plP.c,ferme=plP.z!==false&&C.length>=3;
  let g='';for(let x=0;x<=plZ+1e-9;x+=.5)g+=`<line x1="${f(10+k*x)}" y1="10" x2="${f(10+k*x)}" y2="${f(Hh-10)}" class="${Math.abs(x-Math.round(x))<1e-6?'plq1':'plq'}"/>`;
  for(let y=0;y<=plZ*.75+1e-9;y+=.5)g+=`<line x1="10" y1="${f(10+k*y)}" x2="${f(W-10)}" y2="${f(10+k*y)}" class="${Math.abs(y-Math.round(y))<1e-6?'plq1':'plq'}"/>`;
  g+=`<text x="${W-12}" y="${Hh-14}" class="plech">1 carreau = 50 cm</text>`;
  const poig=C.map((p,i)=>{const q=T(p);return`<circle cx="${f(q[0])}" cy="${f(q[1])}" r="${i===0&&!ferme&&C.length>=3?11:8}" class="plpt${i===0?' p0':''}" data-c="${i}"/>`}).join('');
  let s;if(c&&ferme)s=planSVG(plP,{h,edit:1,sel:plSel,w:W,hh:Hh,k,ox:10,oy:10,extra:poig});
  else{s=`<svg class="plsvg" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}">`;
    if(C.length>1)s+=`<${ferme?'polygon':'polyline'} points="${C.map(p=>T(p).map(f).join(',')).join(' ')}" class="plfil"/>`;
    C.forEach((p,i)=>{if(i===C.length-1&&!ferme)return;const q=C[(i+1)%C.length],A=T(p),B=T(q);s+=`<text x="${f((A[0]+B[0])/2)}" y="${f((A[1]+B[1])/2-6)}" class="plcotel">${fmtNb(Math.hypot(q[0]-p[0],q[1]-p[1]))} m</text>`});
    s+=poig+'</svg>'}
  return`<div class="plgrid">${s.replace('<svg ','<svg data-lib="grille" ').replace(/(<svg[^>]*>)/,'$1'+g)}</div>`}
function plPoint(e){const sv=$('plDessin').querySelector('svg');if(!sv)return null;const r=sv.getBoundingClientRect(),sc=340/r.width,k=plK();
  let x=((e.clientX-r.left)*sc-10)/k,y=((e.clientY-r.top)*sc-10)/k;x=Math.min(plZ,Math.max(0,Math.round(x*10)/10));y=Math.min(plZ*.75,Math.max(0,Math.round(y*10)/10));
  const C=plP.c,refs=[C[plDrag===null?C.length-1:(plDrag+C.length-1)%C.length],C[plDrag===null?0:(plDrag+1)%C.length]].filter(Boolean);
  for(const q of refs){if(Math.abs(x-q[0])<.25)x=q[0];if(Math.abs(y-q[1])<.25)y=q[1]}return[Math.round(x*100)/100,Math.round(y*100)/100]}
let plDown=null;
$('plDessin').addEventListener('pointerdown',e=>{if(plP.f!=='c'||$('plEdit').disabled)return;const pt=e.target.closest('[data-c]');
  if(pt){plDrag=+pt.dataset.c;plDown={x:e.clientX,y:e.clientY,bouge:false};$('plDessin').setPointerCapture(e.pointerId);e.preventDefault()}});
$('plDessin').addEventListener('pointermove',e=>{if(plDrag===null)return;if(Math.hypot(e.clientX-plDown.x,e.clientY-plDown.y)>4)plDown.bouge=true;if(!plDown.bouge)return;
  const p=plPoint(e);if(p){plP.c[plDrag]=p;plDraw()}});
$('plDessin').addEventListener('pointerup',e=>{if(plDrag===null)return;const i=plDrag,b=plDown.bouge;plDrag=null;
  if(!b&&i===0&&plP.z===false&&plP.c.length>=3){plP.z=true;if(planLibre(plP).e==='sens'){plP.c.reverse();plP.c.unshift(plP.c.pop())}plP.o.forEach(x=>{x.d=null});plPlacer();plOuv();plDraw();return}
  plDraw();plNoms();plDown={clic:Date.now()}});
$('plDessin').addEventListener('click',e=>{if(plP.f!=='c'||$('plEdit').disabled||e.target.closest('[data-c]')||(plDown&&plDown.clic&&Date.now()-plDown.clic<300))return;
  if(plP.z!==false&&plP.c.length>=3)return;/* pièce fermée : un clic sur un mur le choisit (plus bas) */
  if(!e.target.closest('[data-lib="grille"]'))return;if(plP.c.length>=PL_MAX)return;const p=plPoint(e);if(!p)return;
  if(plP.c.length&&Math.hypot(p[0]-plP.c[plP.c.length-1][0],p[1]-plP.c[plP.c.length-1][1])<.05)return;plP.z=false;plP.c.push(p);plDraw();plOuv()});
$('plCotes').addEventListener('click',e=>{const b=e.target.closest('[data-lib]');if(!b)return;const a=b.dataset.lib;
  if(a==='undo'){if(plP.z!==false&&plP.c.length>=3)plP.z=false;else plP.c.pop();if(plP.c.length<3)plP.z=false}
  else if(a==='raz'){plP.c=[];plP.z=false}
  else{const i=LIB_Z.indexOf(plZ),j=Math.max(0,Math.min(LIB_Z.length-1,i+(a==='moins'?1:-1)));plZ=LIB_Z[j]}
  plOuv();plDraw()});
/* d'une forme à l'autre, chaque ouverture garde son côté (en haut, à droite, en bas, à gauche) et se replace */
$('planFrm').addEventListener('input',e=>{const t=e.target;if(t.dataset.d!==undefined)plP.d[+t.dataset.d]=t.value===''?null:num(t.value);
  else if(t.dataset.k){const x=plP.o[+t.closest('.plo').dataset.o];if(t.dataset.k==='m'){x.m=+t.value;x.d=null;plSel=x.m;plDraw();plOuv();return}x[t.dataset.k]=t.value===''?(t.dataset.k==='d'?null:''):num(t.value);
    if(t.dataset.k!=='d'){plDraw();return}}
  plDraw();if(t.dataset.d!==undefined)plNoms()});
/* le nom des murs (avec leur longueur) suit les cotes, sans reconstruire les champs en cours de saisie */
function plNoms(){const C=planCoins(plP);document.querySelectorAll('#plOuv select[data-k="m"] option').forEach(o=>{o.textContent='Mur '+(+o.value+1)+(C&&C[+o.value]?' ('+fmtNb(murLong(C,+o.value))+' m)':'')})}
$('plDessin').addEventListener('click',e=>{const w=e.target.closest('[data-w]');if(!w)return;plSel=+w.dataset.w;plDraw()});
$('planDlg').addEventListener('click',e=>{const a=e.target.closest('[data-padd]'),x=e.target.closest('[data-ox]');
  if(a)plAjout(a.dataset.padd,plSel);else if(x){plP.o.splice(+x.dataset.ox,1);plOuv();plDraw()}});
$('plCancel').addEventListener('click',()=>$('planDlg').close());
$('plDel').addEventListener('click',async()=>{const m={...(mesPiece(plNom)||{})};delete m.plan;$('planDlg').close();
  if(await saveMes(plNom,num(m.s)?m:null))toast('Plan effacé : les mesures notées restent')});
$('planFrm').addEventListener('submit',async e=>{e.preventDefault();const h=num($('plH').value)||MES0.h,c=planCalc(plP,h);if(plErr(c))return plDraw();
  const r=x=>Math.round(num(x)*100)/100,P=plP.f==='c'?{f:'c',c:planCoins(plP).map(p=>p.map(r))}:{f:plP.f,d:plP.d.slice(0,plP.f==='l'?4:2).map(r)};Object.assign(P,{o:plP.o.slice(0,40).map(x=>({t:x.t==='p'?'p':'f',m:x.m,d:r(x.d),l:r(x.l),ht:r(x.ht)}))});
  $('planDlg').close();if(await saveMes(plNom,{s:r(c.s),h:r(h),po:c.po,fe:c.fe,plan:P}))toast('Plan enregistré : '+fmtM2(c.s)+'. Les nouvelles tâches de cette pièce s’en servent')});
const fmtM2=x=>String(+num(x).toFixed(1)).replace('.',',')+' m²',fmtNb=x=>String(+num(x).toFixed(2)).replace('.',',');
async function saveMes(nom,m){const p=curProj();if(!p||!canWrite)return false;const prev=p.mes,M={...(p.mes||{})};
  for(const k of Object.keys(M))if(norm(k)===norm(nom))delete M[k];if(m)M[nom]=m;p.mes=M;render();
  if(await save('projets',p.id,clean(p)))return true;p.mes=prev;render();return false}
/* En haut d'une pièce : ses mesures, ou de quoi les noter */
function mesHTML(nom){const m=mesPiece(nom),M=m&&num(m.s)?mesDe(m):null,pl=(n,w)=>n+' '+w+(n>1?'s':''),P=planDe(nom),
  txt=M?`${fmtM2(M.s)} · ${fmtNb(M.h)} m sous plafond · ${pl(M.po,'porte')} · ${pl(M.fe,'fenêtre')}`:'';
  if(P)return`<div class="pmes">${planBtn(planSVG(P.plan,{h:M.h,mini:1,w:64,hh:48}),'Plan de la pièce',txt,canWrite?'Voir ou changer':'Voir')}</div>`;
  if(M)return`<div class="pmes"><p class="pmesl">${ic('regle')}<span>${txt}</span>${canWrite?'<button type="button" class="ib" data-mes>'+ic('edit')+'Changer</button>':''}</p>${canWrite?planBtn(PLAN_ICO,'Dessiner le plan','Murs, portes et fenêtres : calculs mur par mur','Dessiner'):''}</div>`;
  return canWrite?`<div class="pmes">${planBtn(PLAN_ICO,'Dessiner le plan','Durées et achats calculés pour cette pièce','Dessiner')}<button type="button" class="ib" data-mes>${ic('regle')}Noter juste ses mesures</button></div>`:''}
/* Le bouton « plan » d'une pièce : un petit plan (ou son dessin), un titre, une ligne, une flèche */
const PLAN_ICO=`<svg class="plico" viewBox="0 0 64 48" aria-hidden="true"><path class="plicq" d="M0 12h64M0 24h64M0 36h64M12 0v48M24 0v48M36 0v48M48 0v48"/><path class="plicm" d="M10 8h44v22H34v10H10z"/><path class="plicf" d="M20 8h12"/><path class="plicp" d="M10 30v10"/><path class="plica" d="M10 30a10 10 0 0 1 10 10"/><path class="plicc" d="M10 44h24"/><path class="plicc" d="M10 42v4M34 42v4"/></svg>`;
const planBtn=(img,t,sub,go)=>`<button type="button" class="plbtn" data-plan><span class="plimg">${img}</span><span class="pltx"><b>${t}</b><small>${sub}</small></span><span class="plgo">${go}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg></span></button>`;
let mesNom='';
function openMes(nom){if(!canWrite)return;mesNom=nom;const m=mesPiece(nom)||{},rt=(RTG.find(([re])=>re.test(norm(nom)))||[0,'autre'])[1],R=RT.find(x=>x.k===rt),M=mesDe(m,rt);
  $('mesT').textContent='Mesures : '+nom;$('mS').value=num(m.s)||'';$('mS').placeholder=R.s;$('mH').value=fmtNb(M.h).replace(',','.');$('mPo').value=M.po;$('mFe').value=M.fe;mesCalc();$('mesDlg').showModal();$('mS').focus()}
const mesLu=()=>({s:num($('mS').value),h:num($('mH').value)||MES0.h,po:Math.max(0,Math.round(num($('mPo').value))),fe:Math.max(0,Math.round(num($('mFe').value)))});
function mesCalc(){const m=mesLu();$('mCalc').textContent=m.s?`Ça fait environ ${fmtM2(geo(m.s,m).murs)} de murs (portes et fenêtres déduites) et ${fmtM2(m.s)} de plafond.`:'Note au moins la surface au sol : le reste a déjà une valeur habituelle.'}
$('mesFrm').addEventListener('input',mesCalc);
$('mCancel').addEventListener('click',()=>$('mesDlg').close());
$('mesFrm').addEventListener('submit',async e=>{e.preventDefault();const m=mesLu();$('mesDlg').close();
  if(await saveMes(mesNom,m.s?m:null))toast(m.s?'Mesures enregistrées : les nouvelles tâches de cette pièce s’en servent':'Mesures effacées')});
document.addEventListener('click',e=>{if(!pieceOpen)return;if(e.target.closest('[data-mes]'))openMes(pieceOpen);else if(e.target.closest('[data-plan]'))canWrite?openPlan(pieceOpen):voirPlan(pieceOpen)});
const mesPiece=(nom,pid=cur)=>{const p=projects.find(x=>x.id===pid)||{},M=p.mes||{};return M[nom]||M[Object.keys(M).find(k=>norm(k)===norm(nom))]||null};
const qte=s=>Math.max(1,Math.ceil(s));
const BR=[
  {k:'demol',n:'Tout casser / vider',d:'Enlever l’ancien revêtement, les meubles, les sanitaires…'},
  {k:'plomb',n:'Plomberie',d:'Arrivées d’eau et évacuations'},
  {k:'elec',n:'Électricité',d:'Prises, interrupteurs, éclairage'},
  {k:'cuis',n:'Installer une cuisine',d:'Meubles, plan de travail, électroménager',q:[['ml','Longueur des meubles bas','n',3,'m'],['em','Électroménager neuf','c','oui',[['oui','Oui'],['non','Non, je garde le mien']]]]},
  {k:'sanit',n:'Installer les sanitaires',d:'Douche, baignoire, lavabo, WC',q:[['eq','Douche ou baignoire','c','douche',[['douche','Une douche'],['bain','Une baignoire'],['aucun','Ni l’une ni l’autre']]],['vasque','Lavabo / meuble vasque','c','oui',[['oui','Oui'],['non','Non']]],['wc','WC','c','aucun',[['aucun','Pas de WC'],['susp','WC suspendu'],['pose','WC posé au sol']]]]},
  {k:'carr',n:'Carrelage',d:'Au sol et/ou aux murs',q:[['zone','Où','c','sol',[['sol','Au sol'],['sol_zone','Au sol et autour de la douche ou baignoire'],['sol_murs','Au sol et sur tous les murs'],['zone','Seulement autour de la douche ou baignoire']]]]},
  {k:'sol',n:'Changer le sol',d:'Stratifié ou vinyle à clipser, plinthes'},
  {k:'prep',n:'Préparer les murs',d:'Reboucher, enduire, poncer',q:[['etat','État des murs','c','bon',[['bon','Bon : quelques trous'],['abime','Abîmé : fissures, vieux papier peint']]]]},
  {k:'peint',n:'Peindre',d:'Murs et plafond',q:[['plaf','Le plafond aussi','c','oui',[['oui','Oui'],['non','Non']]]]},
  {k:'portes',n:'Changer les portes',d:'Portes intérieures',q:[['np','Nombre de portes','n',1,'']]}
];
const RT=[
  {k:'sdb',n:'Salle de bain',s:6,b:['demol','plomb','elec','sanit','carr','peint'],a:{carr:{zone:'sol_zone'}}},
  {k:'sde',n:'Salle d’eau',s:4,b:['demol','plomb','elec','sanit','carr','peint'],a:{carr:{zone:'sol_zone'}}},
  {k:'wc',n:'WC',s:2,b:['demol','plomb','sanit','peint'],a:{sanit:{eq:'aucun',vasque:'non',wc:'susp'}}},
  {k:'cuis',n:'Cuisine',s:10,b:['demol','elec','plomb','cuis','peint']},
  {k:'ch',n:'Chambre',s:12,b:['prep','peint','sol']},
  {k:'salon',n:'Salon',s:25,b:['prep','peint','sol']},
  {k:'bureau',n:'Bureau',s:10,b:['prep','peint','sol','elec']},
  {k:'buand',n:'Buanderie',s:6,b:['plomb','elec','carr','peint']},
  {k:'hall',n:'Hall / entrée',s:6,b:['prep','peint','sol']},
  {k:'garage',n:'Garage',s:20,b:['elec','peint'],a:{peint:{plaf:'non'}}},
  {k:'ext',n:'Extérieur',s:20,b:[]},
  {k:'autre',n:'Autre',s:12,b:[]}
];
const brQ=(rt,b,k)=>{const R=RT.find(x=>x.k===rt)||{},o=R.a&&R.a[b];if(o&&o[k]!==undefined)return o[k];const q=((BR.find(x=>x.k===b)||{}).q||[]).find(x=>x[0]===k);return q?q[3]:''};
/* Prix indicatifs (milieu de gamme, Belgique, fin 2026), tous ici pour être relus une fois par an (penser à l'année affichée dans « Nouvelle pièce »).
   mat = fournitures (€), art = main-d'œuvre d'un artisan (€). Les quantités viennent de genPiece. */
const PRIX={annee:2026,
  mat:{benne:250,sacs:40,plomb_gros:150,plomb:80,elec_base:80,elec_m2:4,enduit_base:30,enduit_m2:1.5,sol_m2:28,plinthe_m:5,carr_m2:38,
    cuis_m:450,plan_m:120,electromenager:1500,credence_m:60,baignoire:450,douche:600,vasque:400,wc_susp:350,wc_pose:180,habillage:40,porte:180,
    peint_min:40,peint_l:12,peint_l_humide:14},
  art:{demol_m2:40,plomb_gros:1000,plomb:500,elec_base:300,elec_m2:15,prep_m2:8,peint_m2:12,sol_m2:20,carr_m2:45,
    douche:600,bain:500,vasque:200,wc_susp:400,wc_pose:150,cuis_m:250,porte:120}};
/* Le même catalogue, lisible, pour SoonAi (aiCtx → prix_indicatifs) : il ne fait que le lire, donc pas de réglage pour l'autoriser. */
const PRIX_NOM={mat:{benne:'Location d’une benne',sacs:'Sacs à gravats',plomb_gros:'Plomberie (salle d’eau, WC ou cuisine) : tuyaux, raccords',plomb:'Plomberie simple : tuyaux, raccords',
    elec_base:'Électricité : base (prises, interrupteurs, éclairage)',elec_m2:'Électricité : en plus par m² de pièce',enduit_base:'Enduit et abrasifs : base',enduit_m2:'Enduit : par m² de mur',
    sol_m2:'Sol (stratifié, vinyle…) et sous-couche, par m²',plinthe_m:'Plinthes, par mètre',carr_m2:'Carrelage, colle et joints, par m²',cuis_m:'Meubles de cuisine, par mètre',
    plan_m:'Plan de travail, par mètre',electromenager:'Électroménager (lot)',credence_m:'Crédence, par mètre',baignoire:'Baignoire',douche:'Douche (receveur, paroi, mitigeur)',
    vasque:'Meuble vasque et robinet',wc_susp:'WC suspendu (bâti compris)',wc_pose:'WC à poser',habillage:'Habillage de baignoire',porte:'Porte intérieure (bloc-porte)',
    peint_min:'Peinture : minimum par pièce',peint_l:'Peinture, par litre',peint_l_humide:'Peinture pièce humide, par litre'},
  art:{demol_m2:'Démolition, par m²',plomb_gros:'Plomberie (salle d’eau, WC ou cuisine)',plomb:'Plomberie simple',elec_base:'Électricité : base',elec_m2:'Électricité : en plus par m²',
    prep_m2:'Préparer les murs, par m²',peint_m2:'Peinture, par m²',sol_m2:'Pose de sol, par m²',carr_m2:'Pose de carrelage, par m²',douche:'Installer une douche',bain:'Installer une baignoire',
    vasque:'Installer une vasque',wc_susp:'Installer un WC suspendu',wc_pose:'Installer un WC à poser',cuis_m:'Monter une cuisine, par mètre',porte:'Poser une porte'}};
function prixCtx(){const L=(o,n)=>Object.entries(o).map(([k,v])=>({quoi:n[k]||k,euros:v}));
  return{consigne:`Prix indicatifs de HomeSoon (milieu de gamme, Belgique, ${PRIX.annee}), ceux qu'il utilise pour préparer une nouvelle pièce. Sers-t'en pour estimer un prix ou un budget, dis que c'est une moyenne indicative et qu'un devis ou le magasin donnera le vrai prix. Pour ce qui n'est pas dans la liste, donne une fourchette prudente.`,
    fournitures:L(PRIX.mat,PRIX_NOM.mat),main_d_oeuvre_artisan:L(PRIX.art,PRIX_NOM.art)}}
function genPiece(rt,s,B,ans,art,m){s=Math.max(1,num(s)||1);
  const g=geo(s,m||{fe:rt in FE0?FE0[rt]:1}),r=[],has=k=>B.has(k),q=(b,k)=>{const x=(ans[b]||{})[k];return x===undefined||x===''?brQ(rt,b,k):x};
  const sa=has('sanit')?{eq:q('sanit','eq'),v:q('sanit','vasque')==='oui',wc:q('sanit','wc')}:{eq:'aucun',v:false,wc:'aucun'};
  const wet=['sdb','sde','wc','buand'].includes(rt)||has('sanit'),zone=has('carr')?q('carr','zone'):'',solC=!!zone&&zone!=='zone';
  const mz=zone==='sol_murs'?g.murs:zone==='sol_zone'||zone==='zone'?(sa.eq!=='aucun'?5:3):0,T=(solC?s:0)+mz,mursP=Math.max(0,g.murs-mz);
  const lab={},add=(b,o)=>{o.b=b;if(o.c!=='Achat'&&art.has(b)){o.art=true;if(!lab[b]){lab[b]=1;o.pe=eu(LAB[b]())}}r.push(o)};
  const A=PRIX.art,M=PRIX.mat;
  const LAB={demol:()=>s*A.demol_m2,plomb:()=>wet||has('cuis')?A.plomb_gros:A.plomb,elec:()=>A.elec_base+s*A.elec_m2,prep:()=>mursP*A.prep_m2,peint:()=>(mursP+(q('peint','plaf')==='oui'?s:0))*A.peint_m2,sol:()=>s*A.sol_m2,carr:()=>T*A.carr_m2,
    sanit:()=>(sa.eq==='douche'?A.douche:sa.eq==='bain'?A.bain:0)+(sa.v?A.vasque:0)+(sa.wc==='susp'?A.wc_susp:sa.wc==='pose'?A.wc_pose:0),cuis:()=>num(q('cuis','ml'))*A.cuis_m,portes:()=>Math.max(1,num(q('portes','np')))*A.porte};
  if(has('demol')){const big=s>=8;add('demol',{k:'a_benne',t:big?'Location d’une benne et sacs à gravats':'Sacs à gravats',c:'Achat',pe:big?M.benne:M.sacs});
    add('demol',{k:'demol',t:'Démolir l’existant',c:'Démolition',h:H(Math.max(2,s*.8),Math.max(4,s*1.5)),a:['a_benne']})}
  if(has('plomb')){const gros=sa.eq!=='aucun'||sa.wc!=='aucun'||has('cuis');add('plomb',{k:'a_plomb',t:'Tuyaux, raccords et évacuations',c:'Achat',pe:gros?M.plomb_gros:M.plomb});
    add('plomb',{k:'plomb',t:'Plomberie : arrivées et évacuations',c:'Plomberie',h:gros?[6,10]:[2,4],a:['a_plomb']})}
  if(has('elec')){add('elec',{k:'a_elec',t:wet?'Prises, interrupteurs et éclairage étanche':'Prises, interrupteurs et éclairage',c:'Achat',pe:eu(M.elec_base+s*M.elec_m2)});
    add('elec',{k:'elec',t:'Électricité : prises et éclairage',c:'Électricité',h:H(2+s*.15,4+s*.25),a:['a_elec']})}
  if(has('prep')&&mursP>1){const ab=q('prep','etat')==='abime';if(ab)add('prep',{k:'a_enduit',t:'Enduit de rebouchage et de lissage, abrasifs',c:'Achat',pe:eu(M.enduit_base+mursP*M.enduit_m2)});
    add('prep',{k:'prep',t:'Préparer les murs : reboucher, poncer',c:'Peinture',h:H(Math.max(1,mursP*(ab?.15:.07)),Math.max(2,mursP*(ab?.3:.12))),a:ab?['a_enduit']:[]})}
  if(has('sol')&&!solC){add('sol',{k:'a_sol',t:`Sol ${qte(s*1.1)} m² (chute comprise) et sous-couche`,c:'Achat',pe:eu(s*1.1*M.sol_m2)});add('sol',{k:'a_plinthes',t:`Plinthes ${qte(g.per)} m`,c:'Achat',pe:eu(qte(g.per)*M.plinthe_m)});
    add('sol',{k:'sol',t:'Poser le sol',c:'Sols',h:H(s*.5,s*.8),a:['a_sol']});add('sol',{k:'plinthes',t:'Poser les plinthes',c:'Menuiserie',h:H(g.per*.15,g.per*.25),a:['a_plinthes']})}
  if(has('carr')&&T>0){add('carr',{k:'a_carr',t:`Carrelage ${qte(T*1.1)} m² (chute comprise), colle et joints`,c:'Achat',pe:eu(T*1.1*M.carr_m2)});
    if(solC)add('carr',{k:'ragr',t:'Ragréage du sol',c:'Sols',h:H(Math.max(2,s*.3),Math.max(3,s*.5))});
    if(wet&&(mz>0||solC))add('carr',{k:'etanch',t:'Étanchéité sous carrelage',c:'Carrelage',h:H(2,Math.max(3,mz*.3)),a:['a_carr']});
    add('carr',{k:'carr',t:'Poser le carrelage',c:'Carrelage',h:H(T*.8,T*1.3),a:['a_carr']});
    add('carr',{k:'joints',t:'Faire les joints',c:'Carrelage',h:H(Math.max(1,T*.15),Math.max(2,T*.25))})}
  if(has('cuis')){const m=Math.max(1,num(q('cuis','ml'))),em=q('cuis','em')==='oui';
    if(!has('demol'))add('cuis',{k:'demont',t:'Démonter l’ancienne cuisine',c:'Démolition',h:H(Math.max(2,m),Math.max(4,m*2))});
    add('cuis',{k:'a_meubles',t:`Meubles de cuisine (${m} m)`,c:'Achat',pe:eu(m*M.cuis_m)});add('cuis',{k:'a_plan',t:`Plan de travail ${qte(m)} m`,c:'Achat',pe:eu(qte(m)*M.plan_m)});
    if(em)add('cuis',{k:'a_em',t:'Électroménager',c:'Achat',pe:M.electromenager});add('cuis',{k:'a_cred',t:`Crédence ${qte(m)} m`,c:'Achat',pe:eu(qte(m)*M.credence_m)});
    add('cuis',{k:'meubles',t:'Monter les meubles',c:'Menuiserie',h:H(m*2.5,m*4),a:['a_meubles']});add('cuis',{k:'plan',t:'Poser le plan de travail',c:'Menuiserie',h:H(3+m*.3,5+m*.5),a:['a_plan']});
    if(em)add('cuis',{k:'em',t:'Installer l’électroménager',c:'Équipements',h:[2,4],a:['a_em']});add('cuis',{k:'cred',t:'Poser la crédence',c:'Équipements',h:H(Math.max(2,m),Math.max(3,m*1.5)),a:['a_cred']})}
  if(has('sanit')){
    if(sa.eq!=='aucun'){const b=sa.eq==='bain';add('sanit',{k:b?'a_bain':'a_douche',t:b?'Baignoire, tablier et mitigeur':'Douche : receveur, paroi et mitigeur',c:'Achat',pe:b?M.baignoire:M.douche});
      add('sanit',{k:b?'bain':'douche',t:b?'Installer la baignoire':'Installer la douche',c:'Sanitaires',h:b?[4,6]:[3,5],a:[b?'a_bain':'a_douche']})}
    if(sa.v){add('sanit',{k:'a_vasque',t:'Meuble vasque et robinetterie',c:'Achat',pe:M.vasque});add('sanit',{k:'vasque',t:'Installer le meuble vasque',c:'Sanitaires',h:[2,4],a:['a_vasque']})}
    if(sa.wc!=='aucun'){const su=sa.wc==='susp';add('sanit',{k:'a_wc',t:su?'WC suspendu et bâti':'WC à poser',c:'Achat',pe:su?M.wc_susp:M.wc_pose});
      if(su)add('sanit',{k:'a_habil',t:'Plaques hydrofuges pour habiller le bâti',c:'Achat',pe:M.habillage});
      add('sanit',{k:su?'bati':'wcpose',t:su?'Installer le bâti et le WC':'Poser le WC',c:'Sanitaires',h:su?[5,8]:[2,3],a:su?['a_wc','a_habil']:['a_wc']})}}
  if(has('portes')){const np=Math.max(1,Math.round(num(q('portes','np'))));add('portes',{k:'a_portes',t:`${np} porte${np>1?'s':''} intérieure${np>1?'s':''} avec huisserie`,c:'Achat',pe:np*M.porte});
    add('portes',{k:'portes',t:np>1?'Poser les portes':'Poser la porte',c:'Menuiserie',h:H(np*3,np*5),a:['a_portes']})}
  if(has('peint')){const pl=q('peint','plaf')==='oui',pa=mursP+(pl?s:0);
    if(pa>1){add('peint',{k:'a_peint',t:`${wet?'Peinture pièce humide':'Peinture'} ${qte(pa*2/10)} L et sous-couche`,c:'Achat',pe:eu(Math.max(M.peint_min,pa*2/10*(wet?M.peint_l_humide:M.peint_l)))});
      if(pl)add('peint',{k:'plaf',t:'Peindre le plafond',c:'Peinture',h:H(Math.max(1,s*.25),Math.max(2,s*.4)),a:['a_peint']});
      if(mursP>1)add('peint',{k:'murs',t:'Peindre les murs',c:'Peinture',h:H(Math.max(1,mursP*.12),Math.max(2,mursP*.2)),a:['a_peint']})}}
  if(has('sanit')||(has('carr')&&wet))r.push({k:'silic',t:'Joints silicone et finitions',c:'Finitions',h:[1,2],b:'sanit'});
  return r}
/* ---------- Nouvelle tâche : HomeSoon devine la durée et les fournitures ----------
   D'après le titre (mots repères → une ligne des modèles de pièce) et la pièce (son type → surface habituelle),
   genPiece donne la durée pour un débutant et les fournitures de cette ligne. Une tâche déjà faite ou estimée
   avec le même titre passe avant : c'est votre rythme à vous. */
const DEV=[[/plafond/,'peint','plaf'],[/peind|peintur/,'peint','murs'],[/rebouch|endui|ponc|prepar\w* (les )?mur/,'prep','prep'],
  [/ragrea/,'carr','ragr'],[/etanch/,'carr','etanch'],[/silicone/,'sanit','silic'],[/joint/,'carr','joints'],[/carrel/,'carr','carr'],
  [/plinthe/,'sol','plinthes'],[/parquet|stratifi|vinyle|\bsols?\b/,'sol','sol'],[/tout (casser|demolir|enlever)|vider la piece|demolir l.existant/,'demol','demol'],
  [/porte/,'portes','portes'],[/electromenager|four\b|lave-|frigo/,'cuis','em'],[/electri|prises?\b|interrupt|eclairage|luminaire/,'elec','elec'],
  [/plomb|tuyau|evacuation|arrivee/,'plomb','plomb'],[/baignoire/,'sanit','bain'],[/douche/,'sanit','douche'],[/vasque|lavabo/,'sanit','vasque'],
  [/\bwc\b|toilette/,'sanit','wcpose'],[/plan de travail/,'cuis','plan'],[/credence/,'cuis','cred'],[/meubles? de cuisine|cuisine/,'cuis','meubles']];
const RTG=[[/salle de bain|sdb/,'sdb'],[/salle d.eau|douche/,'sde'],[/\bwc\b|toilette/,'wc'],[/cuisine/,'cuis'],[/chambre/,'ch'],[/salon|sejour|living/,'salon'],
  [/bureau/,'bureau'],[/buanderie/,'buand'],[/hall|entree|couloir|palier/,'hall'],[/garage/,'garage'],[/jardin|terrasse|exterieur|facade/,'ext']];
function devine(titre,piece,sauf){const n=norm(titre);if(n.length<4)return null;
  const prev=all.filter(x=>x.id!==sauf&&x.cat!=='Achat'&&norm(x.titre)===n&&(num(x.max)||num(x.hr))).sort((a,b)=>(b.faitLe||'').localeCompare(a.faitLe||''))[0];
  const r=DEV.find(([re])=>re.test(n)),np=norm(piece),rt=(RTG.find(([re])=>re.test(np))||[0,'autre'])[1],R=RT.find(x=>x.k===rt),mp=mesPiece(piece),ms=mp&&num(mp.s);
  let h=null,src='',four=[];
  if(prev){h=num(prev.hr)&&prev.fait?[num(prev.hr),num(prev.hr)]:[num(prev.min),num(prev.max)];src=prev.fait&&num(prev.hr)?'le temps passé la dernière fois':'ce que tu avais prévu pour « '+prev.titre+' »'+(prev.piece?' ('+prev.piece+')':'')}
  if(r){const[,b,k]=r,ans={};
    if(b==='sanit')ans.sanit={eq:k==='douche'?'douche':k==='bain'?'bain':'aucun',vasque:k==='vasque'?'oui':'non',wc:k==='wcpose'?'pose':'aucun'};
    if(b==='peint')ans.peint={plaf:k==='plaf'?'oui':'non'};if(b==='carr'&&!['sdb','sde'].includes(rt))ans.carr={zone:'sol'};
    const L=genPiece(rt,ms||R.s,new Set(k==='silic'?['sanit','carr']:[b]),ans,new Set(),ms?mp:null),l=L.find(x=>x.k===(k==='plaf'?'plaf':k));
    if(l){if(!h&&l.h){h=l.h;src=ms?'tes mesures de la pièce ('+fmtM2(ms)+')':'nos modèles ('+(rt==='autre'?'pièce':rt==='wc'?R.n:R.n.toLowerCase())+' d’environ '+R.s+' m²)'}
      four=L.filter(x=>(l.a||[]).includes(x.k)).map(x=>({titre:x.t,pe:num(x.pe)}))}}
  return h||four.length?{h,src,four}:null}
/* État de la fenêtre */
let rmChoix=false,rmT='',rmB=new Set(),rmArt=new Set(),rmAns={},rmNomAuto=true;
function openRoomDlg(){if(!canWrite)return;rmT='';rmB=new Set();rmArt=new Set();rmAns={};rmNomAuto=true;rmChoix=false;$('rmPlus').open=false;$('rmNom').value='';$('rmS').value='';$('rmH').value='';$('rmPo').value='';$('rmFe').value='';drawRoom();$('roomDlg').showModal()}
const nomLibre=n=>{const R=rooms().map(r=>norm(r.n));if(!R.includes(norm(n)))return n;let i=2;while(R.includes(norm(n+' '+i)))i++;return n+' '+i};
function drawRoom(){
  $('rmTypes').innerHTML=RT.map(x=>`<button type="button" data-rt="${x.k}" class="${x.k===rmT?'on':''}" aria-pressed="${x.k===rmT}">${esc(x.n)}</button>`).join('');
  /* Une pièce choisie se replie en une ligne : on voit tout de suite les travaux à cocher. */
  const plie=!!rmT&&!rmChoix;$('rmTypes').hidden=plie;$('rmSel').hidden=!plie;$('rmSelN').textContent=rmT?(rmT==='autre'?'Autre pièce':$('rmNom').value.trim()||RT.find(x=>x.k===rmT).n):'';
  $('rmMore').hidden=!rmT;if(!rmT){$('rmSum').textContent='';$('rmPrev').innerHTML='';return}
  $('rmBr').innerHTML=BR.map(b=>{const on=rmB.has(b.k),a=rmAns[b.k]||{};
    return`<div class="rb${on?' on':''}"><label class="rbh"><input type="checkbox" data-rb="${b.k}" ${on?'checked':''}><span><b>${esc(b.n)}</b><small>${esc(b.d)}</small></span></label>
      ${on?`<div class="rbq"><div class="seg2" role="group" aria-label="Qui fait ${esc(b.n.toLowerCase())}"><button type="button" data-rba="${b.k}" data-v="0" class="${rmArt.has(b.k)?'':'on'}">Moi</button><button type="button" data-rba="${b.k}" data-v="1" class="${rmArt.has(b.k)?'on':''}">Un artisan</button></div>
        ${(b.q||[]).map(([k,l,ty,def,o])=>{const v=a[k]!==undefined?a[k]:brQ(rmT,b.k,k);return`<label>${esc(l)}${ty==='n'?`<span class="qn"><input data-rq="${b.k}|${k}" type="number" min="1" step="1" inputmode="decimal" value="${esc(v)}"> ${o}</span>`
          :`<select data-rq="${b.k}|${k}">${o.map(([x,t])=>`<option value="${x}" ${x===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`}</label>`}).join('')}</div>`:''}</div>`}).join('');
  drawTpl()}
const rmMes=()=>({s:num($('rmS').value),h:$('rmH').value===''?MES0.h:num($('rmH').value),po:$('rmPo').value===''?MES0.po:num($('rmPo').value),fe:$('rmFe').value===''?(rmT in FE0?FE0[rmT]:1):num($('rmFe').value)});
function rmRows(){return genPiece(rmT,$('rmS').value,rmB,rmAns,rmArt,rmMes())}
function drawTpl(){if(!rmT)return;const r=rmB.size?rmRows():[];
  if(!r.length){$('rmPrev').innerHTML='';$('rmSum').innerHTML=rmB.size?'':'Aucun travail coché : la pièce sera créée vide, et tu ajouteras toi-même ses tâches.';return}
  const w=r.filter(l=>l.c!=='Achat'),mn=w.filter(l=>!l.art).reduce((s,l)=>s+l.h[0],0),mx=w.filter(l=>!l.art).reduce((s,l)=>s+l.h[1],0),e0=r.reduce((s,l)=>s+num(l.pe),0),art=w.filter(l=>l.art).length;
  $('rmPrev').innerHTML='<ul>'+r.map(l=>`<li>${l.c==='Achat'?'<span class="ach">Achat</span> ':''}${esc(l.t)}${l.art?' <span class="ach">Artisan</span>':''}${l.c!=='Achat'&&!l.art?` <small>${fmtH(l.h[0],l.h[1])}</small>`:''}${l.pe?` <small>≈ ${eur(l.pe)}</small>`:''}</li>`).join('')+'</ul>';
  $('rmSum').innerHTML=`<b>${w.length} tâches</b>${mx?`, ${fmtH(mn,mx)} de travail pour toi`:''}${art?` (+ ${art} chez un artisan)`:''} · <b>budget indicatif ≈ ${eur(e0)}</b>`}
$('rmTypes').addEventListener('click',e=>{const b=e.target.closest('[data-rt]');if(!b)return;const x=RT.find(y=>y.k===b.dataset.rt);rmT=x.k;rmB=new Set(x.b);rmArt=new Set();rmAns={};rmChoix=false;if(rmT==='autre')$('rmPlus').open=true;
  $('rmS').value=x.s;$('rmH').value=MES0.h;$('rmPo').value=MES0.po;$('rmFe').value=x.k in FE0?FE0[x.k]:1;if(rmNomAuto)$('rmNom').value=nomLibre(x.n);drawRoom();$('roomDlg').scrollTop=0;$('rmCh').focus({preventScroll:true})});
$('rmCh').addEventListener('click',()=>{rmChoix=true;drawRoom();($('rmTypes').querySelector('.on')||$('rmTypes').firstElementChild).focus()});
$('rmNom').addEventListener('input',()=>{rmNomAuto=!$('rmNom').value.trim();if(rmT!=='autre')$('rmSelN').textContent=$('rmNom').value.trim()||RT.find(x=>x.k===rmT).n});
for(const id of['rmS','rmH','rmPo','rmFe'])$(id).addEventListener('input',drawTpl);
$('rmBr').addEventListener('change',e=>{const t=e.target;
  if(t.dataset.rb){t.checked?rmB.add(t.dataset.rb):rmB.delete(t.dataset.rb);drawRoom()}
  else if(t.dataset.rq){const[b,k]=t.dataset.rq.split('|');(rmAns[b]=rmAns[b]||{})[k]=t.type==='number'?num(t.value):t.value;drawTpl()}});
$('rmBr').addEventListener('input',e=>{const t=e.target;if(t.dataset.rq&&t.type==='number'){const[b,k]=t.dataset.rq.split('|');(rmAns[b]=rmAns[b]||{})[k]=num(t.value);drawTpl()}});
$('rmBr').addEventListener('click',e=>{const b=e.target.closest('[data-rba]');if(!b)return;b.dataset.v==='1'?rmArt.add(b.dataset.rba):rmArt.delete(b.dataset.rba);drawRoom()});
$('rmCancel').addEventListener('click',()=>$('roomDlg').close());
$('roomFrm').addEventListener('submit',async e=>{e.preventDefault();if(!rmT){$('rmTypes').querySelector('button').focus();return}
  const nom=$('rmNom').value.trim();if(!nom){$('rmPlus').open=true;$('rmNom').focus();alertMsg('Donne un nom à la pièce.');return}
  if(rooms().some(x=>norm(x.n)===norm(nom))){alertMsg('Cette pièce existe déjà.');return}
  const r=rmB.size?rmRows():[],po=Math.max(0,...tasks.map(t=>num(t.pieceOrdre)))+1;
  $('roomDlg').close();if(num($('rmS').value)&&rmT!=='ext')saveMes(nom,rmMes());
  if(!r.length){pieceOpen=nom;render();openDlg(null,{piece:nom});return}
  const ids={},list=[];for(const l of r)ids[l.k]=newId('t');
  r.forEach((l,i)=>{const ach=l.c==='Achat',att=(l.a||[]).map(k=>ids[k]).filter(Boolean);
    list.push({id:ids[l.k],projet:cur,piece:nom,pieceOrdre:po,titre:l.t,cat:l.c,min:ach?0:l.h[0],max:ach?0:l.h[1],qui:'',art:!!l.art,aide:l.k,date:'',debut:'',note:'',hr:0,attend:att[0]||'',attends:att,mag:'',sa:'',pe:num(l.pe),pp:0,liv:'',fait:false,faitLe:'',ordre:i+1})});
  all.push(...list);pieceOpen=nom;render();
  if(await writeMany(list))toast(`« ${nom} » créée : ${list.filter(t=>t.cat!=='Achat').length} tâches et ${list.filter(t=>t.cat==='Achat').length} achats avec des prix indicatifs — ajuste ce qui ne te correspond pas`,async()=>{all=all.filter(t=>!list.includes(t));render();for(const t of list)await write(t.id,null,true)});
  else{all=all.filter(t=>!list.includes(t));render()}});
/* ---------- Aide pour débutant : comment s'y prendre, piège classique ---------- */
/* Clé : t.aide (tâches créées par un modèle) ; sinon le titre exact d'une tâche de modèle. */
const AIDE={
  demol:['Coupe l’eau et l’électricité de la pièce avant de commencer. Gants, lunettes, masque, et des sacs à gravats solides : prévois une benne ou des allers-retours à la déchetterie.','Casser un tuyau ou une gaine cachés dans le mur : repère leur passage avant de taper.'],
  demont:['Coupe l’eau et l’électricité, vide les meubles, puis démonte du haut vers le bas : meubles hauts, plan de travail, meubles bas.','Laisser un tuyau ouvert : bouche les arrivées et l’évacuation dès que l’évier est enlevé.'],
  demwc:['Coupe l’eau, vide la chasse et la cuvette (éponge), dévisse, puis bouche l’évacuation avec un chiffon pour bloquer les odeurs.','Oublier les seaux et la serpillière : il reste toujours de l’eau.'],
  plomb:['Fais un plan de ce qui va où (arrivées, évacuations, hauteurs) avant d’acheter. Le multicouche à sertir ou à visser est le plus simple pour un débutant.','Une pente d’évacuation trop faible : vise environ 1 à 3 cm par mètre. Teste l’étanchéité avant de refermer quoi que ce soit.'],
  elec:['Coupe le disjoncteur et vérifie l’absence de courant avec un testeur. Dans une salle de bain, les zones autour de la douche ont des règles strictes (protection, distances).','Travailler sans couper au tableau. Si tu doutes, fais vérifier par un électricien : c’est aussi une question d’assurance.'],
  ragr:['Primaire d’accrochage la veille, puis ragréage versé d’un coup et étalé à la lisseuse. Compte un jour de séchage avant de marcher dessus, plus avant de carreler.','Préparer trop de mélange : il prend en 20 à 30 minutes. Travaille par sacs.'],
  etanch:['Applique le kit d’étanchéité (souvent deux couches avec une bande d’angle) au sol et sur les murs de la zone de douche, en remontant d’au moins 10 cm.','Oublier les angles et les traversées de tuyaux : c’est là que l’eau passe.'],
  carr:['Commence par tracer un axe au milieu de la pièce et pose à sec une rangée pour voir les coupes. Colle étalée au peigne, sur le sol et au dos des grands carreaux. Débutant : compte environ 1 m² par heure.','Vérifie le niveau à chaque rang. Une erreur se rattrape tout de suite, pas le lendemain.'],
  joints:['Attends au moins 24 h après la pose. Mélange le joint, remplis en diagonale avec une raclette, puis nettoie à l’éponge humide bien essorée, par petites zones.','Laisser sécher le voile de joint sur les carreaux : nettoie dans l’heure.'],
  douche:['Pose le receveur de niveau sur un lit de mortier ou des pieds réglables, raccorde la bonde, teste à l’eau avant de fixer la paroi.','Une bonde mal serrée : la fuite ne se voit qu’une fois tout refermé. Teste longtemps.'],
  bain:['Mets la baignoire de niveau sur ses pieds, raccorde vidage et trop-plein, remplis-la pour tester, puis fais le joint silicone baignoire pleine.','Faire le silicone baignoire vide : il se déchire dès qu’on la remplit.'],
  vasque:['Fixe le meuble au mur (chevilles adaptées au mur), puis la vasque, le robinet et le siphon. Joint silicone en dernier.','Percer sans vérifier les tuyaux et câbles dans le mur.'],
  peint:['Protège le sol, scotche les bords, une sous-couche puis deux couches. Dans une pièce humide, prends une peinture spéciale pièces humides.','Repeindre trop tôt : respecte le temps de séchage écrit sur le pot.'],
  silic:['Nettoie et sèche bien, scotche de chaque côté, pose le cordon d’un geste, lisse au doigt mouillé d’eau savonneuse, retire le scotch tout de suite.','Silicone sur un support humide ou poussiéreux : il moisit ou se décolle.'],
  meubles:['Monte d’abord tous les caissons, puis trace une ligne de niveau au mur. Pose les meubles bas d’un coin vers l’autre, en réglant les pieds, puis les meubles hauts.','Fixer les meubles hauts sur un mur creux sans chevilles adaptées.'],
  plan:['Mesure deux fois, découpe la vasque et la plaque au gabarit fourni, protège les découpes avec du silicone ou du vernis.','Couper du mauvais côté : avec une scie sauteuse, on coupe le plan à l’envers pour ne pas faire éclater le dessus.'],
  em:['Lis la notice d’encastrement de chaque appareil (aérations, prises). La plaque et le four ont souvent besoin d’une ligne électrique dédiée.','Brancher un four et une plaque sur la même prise.'],
  cred:['Panneau ou carrelage, pose de bas en haut en partant du plan de travail, avec un petit jeu (cale) au-dessus du plan.','Oublier de découper la place des prises avant de coller.'],
  prep:['Lessive les murs, rebouche les trous à l’enduit, laisse sécher, ponce, dépoussière. Un mur bien préparé, c’est la moitié du résultat.','Peindre sur un enduit pas sec ou pas poncé : chaque défaut se verra.'],
  plaf:['Toujours le plafond avant les murs. Rouleau sur perche, bandes parallèles à la fenêtre, croisées puis lissées dans le sens de la lumière.','Peindre en plein soleil ou avec un rouleau qui sèche : traces garanties.'],
  murs:['Commence par les angles et les bords au pinceau, puis le rouleau par bandes verticales, sans attendre que les bords sèchent.','Trop étirer la peinture pour économiser : deux couches bien chargées valent mieux.'],
  sol:['Laisse les lames 48 h dans la pièce avant la pose. Sous-couche, première rangée contre le mur le plus droit, avec des cales de dilatation tout autour.','Coller les lames contre les murs : le sol gonfle et se soulève.'],
  plinthes:['Coupe les angles à 45° avec une boîte à onglets, colle ou visse au mur, pas au sol.','Fixer la plinthe au sol flottant : il ne peut plus bouger.'],
  bati:['Fixe le bâti au sol et au mur, de niveau et à la bonne hauteur, raccorde et teste la chasse avant d’habiller avec les plaques hydrofuges.','Habiller avant d’avoir testé : une fuite oblige à tout redémonter.'],
  wcpose:['Raccorde l’évacuation avec une pipe adaptée, fixe la cuvette au sol, puis le réservoir et l’arrivée d’eau. Joint silicone autour du pied.','Serrer trop fort les vis de la cuvette : la céramique casse.'],
  prot:['Vide la pièce ou regroupe les meubles au centre sous une bâche. Protège le sol, démonte les caches des prises, scotche les bords.','Un scotch bas de gamme qui arrache la peinture ou laisse passer.'],
  a_carr:['Prends tout le carrelage du même lot (même numéro sur les cartons) et garde un carton de côté pour les réparations.','Acheter juste la surface : il faut 10 % de plus pour les coupes et la casse.'],
  a_peint:['Une sous-couche, puis la peinture de finition. Mat pour les plafonds, velours ou satiné pour les murs qu’on lave.','Comparer au prix du pot plutôt qu’au rendement (m² par litre) écrit dessus.'],
  a_sol:['Prends la surface plus 10 %, une sous-couche adaptée, et vérifie que tout vient du même lot.','Oublier les barres de seuil et les plinthes assorties.'],
  a_meubles:['Fais un plan coté avec les arrivées d’eau, les prises et la fenêtre. Beaucoup de magasins le font gratuitement en ligne ou au comptoir.','Commander sans vérifier les délais : une cuisine peut mettre plusieurs semaines.'],
  a_douche:['Vérifie la place de l’évacuation existante avant de choisir le receveur. Un receveur extra-plat demande souvent de rehausser ou d’encastrer.','Une paroi trop courte : l’eau finit par terre.'],
  portes:['Vérifie le sens d’ouverture et la largeur (souvent 73 ou 83 cm) avant de commander. Pose l’huisserie d’aplomb avec des cales et de la mousse, puis la porte et les chambranles.','Une huisserie pas d’aplomb : la porte se ferme toute seule ou frotte.'],
  a_wc:['Mesure l’entraxe de l’évacuation et la place disponible. Un pack bâti complet évite les mauvaises surprises.','Oublier la plaque de commande, souvent vendue à part.']
};
/* Les anciennes tâches retrouvent leur aide par leur titre (titres des modèles d'avant, puis ceux d'aujourd'hui). */
const AIDE_T=(()=>{const m={};for(const[t,k]of[['Carrelage ou peinture','peint'],['Peinture','peint'],['Plomberie : eau et évacuation','plomb'],['Plomberie','plomb'],['Électricité : prises et interrupteurs','elec'],['Démonter l’ancien WC','demwc'],['Protéger et préparer','prot']])m[norm(t)]=k;
  const all=new Set(BR.map(b=>b.k)),vs=[{},{sanit:{eq:'bain',wc:'pose'}},{sanit:{wc:'susp'},carr:{zone:'sol_murs'}}];
  for(const x of RT)for(const a of vs)for(const B of[all,new Set([...all].filter(k=>k!=='carr'))])for(const l of genPiece(x.k,10,B,a,new Set()))if(l.c!=='Achat'&&!m[norm(l.t)])m[norm(l.t)]=l.k;
  return m})();
const aideOf=t=>{const k=t&&(t.aide||AIDE_T[norm(t.titre||'')]);return k&&AIDE[k]?AIDE[k]:null};
const aideHTML=a=>`<p><b>La méthode</b> ${esc(a[0])}</p><p><b>Piège classique</b> ${esc(a[1])}</p>`;
function drawAide(t){const a=t&&t.id?aideOf(t):null;$('fAide').hidden=!a;$('fAide').open=false;$('fAideT').innerHTML=a?aideHTML(a):''}
