/* ---------- Où se trouve quoi dans HomeSoon (les repères de SoonAi) ----------
   La liste des fonctions et l'endroit où elles sont. Elle sert deux fois :
   - envoyée à SoonAi avec chaque question (repCtx, dans aiCtx) : il sait dire où est une fonction, et n'en invente pas ;
   - quand on demande « où est… ? », « comment je fais pour… ? », HomeSoon ouvre l'écran et entoure l'endroit (repGo, appelé par aiGo).
   Une ligne : k clé · n nom affiché · ou le chemin, avec les mots exacts de l'écran · m mots de la question (sans accents)
   · h écran · s ce qu'on entoure · on:()=>false tant que la fonction n'est pas en service (même interrupteur que la fonction)
   · va:q=>({h,piece,s}) quand l'endroit dépend du chantier · av:()=>{} à faire juste avant d'ouvrir.
   Nouvelle fonction ou bouton déplacé = une ligne à ajouter ou à corriger ici. */
const repPiece=q=>(rooms().find(r=>r.n&&aiHas(q,r.n))||{}).n||pieceOpen||(rooms()[0]||{}).n||'';
const repDans=s=>q=>({h:'#taches',piece:repPiece(q),s});
/* une tâche à montrer dans sa pièce : la première qui convient, en commençant par la pièce citée */
const repTache=(ok,q)=>{const p=rooms().find(r=>r.n&&aiHas(q,r.n)),l=tasks.filter(t=>t.cat!=='Achat'&&!t.fait&&ok(t)),t=(p&&l.find(x=>x.piece===p.n))||l[0];
  return t?{h:'#taches',piece:t.piece,s:`[data-ed="${t.id}"]`}:{h:'#taches',piece:p?p.n:''}};
const REP=[
 {k:'devispdf',n:'Faire lire un devis reçu par mail',on:()=>DVPDF_ON,ou:'Dans le mail, ouvrir le PDF › Partager › HomeSoon (il faut avoir installé HomeSoon sur le téléphone). Ou dans la fiche d’une tâche confiée à un artisan › bloc « Devis » › « Lire un devis (PDF ou photo) ».',m:/\bdevis\b.*\b(pdf|mail|e-mail|partager?|photo|lire)\b|\b(pdf|mail|e-mail|partager?|photo|lire)\b.*\bdevis\b/,va:q=>repTache(t=>t.art,q)},
 {k:'devis',n:'Comparer les devis',on:()=>DEVIS_ON,ou:'Onglet Pièces › ouvrir la pièce, puis la tâche confiée à un artisan (« Qui » sur « Un artisan ») › bloc « Devis » › « Ajouter un devis ». Dès deux devis, ils sont comparés, et celui qu’on choisit devient le prix prévu. Les devis pas encore choisis sont aussi dans l’onglet Budget (« Choisir un devis »).',
  m:/\bdevis\b/,va:q=>repTache(t=>t.art&&dvAttend(t),q).s?repTache(t=>t.art&&dvAttend(t),q):repTache(t=>t.art,q)},
 {k:'aides',n:'Aides et primes',on:()=>PRIMES_ON,ou:'Dans la fiche d’une tâche (onglet Pièces › la pièce › la tâche) : les aides possibles et « Je la demande ». Les aides suivies sont dans l’onglet Budget.',m:/\b(primes?|aides? (financieres?|de l.etat|regionales?)|subsides?|subventions?|renopack|mes aides|les aides)\b/,h:'#achats',s:'#kAides'},
 {k:'pluie',n:'Alerte pluie',on:()=>METEO_ON,ou:'Onglet Ma semaine : carte « Pluie prévue » et nuage dans le planning, seulement s’il va pleuvoir un jour où une tâche dehors est prévue. Dans la fiche d’une tâche, Plus d’options › « C’est dehors ».',m:/\b(pluie|meteo)\b/,h:'#bord',s:'#wPluie'},
 {k:'sechage',n:'Temps de séchage',on:()=>SECH_ON,ou:'Dans la fiche d’une tâche : ligne « Séchage », ou Plus d’options › « Laisser sécher après ». Ce qui sèche en ce moment est dans l’onglet Ma semaine, carte « Ça sèche ».',m:/\b(sechage|seche|secher)\b/,h:'#bord',s:'#wSech'},
 {k:'entretiens',n:'Entretiens de la maison',on:()=>ENT_ON,ou:'Mes chantiers › Ma maison › « Entretiens ».',m:/\bentretiens?\b/,h:'#maison',s:'[data-mtab="ent"]',av:()=>{mTab='ent'}},
 {k:'garanties',n:'Garanties',ou:'Mes chantiers › Ma maison › « Garanties ». La date se note dans la fiche d’un achat reçu ou d’un artisan : « Garanti jusqu’au ».',m:/\bgaranties?\b/,h:'#maison',s:'[data-mtab="gar"]',av:()=>{mTab='gar'}},
 {k:'pdf',n:'Exporter Ma maison en PDF',ou:'Mes chantiers › Ma maison › « Exporter en PDF » (récapitulatif pour l’assurance).',m:/\b(pdf|assurances?)\b/,h:'#maison',s:'#mPdf'},
 {k:'maison',n:'Ma maison (le carnet)',ou:'Mes chantiers › carte « Ma maison » : travaux faits, matériaux, artisans, photos et notes, pièce par pièce.',m:/\b(ma maison|carnet)\b/,h:'#maison'},
 {k:'plan',n:'Plan et mesures d’une pièce',ou:'Onglet Pièces › ouvrir la pièce › « Dessiner le plan » (ou « Plan de la pièce ») et « Noter juste ses mesures », en haut.',m:/\b(plans?|mesures?|dimensions?|surfaces?|metres? carres?|m2)\b/,va:repDans('.pmes')},
 {k:'absence',n:'Absences et congés',ou:'Mes chantiers › Tes Homies › « Une absence ? » (aussi dans l’onglet Réglages).',m:/\b(absences?|absente?|vacances|conges?)\b/,h:'#reglages',s:'[data-absence]'},
 {k:'foyer',n:'Inviter quelqu’un',on:()=>!!FOYER,ou:'Mes chantiers › Tes Homies › « Inviter », ou Mon compte (en haut à droite) › « Mon foyer ».',m:/\b(inviter|invite|invitations?|foyer|partager)\b/,h:'#accueil',s:'[data-foyer]'},
 {k:'homies',n:'Tes Homies et leurs heures',ou:'Mes chantiers › Tes Homies › « Leurs heures », ou onglet Réglages › « Régler tes Homies ».',m:/\b(homies?|heures|disponibilites?)\b/,h:'#reglages',s:'[data-homies]'},
 {k:'notifs',n:'Notifications du matin',ou:'Onglet Réglages › « Ton programme chaque matin » : activer, choisir l’heure et pour qui.',m:/\b(notifications?|notifs?|rappels?)\b/,h:'#reglages',s:'#notReg'},
 {k:'corbeille',n:'Corbeille',ou:'Onglet Réglages › « Corbeille » : ce qui a été supprimé ces 30 derniers jours, à remettre d’un clic.',m:/\b(corbeille|supprimee?s?|recuperer|restaurer)\b/,h:'#reglages',s:'#corbReg'},
 {k:'soonai',n:'Ce que SoonAi peut te proposer',ou:'Onglet Réglages › « Ce que SoonAi peut te proposer ».',m:/\b(autoriser|autorisations?|regler soonai|reglages? (de )?soonai)\b/,h:'#reglages',s:'.aireg'},
 {k:'etapes',n:'Ordre des pièces et des étapes',ou:'Onglet Réglages › « Réglages avancés » : noms et ordre des pièces, étapes du chantier.',m:/\b(etapes?|ordre des pieces|renommer (une|la|ma) piece|reglages avances)\b/,h:'#reglages',s:'#regAv',av:()=>{$('regAv').open=true}},
 {k:'argent',n:'L’argent du chantier',ou:'Onglet Réglages › Le chantier › « L’argent » : plafond, marge pour les imprévus, argent disponible, rentrées par mois.',m:/\b(plafond (de|du) budget|marge|imprevus|rentrees?|argent)\b/,h:'#reglages',s:'#sFrm .fs'},
 {k:'planning',n:'Planning',ou:COACH_ON?'Onglet Ma semaine, tout en bas › « Voir le planning » : date de fin, jour par jour ou tableau. Dans le tableau, on déplace une tâche en la glissant.':'Onglet Ma semaine › « Planning ». On déplace une tâche en la glissant.',m:/\b(planning|calendrier|agenda)\b/,h:COACH_ON?'#planning':'#bord',s:COACH_ON?'#coPlanT .bcard':'#pCard'},
 {k:'csv',n:'Exporter en CSV',ou:'Mon compte (en haut à droite) › « Exporter (CSV) ».',m:/\b(csv|excel|exporter|sauvegarde)\b/,s:'#bExport',cpt:1},
 {k:'compte',n:'Mon compte',ou:'Mon compte (en haut à droite) : changer de mot de passe, se déconnecter, supprimer le compte.',m:/\b(mot de passe|deconnecter|deconnexion|mon compte)\b/,s:'#acct .menu',cpt:1},
 {k:'photos',n:'Photos des travaux',ou:'Dans la fiche d’une tâche ou d’un achat déjà créé (onglet Pièces › la pièce › la tâche) › bloc « Photos » › « Ajouter une photo ».',m:/\bphotos?\b/,va:q=>repTache(()=>true,q)},
 {k:'newroom',n:'Ajouter une pièce',ou:'Onglet Pièces › « + Ajouter une pièce », avec une liste de tâches toute prête.',m:/\b(ajouter|creer|nouvelle|rajouter) (une |ma |de )?(nouvelle )?pieces?\b/,va:()=>({h:'#taches',piece:'',s:'[data-newroom]'})},
 {k:'achats',n:'Liste d’achats et prix',ou:'Onglet Budget › « Liste d’achats » : statut (à acheter, commandé, reçu), par pièce ou par magasin. Toucher un des montants en haut permet de mettre les prix à jour. Une fourniture s’ajoute dans la fiche de sa tâche, ligne « À acheter ».',m:/\b(liste (d.|des )?(achats|courses)|mettre (a jour )?les prix|achats?|fournitures?)\b/,h:'#achats',s:'#shop'}
];
const repL=()=>REP.filter(r=>!r.on||r.on());
const repCtx=()=>({consigne:'Les fonctions de HomeSoon et où elles se trouvent. Si on te demande où est une fonction ou comment faire quelque chose dans HomeSoon, réponds avec le chemin de cette liste, en une ou deux phrases, avec les mots exacts des boutons. HomeSoon ouvre ensuite l’écran lui-même : ne dis jamais que tu ne peux pas naviguer. Si la fonction n’est pas dans la liste, dis simplement que HomeSoon ne la propose pas pour l’instant, sans inventer d’endroit.',
  onglets_du_chantier:['SoonAi','Ma semaine','Pièces','Budget','Réglages'],liste:repL().map(r=>({nom:r.n,ou:r.ou}))});
/* « Où est… », « comment je fais pour… », « je ne trouve pas… » : on cherche un endroit, pas un conseil de travaux.
   « Où en est la cuisine ? » parle de l'avancement ; « comment poser du carrelage ? » d'un geste : ni l'un ni l'autre. */
const REP_Q=/(^|[^a-z])ou (se |est|sont|c.est|puis|peu|je |on |il y a|faut|dois|trouve|voir|vois|note|change|regle|ajoute|active|exporte)|c.est ou([^a-z]|$)|comment (je|j.|on|puis|peut|faire pour|acceder|activer|ajouter|changer|comparer|exporter|inviter|noter|ouvrir|regler|retrouver|trouver|utiliser|voir)|(trouve|vois|retrouve) (pas|plus)|(existe|y a)([ -]t)?[ -]il/;
function repGo(Q){const seul=Q.trim().split(/\s+/).length<=4&&!/combien|quand|pourquoi/.test(Q);
  if(!REP_Q.test(Q)&&!(seul&&/^(le |la |les |un |une |mon |ma |mes )?(comparateur|corbeille|notifications?|planning|entretiens?|garanties?|absences?)/.test(Q.trim())))return null;
  const r=repL().find(x=>x.m.test(Q));return r?{k:'ecran',id:r.k,lbl:r.n,q:Q}:null}
/* ouvrir l'endroit : écran, pièce, et ce qu'il faut entourer (comme aiGoOpen, avec « ← Revenir ») */
function repOpen(g,a){const r=repL().find(x=>x.k===g.id);if(!r)return;const v=r.va?r.va(g.q||''):{h:r.h,s:r.s},h=v.h||location.hash||'#soonai';
  if(!aiBack||aiBack.done)aiBack={hash:location.hash||'#soonai',piece:pieceOpen,moved:location.hash!==h};
  if(!$('aiDlg').hidden){$('aiDlg').hidden=true;document.body.classList.remove('aiopen')}
  if(a)a.ouvert=g.lbl;if(v.piece!==undefined)pieceOpen=v.piece;if(r.av)r.av();
  if(location.hash===h){render();scrollTo(0,0)}else{aiNav=true;location.hash=h}
  setTimeout(()=>{for(const o of document.querySelectorAll('.aihl'))o.classList.remove('aihl');if(r.cpt)$('acct').open=true;
    let el=v.s?[...document.querySelectorAll(v.s)].find(e=>e.offsetParent):null;if(el&&el.dataset.ed)el=el.closest('.lr')||el;
    if(el){el.classList.add('aihl');if(!r.cpt)el.scrollIntoView({block:'center',behavior:'smooth'})}
    aiPeek(a,g,!!el)},280)}
