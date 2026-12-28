try{localStorage.setItem('hs_intro_off','1')}catch(e){}
const T=(id,piece,po,titre,cat,min,max,qui,ordre,extra)=>({collection:'tasks',id,data:{projet:'p1',piece,pieceOrdre:po,titre,cat,min,max,qui,ordre,fait:false,...(extra||{})}});
const DATA=[
 {collection:'projets',id:'p1',data:{nom:'Maison',ordre:1,archive:false}},
 {collection:'projets',id:'p2',data:{nom:'Garage',ordre:2,archive:false}},
 {collection:'tasks',id:'z1',data:{projet:'p2',piece:'Garage',pieceOrdre:1,titre:'Isoler le garage',cat:'Isolation',min:10,max:10,qui:'Marc',ordre:1}},
 {collection:'reglages',id:'dispo',data:{personnes:[{nom:'Alex',h:[2,2,2,2,2,3,6]},{nom:'Noa',h:[2,2,2,2,2,6,6]}],exc:[]}},
 T('a','Cuisine',1,'Poser les plinthes','Menuiserie',1,1,'Alex',1),
 T('b','Cuisine',1,'Poser les finitions autour du monolithe','Finition',3,3,'Noa',2),
 T('c','Cuisine',1,'Installer la porte','Menuiserie',4,4,'',3,{attend:'ach1'}),
 T('d','Salon',2,'Installer les appuis de fenêtre','Menuiserie',3,3,'Noa',1),
 T('e','Salon',2,'Monter et installer le mobilier','Mobilier',2,2,'Alex',2),
 T('f','Entrée',3,'Fabriquer les plinthes en carrelage','Carrelage',3,3,'Alex',1),
 T('g','Entrée',3,'Poser les plinthes en carrelage','Carrelage',4,4,'',2),
 T('h','Entrée',3,'Joints','Carrelage',6,10,'',3),
 T('i','Salon',2,'Peinture plafond','Peinture',8,12,'',3,{attend:'ach2'}),
 T('ach2','Salon',2,'Pots de peinture','Achat',0,0,'',2.8,{sa:'commande',liv:'2026-12-09',pe:120}),
 T('k','Salon',2,'Poncer le parquet','Sols',0,0,'',4),
 T('l','Entrée',3,'Peindre la porte','Peinture',0,0,'',4),
 T('ach1','Cuisine',1,'Acheter la porte','Achat',1,1,'',2.5),
 T('h1','Cuisine',1,'Vieux 1','Menuiserie',2,2,'Alex',0,{fait:true,faitLe:'2026-11-22'}),
 T('h2','Salon',2,'Vieux 2','Peinture',4,4,'Noa',0,{fait:true,faitLe:'2026-11-28'}),
 T('h3','Salon',2,'Vieux 3','Peinture',6,6,'Noa',0,{fait:true,faitLe:'2026-12-01'}),
 T('j','Cuisine',1,'Nettoyage','Finitions',1,1,'Alex',0,{fait:true,faitLe:'2026-12-05'}),
];
DATA.push(...(window.FAKE_EXTRA||[])); /* données en plus pour un test (add_init_script) */
window.W=[];const q={select(){let p=Promise.resolve({data:DATA,error:null});const c={eq(k,v){window.EQ=[k,v];return c},order(){return c},limit(){return c},range(a,b){window.RANGES=(window.RANGES||0)+1;p=Promise.resolve({data:DATA.slice(a,b+1),error:null});return c},then:(a,b)=>p.then(a,b)};return c},upsert(r){const p=(async()=>{if(window.FAKE_FAIL)return{error:{message:'Failed to fetch'}};W.push(r);return{data:[].concat(r).map(x=>({collection:x.collection,id:x.id,updated_at:window.FAKE_VER||null})),error:null}})();p.select=()=>p;return p},
 update(r){let m={};const c={match(x){m={...m,...x};return c},eq(k,v){m[k]=v;return c},select(){return c},then:(a,b)=>(async()=>{if(window.FAKE_FAIL)return{error:{message:'Failed to fetch'}};
   if(window.FAKE_CONFLIT&&window.FAKE_CONFLIT.includes(m.id)){(window.CONFLITS=window.CONFLITS||[]).push(m.id);return{data:[],error:null}}
   W.push({...m,...r,_vu:m.updated_at});return{data:[{collection:m.collection,id:m.id,updated_at:window.FAKE_VER||null}],error:null}})().then(a,b)};return c},delete(){return{match:async(m)=>{if(window.FAKE_FAIL)return{error:{message:'Failed to fetch'}};(window.DEL=window.DEL||[]).push(m);return{error:null}}}}};
window.AI=[];window.supabase={createClient:()=>({storage:{from:()=>({upload:async(p,b)=>{(window.UP=window.UP||[]).push([p,b&&b.type]);return{error:null}},createSignedUrls:async ps=>({data:ps.map(p=>({path:p,signedUrl:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 4 3%22%3E%3Crect width=%224%22 height=%223%22 fill=%22%23b98%22/%3E%3C/svg%3E'})),error:null}),remove:async ps=>{(window.RM=window.RM||[]).push(...ps);return{error:null}},list:async p=>({data:(window.FAKE_LS||{})[p]||[],error:null})})},from:t=>(t==='corbeille'||t==='invitations')?{select(){const c={eq(){return c},order(){return c},limit(){return c},then:(a,b)=>Promise.resolve({data:(t==='corbeille'?window.FAKE_CORB:window.FAKE_INV)||[],error:null}).then(a,b)};return c},delete(){const m={};const c={eq(k,v){m[k]=v;return c},then:(a,b)=>{(window.RPC=window.RPC||[]).push(['delete_'+t,m]);return Promise.resolve({error:null}).then(a,b)}};return c}}:t==='erreurs'?{insert:async r=>{(window.ERR=window.ERR||[]).push(r);return{error:null}}}:(t==='rappels'||t==='abonnements')?{upsert:async(r,o)=>{(window.RAP=window.RAP||[]).push([t,r]);return{error:null}},update(r){return{eq:(k,v)=>{(window.RAP=window.RAP||[]).push([t,'update',r]);const p=Promise.resolve({error:null});return{select:async()=>({data:window.FAKE_PERDU?[]:[{endpoint:v}],error:null}),then:(a,b)=>p.then(a,b)}}}},delete(){return{eq:async()=>{(window.RAP=window.RAP||[]).push([t,'delete']);return{error:null}}}}}:t==='membres'?{select(){const r=window.FAKE_FOYER?{data:[window.FAKE_FOYER],error:null}:{data:null,error:{message:'relation "public.membres" does not exist'}};let rr=r;const c={eq(){rr={data:window.FAKE_MEMBRES||[{user_id:'moi'}],error:null};return c},order(){return c},limit(){return c},then:(a,b)=>Promise.resolve(rr).then(a,b)};return c}}:q,rpc:async(n,a)=>{(window.RPC=window.RPC||[]).push([n,a]);return window.FAKE_RPC&&window.FAKE_RPC[n]?{data:window.FAKE_RPC[n](a),error:null}:{error:null}},functions:{invoke:async(n,o)=>{AI.push(o.body);const fe=window.FAKE_ASSIST_ERR;if(fe)return{data:null,error:{message:'Edge Function returned a non-2xx status code',context:{status:fe.status,json:async()=>({error:fe.error})}}};return window.FAKE_ASSIST?{data:window.FAKE_ASSIST(o.body),error:null}:{data:null,error:{message:'not found',context:{status:404}}}}},channel:()=>({on(){return this},subscribe(){}}),
 auth:{updateUser:async o=>{window.UPD=o;return{data:{},error:null}},signUp:async o=>{window.SIGNUP=o;return{data:{user:{identities:[{}]},session:null},error:null}},onAuthStateChange(){},getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:{email:'alex@exemple.be'}}})}})};
