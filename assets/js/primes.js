/* ---------- Aides et primes (en prod depuis le 20 déc. ; PRIMES_ON=false les cache partout) ----------
   Le catalogue est ici, daté (PRM_INFOS) : HomeSoon relie tout seul une tâche aux aides de sa région, sans IA.
   SoonAi n'intervient que sur demande (« Une aide pour ça ? »), avec les fiches du catalogue dans son contexte.
   Profil du foyer, dans reglages/maison : foyer = {cp, occ ('proprio'|'loc'|'bailleur'), an ('a1960'|'a2000'|'a2015'|'n'), rev (1 à 5, 0 = ne sait pas)}.
   Suivi, sur la tâche : t.prm = {<clé de l'aide>: {st:'suivie'|'demandee'|'accordee'|'recue', d:AAAA-MM-JJ}}.
   Une aide « à demander avant les travaux » suivie mais pas encore accordée garde sa tâche hors du planning (calculs.js, r.prime). */
const PRM_INFOS='2027-01-01'; /* date à laquelle les fiches ont été relues */
const PRM_ENER=/isol|toit|comble|chassis|fenetre|vitrage|pompe a chaleur|\bpac\b|chaudiere|chauffage|ventilation|\bvmc\b|solaire|photovolt|chauffe.?eau|boiler|facade|audit/;
const PRM_PAC=/pompe a chaleur|\bpac\b|warmtepomp|chauffe.?eau thermodynamique/;
const PRM_REG={w:'Wallonie',b:'Bruxelles',f:'Flandre',be:'fédéral'};
const PRM_TYPE={pret:'prêt',prime:'prime',tva:'TVA',info:'suspendue'};
const PRM_REV=[['1','jusqu’à 28 900 €'],['2','28 900 à 41 100 €'],['3','41 100 à 67 100 €'],['4','67 100 à 122 800 €'],['5','plus'],['0','je ne sais pas']];
const PRM_AN=[['a1960','avant 1960'],['a2000','1960 à 2000'],['a2015','2001 à 2015'],['n','après 2015']];
const PRM_OCC=[['proprio','propriétaire, j’y habite'],['loc','je loue'],['bailleur','propriétaire, je loue à quelqu’un']];
/* Les sites officiels de chaque région : là où on se renseigne et où on demande, jamais un site commercial */
const PRM_OFF={
  w:[['SWCS','pour demander le prêt, jusqu’à 2 enfants à charge','https://www.swcs.be/solutions/renover'],
     ['Fonds du Logement de Wallonie','pour demander le prêt, à partir de 3 enfants à charge','https://www.flw.be/'],
     ['Guichets Énergie Wallonie','des conseils gratuits et neutres','https://www.wallonie.be/fr/demarches/contacter-les-guichets-energie-wallonie']],
  b:[['Fonds du Logement de Bruxelles','le prêt RENO-BOOST','https://fonds.brussels/fr/emprunter/credit-ecoreno-devient-reno-boost-en-janvier'],
     ['Bruxelles Environnement','les primes Renolution (suspendues)','https://environnement.brussels/citoyen/services-et-demandes/primes-et-aides-financieres/les-primes-renolution'],
     ['Homegrade','des conseils gratuits','https://homegrade.brussels/']],
  f:[['Vlaanderen.be','primes et prêts pour rénover (en néerlandais)','https://www.vlaanderen.be/bouwen-wonen-en-energie/bouwen-en-verbouwen/premies-voor-renovatie/mijn-verbouwpremie/wijzigingen-mijn-verbouwpremie-vanaf-2026']]};
/* ok(foyer, tâche) : true = ça colle, false = exclu, null = à vérifier (profil incomplet) */
const PRM_CAT=[
  {k:'tva6',r:'be',type:'tva',nom:'TVA à 6 % sur les travaux',
   montant:'6 % au lieu de 21 % sur la facture de l’entrepreneur',
   cond:['Logement de plus de 10 ans, surtout pour y habiter','Travaux posés et facturés par un entrepreneur (pas les matériaux achetés soi-même)','Pas pour une chaudière au gaz ou au mazout (21 % depuis juillet 2025)'],
   etapes:['Dire à l’entrepreneur l’âge et l’usage du logement avant la facture','Relire la mention sur le taux de 6 % de la facture : si elle est fausse, tu as un mois pour le lui écrire (elle remplace l’attestation)'],
   url:'https://fin.belgium.be/fr/particuliers/habitation/construire-renover/renover/renover-taux-de-tva',maj:'2026-12-20', /* page officielle illisible par un robot le 1er janv. 2027 */
   vise:t=>!!t.art,ok:(f,t)=>/chaudiere/.test(norm(t.titre))&&/gaz|mazout/.test(norm(t.titre))?false:!f.an||f.an==='n'?null:true},
  {k:'renopack',r:'w',type:'pret',avant:true,nom:'Rénopack',
   montant:'Prêt à 0 % jusqu’à 75 000 € (60 000 € pour un appartement), dont 45 %, 35 % ou 10 % à ne pas rembourser selon tes revenus',
   cond:['Revenus imposables du foyer jusqu’à 67 100 €, après déduction de 5 000 € par personne à charge','Logement de plus de 15 ans, où tu habites (ou au plus tard 24 mois après le prêt)','Audit logement de moins d’un an, avant les travaux','Label PEB F ou G qui passe à D au moins, ou E qui passe à C au moins','Un peu plus à ne pas rembourser avec des écomatériaux'],
   etapes:['Faire réaliser l’audit logement','Introduire la demande à la SWCS (à partir du 11 janvier 2027) ou au Fonds du Logement de Wallonie (3 enfants à charge ou plus)','Attendre l’accord avant de commencer'],
   dv:'Le devis définitif est demandé avec la demande de prêt. Les travaux commencent, et l’acompte se paie, après la signature du prêt.',
   url:'https://www.swcs.be/actualites/reforme-des-aides-a-la-renovation-ce-qui-change',
   vise:t=>PRM_ENER.test(norm(t.titre)),ok:f=>f.occ&&f.occ!=='proprio'?false:!f.rev?null:+f.rev>3?false:f.an==='n'||f.an==='a2015'?null:true},
  {k:'renopret',r:'w',type:'pret',avant:true,nom:'Rénoprêt',
   montant:'Prêt à taux réduit jusqu’à 75 000 € (60 000 € pour un appartement)',
   cond:['Revenus imposables du foyer de 67 100 à 122 800 €, ou propriétaire qui loue le logement','Audit logement de moins d’un an, avant les travaux','Label PEB F ou G qui passe à D au moins, ou E qui passe à C au moins','À 0 % seulement dans des cas particuliers : handicap, calamité naturelle reconnue'],
   etapes:['Faire réaliser l’audit logement','Introduire la demande à la SWCS (à partir du 11 janvier 2027) ou au Fonds du Logement de Wallonie (3 enfants à charge ou plus)','Attendre l’accord avant de commencer'],
   dv:'Le devis définitif est demandé avec la demande de prêt. Les travaux commencent, et l’acompte se paie, après la signature du prêt.',
   url:'https://www.swcs.be/actualites/reforme-des-aides-a-la-renovation-ce-qui-change',
   vise:t=>PRM_ENER.test(norm(t.titre)),ok:f=>f.occ==='bailleur'?true:f.occ==='loc'?false:!f.rev?null:+f.rev===4},
  {k:'renolution',r:'b',type:'info',nom:'Primes Renolution',
   montant:'Suspendues depuis 2024 : plus de nouvelle demande',
   cond:['À la place, la Région lance le prêt RENO-BOOST en janvier 2027','Toujours possibles : TVA à 6 %, conseils gratuits de Homegrade (1810)'],
   url:'https://environnement.brussels/citoyen/services-et-demandes/primes-et-aides-financieres/les-primes-renolution',
   vise:t=>PRM_ENER.test(norm(t.titre)),ok:()=>null,suiv:false},
  {k:'renoboost',r:'b',type:'pret',nom:'RENO-BOOST',
   montant:'Prêt à 0 % ou 2,5 % selon tes revenus, jusqu’à 60 000 €',
   cond:['0 % pour des revenus annuels sous 47 100 €, 2,5 % jusqu’à 76 407 € (+ 5 000 € par personne à charge)','D’abord pour les propriétaires qui habitent le logement','À rembourser en 10 ans, jusqu’à 20 ans pour les revenus modestes','Remplace le crédit Ecoreno. Les règles complètes sont annoncées pour début janvier 2027'],
   etapes:['Lire les conditions sur la page du Fonds du Logement','Demander au Fonds du Logement ce qu’il faut avant de signer un devis ou de commencer'],
   dv:'Vois avec le Fonds du Logement avant de signer le devis : les règles complètes sont annoncées pour début janvier 2027.',
   url:'https://fonds.brussels/fr/emprunter/credit-ecoreno-devient-reno-boost-en-janvier',
   vise:t=>PRM_ENER.test(norm(t.titre)),ok:f=>+f.rev===5?false:null},
  {k:'vbp_pac',r:'f',type:'prime',nom:'Mijn VerbouwPremie · pompe à chaleur',
   montant:'1 500 € (air-eau), 800 € (hybride), 450 € (chauffe-eau) pour les revenus moyens et élevés, au plus 20 à 25 % de la facture. Plus pour les revenus modestes',
   cond:['Revenus modestes : 4 500 à 6 000 € (air-eau), 3 000 à 4 000 € (hybride), 1 050 à 1 200 € (chauffe-eau), au plus 35 à 50 % de la facture','Revenus moyens et élevés : jusqu’au 31 décembre 2027','Posée par un entrepreneur','Demande après la facture finale, sur le VerbouwLoket'],
   etapes:['Garder la facture finale','Introduire la demande sur le VerbouwLoket'],
   url:'https://www.vlaanderen.be/bouwen-wonen-en-energie/bouwen-en-verbouwen/premies-voor-renovatie/mijn-verbouwpremie/mijn-verbouwpremie-voor-warmtepomp',
   vise:t=>PRM_PAC.test(norm(t.titre)),ok:f=>f.occ==='loc'?false:null},
  {k:'vbp',r:'f',type:'prime',nom:'Mijn VerbouwPremie · toit, murs, châssis',
   montant:'35 ou 50 % de la facture, avec un plafond par type de travaux, seulement pour les revenus modestes',
   cond:['Revenus jusqu’à 45 200 € (seul) ou 63 260 € (en couple), + 4 620 € par personne à charge en plus','Au-dessus : plus de prime pour ces travaux (voir Mijn VerbouwLening)','Bâtiment raccordé à l’électricité avant 2006','Travaux faits par un entrepreneur','Demande après la facture finale, sur le VerbouwLoket'],
   etapes:['Garder la facture finale','Introduire la demande sur le VerbouwLoket'],
   url:'https://www.vlaanderen.be/bouwen-wonen-en-energie/bouwen-en-verbouwen/premies-voor-renovatie/mijn-verbouwpremie/wijzigingen-mijn-verbouwpremie-vanaf-2026',
   vise:t=>{const s=norm(t.titre);return PRM_ENER.test(s)&&!PRM_PAC.test(s)},ok:f=>f.occ==='loc'||f.an==='n'?false:null},
  {k:'vbl',r:'f',type:'pret',avant:true,nom:'Mijn VerbouwLening',
   montant:'Prêt de 0 à 1,5 % selon tes revenus, de 4 000 à 60 000 €',
   cond:['Revenus jusqu’à 57 510 € (seul) ou 82 170 € (en couple), + 4 620 € par personne à charge en plus','Pas d’autre logement en pleine propriété','Bâtiment raccordé à l’électricité avant 2006 (plus récent accepté pour une pompe à chaleur ou des panneaux solaires, sous conditions)','Taux revus au printemps 2027','Pas pour l’intérieur ni le sanitaire'],
   etapes:['Demander le prêt sur base des devis, avant de les signer','Attendre l’accord avant de commencer'],dv:'Demande le prêt avant de signer le devis.',
   url:'https://www.vlaanderen.be/nl/lenen-voor-een-woning/mijn-verbouwlening',
   vise:t=>PRM_ENER.test(norm(t.titre)),ok:(f,t)=>f.an==='n'&&!PRM_PAC.test(norm(t.titre))&&!/solaire|photovolt/.test(norm(t.titre))?false:null}];
/* Garde-fous : des rappels « à vérifier », jamais un avis juridique */
const PRM_GF=[
  {k:'permis',re:/facade|agrandi|veranda|extension|lucarne|velux|fenetre de toit|carport|annexe|rehausse|abri de jardin|(changer|refaire|remplacer).*(toiture|toit)/,
   t:'Changer la façade, le volume ou l’aspect extérieur demande souvent un <b>permis d’urbanisme</b>. Renseigne-toi auprès du service urbanisme de ta commune avant de commander.',p:'Appeler le service urbanisme de la commune',h:.5},
  {k:'porteur',re:/abattre|demolir.*mur|casser.*mur|ouvrir.*mur|ouverture dans|mur porteur|tremie|baie/,
   t:'Si le mur est porteur, il faut un <b>architecte ou un ingénieur</b> (et souvent un permis). Ne casse rien avant.',p:'Faire vérifier si le mur est porteur',h:1},
  {k:'elec',re:/tableau electrique|installation electrique|refaire l.?electricite|electricite complete|nouveau circuit/,
   t:'Une installation électrique neuve ou largement refaite doit être <b>contrôlée par un organisme agréé</b> (règlement RGIE) avant d’être utilisée.',p:'Faire contrôler l’installation électrique',h:1},
  {k:'amiante',re:/demol|arracher|enlever|retirer|decaper|poncer|ondule|eternit|dalles?|faux.?plafond|toiture|toit|conduit/,an:true,
   t:'Maison d’avant 2001 : certains matériaux peuvent contenir de l’<b>amiante</b> (plaques ondulées, dalles de sol, colles, conduits). Fais-les vérifier avant de casser ou de poncer.',p:'Faire vérifier la présence d’amiante',h:1},
  {k:'gaz',re:/\bgaz\b|chaudiere/,t:'Le raccordement et l’entretien d’un appareil au gaz se font par un <b>technicien agréé</b>.'}];
const prmFoyer=()=>(maisonReg&&maisonReg.foyer)||{};
function prmRegion(cp){const n=+String(cp||'').trim();if(!(n>=1000&&n<=9999))return'';
  return n<1300?'b':n<1500?'w':n<4000?'f':n<8000?'w':'f'}
const PRM_CP={1000:'Bruxelles',4000:'Liège',5000:'Namur',6000:'Charleroi',7000:'Mons',1300:'Wavre',6700:'Arlon',2000:'Anvers',9000:'Gand',8000:'Bruges',3000:'Louvain',3500:'Hasselt'};
const prmLieu=cp=>{const r=prmRegion(cp);return r?(PRM_CP[+cp]?PRM_CP[+cp]+', ':'')+PRM_REG[r]:''};
const prmIsT=t=>t&&t.cat!=='Achat';
/* les aides qui visent cette tâche dans la région du foyer (sans région : seulement le fédéral) */
function prmPour(t){if(!prmIsT(t))return[];const f=prmFoyer(),r=prmRegion(f.cp);
  return PRM_CAT.filter(c=>(c.r==='be'||c.r===r)&&c.vise(t)).map(c=>({c,ok:c.ok(f,t)})).filter(x=>x.ok!==false||(t.prm&&t.prm[x.c.k]))}
function prmGarde(t){if(!prmIsT(t)||t.fait)return[];const s=norm(t.titre),f=prmFoyer();
  return PRM_GF.filter(g=>g.re.test(s)&&(!g.an||f.an==='a1960'||f.an==='a2000'))}
const prmSuivi=t=>t&&t.prm&&typeof t.prm==='object'?t.prm:{};
const PRM_ST={suivie:'à demander',demandee:'demandée',accordee:'accordée',recue:'reçue'};
const PRM_NEXT={suivie:['demandee','C’est demandé'],demandee:['accordee','C’est accordé'],accordee:['recue','C’est reçu']};
/* pour calculs.js : la tâche attend-elle l'accord d'une aide à demander avant les travaux ? */
function prmAttend(t){if(!PRIMES_ON||!t.prm)return null;const S=prmSuivi(t);
  for(const k in S){const c=PRM_CAT.find(x=>x.k===k);if(c&&c.avant&&(S[k].st==='suivie'||S[k].st==='demandee'))return c}return null}
const prmSrc=c=>`<a class="prmsrc" href="${esc(c.url)}" target="_blank" rel="noopener">↗ Page officielle · infos du ${fmtJ(c.maj||PRM_INFOS).replace(/^\S+ /,'')}</a>`;
/* la liste repliée des sites officiels de la région (fiche d'une tâche et page Budget) */
function prmOff(){const r=prmRegion(prmFoyer().cp),L=PRM_OFF[r];if(!L)return'';
  return`<details class="prmoff"><summary>Sites officiels · ${PRM_REG[r]}</summary><ul>${L.map(([n,d,u])=>`<li><a class="prmsrc" href="${esc(u)}" target="_blank" rel="noopener">↗ ${esc(n)}</a> <span>${esc(d)}</span></li>`).join('')}</ul><p class="hint">Une publicité pour une prime peut mener à une entreprise privée, pas à la Région.</p></details>`}
function prmCarte(t,x){const c=x.c,s=prmSuivi(t)[c.k],tg=c.type==='info'?'info':c.type;
  return`<div class="prmc${s?' suivie':''}" data-prmk="${c.k}"><div class="prmt"><b>${esc(c.nom)}</b><span class="prmtag ${tg}">${PRM_TYPE[c.type]} · ${PRM_REG[c.r]}</span></div>
    <div class="prmm">${esc(c.montant)}</div>
    <ul class="prmcond">${c.cond.map(z=>`<li>${esc(z)}</li>`).join('')}</ul>
    ${c.avant?`<div class="prmavant">⚠ À demander <u>avant</u> de commencer les travaux</div>`:''}
    ${typeof dvAide==='function'?dvAide(t,c,s&&s.st):''}
    ${x.ok===null&&c.type!=='info'?`<div class="prmq">Ça dépend de ton profil : vérifie les conditions.</div>`:''}
    ${prmSrc(c)}
    ${c.suiv===false||!canWrite?'':s?`<div class="prmst"><span class="prmstl ${s.st}">${PRM_ST[s.st]||s.st}${s.d?' · '+fmtJ(s.d):''}</span>${PRM_NEXT[s.st]?`<button type="button" class="pri" data-prmnext="${c.k}">${PRM_NEXT[s.st][1]}</button>`:''}<button type="button" class="lk" data-prmstop="${c.k}">ne plus suivre</button></div>`
      :`<div class="prmst"><button type="button" class="pri" data-prmsuiv="${c.k}">Je la demande</button></div>`}</div>`}
/* le bloc de la fiche d'une tâche (#fPrm) */
function prmFiche(t){if(!PRIMES_ON||!prmIsT(t))return'';const L=prmPour(t),G=prmGarde(t),f=prmFoyer(),r=prmRegion(f.cp);let b='';
  const fin=t.fait&&!L.some(x=>prmSuivi(t)[x.c.k]);
  if(G.length)b+=`<div class="prmgf"><div class="prmh">À vérifier avant de commencer</div><ul>${G.map(g=>`<li>${g.t}${g.k==='amiante'&&r==='f'?' En Flandre, une attestation amiante est aussi obligatoire pour vendre.':''}</li>`).join('')}</ul><p class="hint">Un rappel, pas un avis juridique.</p></div>`;
  if(fin)return b;
  if(L.length){const n=L.filter(x=>x.c.type!=='info').length;
    b+=`<div class="prmh">${n?`Aides possibles (${n})`:'Aides'}${r?` <small>${esc(prmLieu(f.cp))}</small>`:''}</div>`+L.map(x=>prmCarte(t,x)).join('')}
  if(!r&&(L.length||PRM_ENER.test(norm(t.titre))))b+=`<div class="prmnof">Dis à HomeSoon où est ta maison pour voir les aides de ta région. <button type="button" class="lk" data-prmfoyer>Mon profil</button></div>`;
  if(L.length||PRM_ENER.test(norm(t.titre)))b+=`${prmOff()}${r?`<div class="prmprof">Profil : ${esc(prmLieu(f.cp))} · <button type="button" class="lk" data-prmfoyer>changer</button></div>`:''}<button type="button" class="prmask" data-prmask="${esc(t.id)}">${mascot('content',false)}<span>Une aide pour ça ? <b>Demander à SoonAi</b></span></button>
    <p class="hint">Trouvé par HomeSoon d’après ta région, sans IA. Pense aussi aux primes de ta commune : SoonAi peut t’aider à les chercher.</p>`;
  return b}
function prmDraw(t){const el=$('fPrm');if(!el)return;const h=t?prmFiche(t):'';el.hidden=!h;el.innerHTML=h;el.dataset.tid=t?t.id:''}
/* le bloc « Aides demandées » de la page Budget (#kAides) */
function prmBudget(){const el=$('kAides');if(!el)return;if(!PRIMES_ON){el.hidden=true;return}
  const L=[];for(const t of tasks)for(const [k,s] of Object.entries(prmSuivi(t))){const c=PRM_CAT.find(x=>x.k===k);if(c)L.push({t,c,s})}
  const off=prmOff();el.hidden=!L.length&&!off;if(!L.length){el.innerHTML=off?`<div class="h3">Aides et primes</div>${off}`:'';return}
  const o={suivie:0,demandee:1,accordee:2,recue:3};L.sort((a,b)=>(o[a.s.st]??9)-(o[b.s.st]??9));
  const nA=L.filter(x=>x.s.st==='suivie').length;
  el.innerHTML=`<div class="h3">Aides et primes <small class="h3s">${L.length} suivie${L.length>1?'s':''}${nA?`, dont ${nA} à demander`:''}</small></div>`+L.map(({t,c,s})=>{
    const E=['suivie','demandee','accordee','recue'],i=E.indexOf(s.st),bl=c.avant&&i<2;
    return`<div class="prmrow"><div class="prmt"><b>${esc(c.nom)}</b><span class="prmstl ${s.st}">${PRM_ST[s.st]}</span></div>
      <div class="prmm">pour « <button type="button" class="lk" data-ed="${esc(t.id)}">${esc(t.titre)}</button> » · ${esc(t.piece||'')}</div>
      <ol class="prmtl">${['À demander','Demandée','Accordée','Reçue'].map((n,j)=>`<li class="${j<i?'d':j===i?'n':''}">${n}</li>`).join('')}</ol>
      ${bl?`<div class="prmbl">${ic('lock')}« ${esc(t.titre)} » attend l’accord pour entrer dans le planning</div>`:''}
      ${typeof dvAide==='function'?dvAide(t,c,s.st):''}
      ${canWrite&&PRM_NEXT[s.st]?`<div class="prmst"><button type="button" class="pri" data-prmnext="${c.k}" data-tid="${esc(t.id)}">${PRM_NEXT[s.st][1]}</button></div>`:''}</div>`}).join('')+off}
/* enregistrer le suivi sur la tâche (annulable) */
function prmSet(tid,k,st){const t=all.find(x=>x.id===tid);if(!t||!canWrite)return;const c=PRM_CAT.find(x=>x.k===k);if(!c)return;
  const P={...prmSuivi(t)};if(st)P[k]={st,d:today()};else delete P[k];
  const msg=!st?`Plus suivie : ${c.nom}`:st==='suivie'?(c.avant?`${c.nom} : à demander. « ${t.titre} » attend l’accord avant d’entrer dans le planning.`:`${c.nom} : à demander`):`${c.nom} : ${PRM_ST[st]}`;
  change(t,{prm:Object.keys(P).length?P:null},msg)}
/* profil du foyer */
function prmFoyerOpen(){if(!canWrite)return;const f=prmFoyer();$('pfCp').value=f.cp||'';prmLieuMaj();
  const pills=(id,L,v)=>{$(id).innerHTML=L.map(([k,n])=>`<button type="button" data-v="${k}" class="${String(v)===k?'on':''}">${esc(n)}</button>`).join('')};
  pills('pfOcc',PRM_OCC,f.occ);pills('pfAn',PRM_AN,f.an);pills('pfRev',PRM_REV,f.rev===undefined?'':f.rev);$('prmFoyerDlg').showModal()}
function prmLieuMaj(){const l=prmLieu($('pfCp').value);$('pfLieu').textContent=l||($('pfCp').value.trim()?'code postal belge à 4 chiffres':'')}
$('pfCp').addEventListener('input',prmLieuMaj);
for(const id of['pfOcc','pfAn','pfRev'])$(id).addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;const on=!b.classList.contains('on');$(id).querySelectorAll('button').forEach(x=>x.classList.remove('on'));if(on)b.classList.add('on')});
$('pfCancel').addEventListener('click',()=>$('prmFoyerDlg').close());
$('prmFoyerFrm').addEventListener('submit',async e=>{e.preventDefault();const v=id=>{const b=$(id).querySelector('.on');return b?b.dataset.v:''};
  const cp=$('pfCp').value.trim().slice(0,4),f={};if(prmRegion(cp))f.cp=cp;if(v('pfOcc'))f.occ=v('pfOcc');if(v('pfAn'))f.an=v('pfAn');if(v('pfRev')!=='')f.rev=+v('pfRev');
  $('prmFoyerDlg').close();const prev=maisonReg,d={...(maisonReg||{}),foyer:f};maisonReg=d;render();prmDraw(all.find(x=>x.id===$('fPrm').dataset.tid));
  if(await save('reglages','maison',d))toast('Profil enregistré : les aides sont triées pour ta maison',async()=>{maisonReg=prev;render();await save('reglages','maison',prev||{})});else{maisonReg=prev;render()}});
/* SoonAi : une question préparée, avec les fiches du catalogue dans son contexte (aiCtx → aides) */
let prmAskT=null,prmSansGo=''; /* la question vient de la fiche de la tâche : SoonAi reste ouvert au lieu d'y ramener */
function prmAsk(tid){const t=all.find(x=>x.id===tid);if(!t||!canWrite)return;prmAskT=t.id;if($('dlg').open)$('dlg').close();openAI();
  const q=`Une aide ou une prime pour « ${t.titre} » ?`;prmSansGo=q;aiSend(q);prmAskT=null}
function prmCtx(){if(!PRIMES_ON)return undefined;const f=prmFoyer(),r=prmRegion(f.cp),t=prmAskT&&all.find(x=>x.id===prmAskT);
  const fiche=c=>({nom:c.nom,niveau:PRM_REG[c.r],type:PRM_TYPE[c.type],montant:c.montant,conditions:c.cond,a_demander_avant_les_travaux:!!c.avant,demarches:c.etapes||[],source:c.url});
  const suivies=[];for(const x of tasks)for(const [k,s] of Object.entries(prmSuivi(x))){const c=PRM_CAT.find(y=>y.k===k);if(c)suivies.push({tache_id:x.id,aide:c.nom,statut:PRM_ST[s.st]||s.st})}
  return{consigne:`Catalogue d'aides de HomeSoon, infos du ${PRM_INFOS}. Appuie-toi uniquement sur ces fiches : n'invente ni montant ni condition, et cite la page officielle. Pour savoir où se renseigner ou demander, donne les sites de sites_officiels, jamais un site commercial. Les primes communales ne sont pas dans le catalogue : dis de vérifier sur le site de la commune. Si une aide se demande avant les travaux, propose les démarches comme nouvelles tâches dans la même pièce, avant la tâche, et rappelle que la tâche attend l'accord (bouton « Je la demande » dans sa fiche). Reste prudent : ce n'est pas un avis juridique ni financier.`,
    sites_officiels:(PRM_OFF[r]||[]).map(([nom,pour,adresse])=>({nom,pour,adresse})),
    region:r?PRM_REG[r]:'inconnue (le foyer n’a pas encore donné son code postal)',profil:{proprietaire_occupant:f.occ==='proprio',annees:(PRM_AN.find(a=>a[0]===f.an)||[])[1]||'',revenus:(PRM_REV.find(a=>a[0]===String(f.rev))||[])[1]||''},
    pour_la_tache:t?{tache_id:t.id,titre:t.titre,piece:t.piece,artisan:!!t.art,...(typeof dvL==='function'&&DEVIS_ON&&t.art&&dvL(t).length?{devis:dvL(t).map(q=>({date:q.d||'',prix:num(q.p),choisi:q===dvOk(t)}))}:{}),aides:prmPour(t).map(x=>fiche(x.c)),a_verifier:prmGarde(t).map(g=>g.t.replace(/<[^>]+>/g,''))}:null,
    aides_suivies:suivies}}
document.addEventListener('click',e=>{if(!PRIMES_ON)return;const b=e.target.closest('[data-prmsuiv],[data-prmnext],[data-prmstop],[data-prmfoyer],[data-prmask]');if(!b)return;
  const tid=b.dataset.tid||($('fPrm').contains(b)?$('fPrm').dataset.tid:'');
  if(b.dataset.prmask!==undefined){prmAsk(b.dataset.prmask);return}
  if(b.dataset.prmfoyer!==undefined){prmFoyerOpen();return}
  const t=all.find(x=>x.id===tid);if(!t)return;
  if(b.dataset.prmsuiv)prmSet(t.id,b.dataset.prmsuiv,'suivie');
  else if(b.dataset.prmnext){const s=prmSuivi(t)[b.dataset.prmnext];if(s&&PRM_NEXT[s.st])prmSet(t.id,b.dataset.prmnext,PRM_NEXT[s.st][0])}
  else if(b.dataset.prmstop)prmSet(t.id,b.dataset.prmstop,null);
  if($('dlg').open)setTimeout(()=>{const x=all.find(y=>y.id===t.id);if(!x)return;$('fCtx').innerHTML=ctxHTML(x);prmDraw(x)},0)});
