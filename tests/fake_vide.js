try{localStorage.setItem('hs_intro_off','1')}catch(e){}
const DATA=[];
window.W=[];
const q={select:async()=>({data:DATA,error:null}),upsert:async(r)=>{W.push(r);for(const x of[].concat(r)){const i=DATA.findIndex(d=>d.collection===x.collection&&d.id===x.id);if(i>=0)DATA[i]=x;else DATA.push(x)}return{error:null}},delete(){return{match:async(m)=>{const i=DATA.findIndex(d=>d.collection===m.collection&&d.id===m.id);if(i>=0)DATA.splice(i,1);return{error:null}}}}};
window.AI=[];window.supabase={createClient:()=>({from:()=>q,functions:{invoke:async(n,o)=>{AI.push(o.body);return window.FAKE_ASSIST?{data:window.FAKE_ASSIST(o.body),error:null}:{data:null,error:{message:'not found',context:{status:404}}}}},channel:()=>({on(){return this},subscribe(){}}),
 auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:{email:'nouveau@exemple.be'}}})}})};
