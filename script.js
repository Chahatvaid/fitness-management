const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const today=day(0);
let DB,me=null,view='dash',F={q:'',st:'',m:''};const tries={};
const ROLES=[['member','Member'],['staff','Staff'],['admin','Admin']];
const US=[['active','Active'],['pending','Pending'],['frozen','Frozen'],['expired','Expired']];
const CS=[['scheduled','Scheduled'],['completed','Completed'],['cancelled','Cancelled']];
const PS=[['active','Active'],['paused','Paused'],['completed','Completed']];
const MP=[['Basic','Basic'],['Standard','Standard'],['Premium','Premium']];
const isAdmin=()=>me?.role==='admin',isStaff=()=>me&&(me.role==='staff'||me.role==='admin');
const U=id=>DB.users.find(u=>u.id===id);const nm=id=>U(id)?.name||'Removed';
const save=()=>{try{localStorage.setItem('fc_db',JSON.stringify(DB))}catch(e){}};
async function hash(p,s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s+p));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function mk(name,email,pw,role,st,extra){const salt=uid()+uid();return{id:uid(),name,email:email.toLowerCase(),salt,hash:await hash(pw,salt),role,status:st,plan:'Basic',phone:'',goal:'',expires:'',joined:today,...extra}}
async function init(){
 try{DB=JSON.parse(localStorage.getItem('fc_db'))}catch(e){}
 if(!DB||!DB.users){
  const a=await mk('Alex Admin','admin@gym.com','Admin@123','admin','active'),s=await mk('Sam Staff','staff@gym.com','Staff@123','staff','active'),m=await mk('Dana Member','member@gym.com','Member@123','member','active',{plan:'Premium',goal:'Lose 5 kg and run a 10K',expires:day(10)});
  DB={users:[a,s,m],
   classes:[{id:uid(),title:'Morning HIIT',trainer:s.name,date:day(1),time:'07:00',cap:12,booked:[m.id],status:'scheduled'},{id:uid(),title:'Yoga Flow',trainer:s.name,date:day(2),time:'18:30',cap:2,booked:[],status:'scheduled'},{id:uid(),title:'Strength Basics',trainer:s.name,date:day(-3),time:'09:00',cap:10,booked:[m.id],status:'completed'}],
   plans:[{id:uid(),memberId:m.id,title:'4-week fat loss',status:'active',exercises:'Mon: Upper body\nWed: HIIT + core\nFri: Lower body\nSun: 5 km easy run',by:s.name}],
   progress:[-21,-14,-7,-1].map((d,i)=>({id:uid(),memberId:m.id,date:day(d),weight:[74.2,73.6,73.1,72.5][i],fat:[26,25.4,25,24.6][i],workouts:[3,4,3,4][i],note:''}))};
  save();}
 try{const s=JSON.parse(sessionStorage.getItem('fc_s'));if(s&&s.exp>Date.now()){me=U(s.id)||null}}catch(e){}
 draw();}
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2200)}
function session(u){me=u;try{sessionStorage.setItem('fc_s',JSON.stringify({id:u.id,exp:Date.now()+30*60000}))}catch(e){}}
function logout(){me=null;view='dash';try{sessionStorage.removeItem('fc_s')}catch(e){}draw()}
/* ---------- auth ---------- */
const PW=/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,64}$/,PWM='8+ chars with upper, lower and a number';
function authView(reg){
 $('#root').innerHTML=`<div class="auth"><div class="card"><h1>City Fitness Club</h1><p class="mu">Member and class management</p>
 <form id="af" novalidate>${reg?`<label>Full name<input name="name" maxlength="60" autocomplete="name"></label>`:''}<label>Email<input name="email" type="email" autocomplete="username"></label>
 <label>Password<input name="pw" type="password" autocomplete="${reg?'new-password':'current-password'}"></label>
 <small class="err" id="ae"></small><button class="btn" style="width:100%;margin-top:6px">${reg?'Create account':'Sign in'}</button></form>
 <p class="mu" style="text-align:center"><a href="#" onclick="authView(${!reg});return false" style="color:var(--pr)">${reg?'Have an account? Sign in':'New member? Register'}</a></p>
 <div class="demo">Demo logins (password in brackets):<br>admin@gym.com (Admin@123) · staff@gym.com (Staff@123) · member@gym.com (Member@123)<br>Everything is saved in this browser only.</div></div></div>`;
 $('#af').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),em=String(f.get('email')).trim().toLowerCase(),pw=String(f.get('pw')),er=$('#ae');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em))return er.textContent='Enter a valid email';
  if(reg){const n=String(f.get('name')).trim();if(n.length<2)return er.textContent='Enter your name (2+ chars)';if(!PW.test(pw))return er.textContent='Password needs '+PWM;
   if(U2(em))return er.textContent='Email already registered';const u=await mk(n,em,pw,'member','pending');DB.users.push(u);save();session(u);toast('Welcome! Staff will activate your membership.');return draw()}
  const t=tries[em]||{n:0,until:0};if(Date.now()<t.until)return er.textContent='Too many attempts. Wait '+Math.ceil((t.until-Date.now())/1000)+'s';
  const u=U2(em);if(!u||u.hash!==await hash(pw,u.salt)){t.n++;if(t.n>=5){t.until=Date.now()+30000;t.n=0}tries[em]=t;return er.textContent='Invalid email or password'}
  tries[em]={n:0,until:0};session(u);draw()}}
const U2=em=>DB.users.find(u=>u.email===em);
/* ---------- modal form ---------- */
function closeM(){$('#modal').hidden=true}
function form(title,fs,ok,btn='Save'){const m=$('#modal');
 m.innerHTML=`<div class="card dlg"><h3>${esc(title)}</h3><form id="f" novalidate>${fs.map(f=>`<label>${esc(f.l)}${f.req?' *':''}${f.t==='select'?`<select name="${f.k}">${f.o.map(o=>`<option value="${esc(o[0])}"${o[0]==f.v?' selected':''}>${esc(o[1])}</option>`).join('')}</select>`:f.t==='textarea'?`<textarea name="${f.k}" rows="5" maxlength="${f.len||1000}">${esc(f.v)}</textarea>`:`<input name="${f.k}" type="${f.t||'text'}" value="${esc(f.v)}"${f.len?` maxlength="${f.len}"`:''}${f.min!=null?` min="${f.min}"`:''}${f.max!=null?` max="${f.max}"`:''}${f.t==='number'?' step="any"':''} autocomplete="off">`}<small class="err" data-e="${f.k}"></small></label>`).join('')}<div class="row"><button type="button" class="btn ghost" onclick="closeM()">Cancel</button><button class="btn">${btn}</button></div><small class="err" id="fe"></small></form></div>`;
 m.hidden=false;
 $('#f').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),d={};let bad=false;
  for(const f of fs){const v=String(fd.get(f.k)??'').trim();let er='';
   if(f.req&&!v)er='Required';
   else if(v){if(f.t==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))er='Invalid email';
    else if(f.t==='number'&&(isNaN(+v)||+v<f.min||+v>f.max))er=`Enter a number ${f.min}–${f.max}`;
    else if(f.t==='date'&&f.min&&v<f.min)er='Date cannot be in the past';
    else if(f.pat&&!f.pat.test(v))er=f.msg||'Invalid value'}
   $(`[data-e="${f.k}"]`).textContent=er;if(er)bad=true;d[f.k]=v}
  if(bad)return;const r=await ok(d);if(r)$('#fe').textContent=r;else{closeM();draw()}}}
/* ---------- helpers ---------- */
const bd=s=>`<span class="b b-${s}">${esc(s)}</span>`;
const opts=(a,v,all)=>(all?`<option value="">${all}</option>`:'')+a.map(o=>`<option value="${o[0]}"${o[0]===v?' selected':''}>${o[1]}</option>`).join('');
const members=()=>DB.users.filter(u=>u.role==='member');
const sub=(v,h)=>{F.q=F.q||'';return h};
function setF(k,v){F[k]=v;$('#list').innerHTML=V[view].list()}
function toolbar(stOpts,ph,extra=''){return`<div class="tools"><input placeholder="🔍 ${ph}" value="${esc(F.q)}" oninput="setF('q',this.value)" maxlength="60" aria-label="Search"><select onchange="setF('st',this.value)" aria-label="Status filter">${opts(stOpts,F.st,'All statuses')}</select>${extra}</div>`}
const memSel=()=>isStaff()?`<select onchange="F.m=this.value;draw()" aria-label="Member">${opts(members().map(u=>[u.id,u.name]),F.m)}</select>`:'';
const selM=()=>isStaff()?(F.m||members()[0]?.id):me.id;
const hit=(q,...a)=>!q||a.some(x=>String(x||'').toLowerCase().includes(q.toLowerCase()));
/* ---------- views ---------- */
const V={
dash:{head(){const up=DB.classes.filter(c=>c.status==='scheduled'&&c.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 let s;if(isStaff()){const ms=members(),ex=ms.filter(u=>u.expires&&u.expires<=day(14)&&u.status==='active');
  s=`<div class="grid">${[[ms.length,'Members'],[ms.filter(u=>u.status==='active').length,'Active'],[ms.filter(u=>u.status==='pending').length,'Pending approval'],[ex.length,'Expiring in 14 days'],[up.length,'Upcoming classes']].map(x=>`<div class="card stat"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>`}
 else{const pr=DB.progress.filter(p=>p.memberId===me.id).sort((a,b)=>a.date.localeCompare(b.date)),l=pr[pr.length-1],mine=up.filter(c=>c.booked.includes(me.id));
  s=(me.status!=='active'?`<div class="card" style="margin-bottom:12px;border-color:var(--wa)">Your membership is <b>${esc(me.status)}</b>. Please contact the front desk to activate booking.</div>`:'')+`<div class="grid">${[[me.status,'Membership'],[me.plan,'Plan'],[l?l.weight+' kg':'—','Latest weight'],[DB.plans.filter(p=>p.memberId===me.id&&p.status==='active').length,'Active plans'],[mine.length,'Booked classes']].map(x=>`<div class="card stat"><b style="font-size:20px">${esc(x[0])}</b><span>${x[1]}</span></div>`).join('')}</div>`}
 return`<div class="top"><h2>Welcome back, ${esc(me.name.split(' ')[0])}</h2></div>${s}<h3 style="margin-bottom:8px">Upcoming classes</h3><div class="cards">${up.slice(0,4).map(classCard).join('')||'<div class="empty">No upcoming classes</div>'}</div>`},list:()=>''},
people:{head(){return`<div class="top"><h2>${isAdmin()?'People':'Members'}</h2><button class="btn" onclick="editU()">+ Add member</button></div>${toolbar(US,'Search name or email')}<div class="card tw" id="list">${this.list()}</div>`},
 list(){const us=DB.users.filter(u=>(isAdmin()||u.role==='member')&&(!F.st||u.status===F.st)&&hit(F.q,u.name,u.email));
 return us.length?`<table><tr><th>Name</th><th>Role</th><th>Plan</th><th>Expires</th><th>Status</th><th></th></tr>${us.map(u=>`<tr><td><b>${esc(u.name)}</b><br><span class="mu">${esc(u.email)}</span></td><td>${isAdmin()&&u.id!==me.id?`<select onchange="setU('${u.id}','role',this.value)">${opts(ROLES,u.role)}</select>`:esc(u.role)}</td><td>${esc(u.plan)}</td><td>${esc(u.expires||'—')}</td><td>${u.role==='member'||isAdmin()?`<select onchange="setU('${u.id}','status',this.value)">${opts(US,u.status)}</select>`:bd(u.status)}</td><td>${u.role==='member'?`<button class="btn ghost sm" onclick="F.m='${u.id}';go('prog')">Progress</button> `:''}<button class="btn ghost sm" onclick="editU('${u.id}')">Edit</button>${isAdmin()&&u.id!==me.id?` <button class="btn del sm" onclick="delU('${u.id}')">Delete</button>`:''}</td></tr>`).join('')}</table>`:'<div class="empty">No matching records</div>'}},
classes:{head(){return`<div class="top"><h2>Class schedule</h2>${isStaff()?'<button class="btn" onclick="editC()">+ New class</button>':''}</div>${toolbar(CS,'Search class or trainer')}<div class="cards" id="list">${this.list()}</div>`},
 list(){const cs=DB.classes.filter(c=>(!F.st||c.status===F.st)&&hit(F.q,c.title,c.trainer)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return cs.map(classCard).join('')||'<div class="empty">No classes found</div>'}},
plans:{head(){return`<div class="top"><h2>Workout plans</h2>${isStaff()?'<button class="btn" onclick="editP()">+ New plan</button>':''}</div>${toolbar(PS,'Search plans')}<div class="cards" id="list">${this.list()}</div>`},
 list(){const ps=DB.plans.filter(p=>(isStaff()||p.memberId===me.id)&&(!F.st||p.status===F.st)&&hit(F.q,p.title,p.exercises,nm(p.memberId)));
 return ps.map(p=>`<div class="card"><div class="top" style="margin:0"><h3>${esc(p.title)}</h3>${isStaff()?`<select onchange="setS('plans','${p.id}',this.value)">${opts(PS,p.status)}</select>`:bd(p.status)}</div><p class="mu">For ${esc(nm(p.memberId))} · by ${esc(p.by)}</p><div style="white-space:pre-wrap">${esc(p.exercises)}</div>${isStaff()?`<div class="row"><button class="btn ghost sm" onclick="editP('${p.id}')">Edit</button><button class="btn del sm" onclick="del('plans','${p.id}')">Delete</button></div>`:''}</div>`).join('')||'<div class="empty">No plans yet</div>'}},
prog:{head(){const id=selM();return`<div class="top"><h2>Progress &amp; history</h2><button class="btn" onclick="editG()" ${id?'':'disabled'}>+ Log entry</button></div><div class="tools">${memSel()}</div><div class="card" style="margin-bottom:12px">${chart(id)}</div><div class="card tw" id="list">${this.list()}</div>`},
 list(){const id=selM(),r=DB.progress.filter(p=>p.memberId===id).sort((a,b)=>b.date.localeCompare(a.date));
 return r.length?`<table><tr><th>Date</th><th>Weight</th><th>Body fat</th><th>Workouts/wk</th><th>Note</th><th></th></tr>${r.map(p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.weight)} kg</td><td>${p.fat?esc(p.fat)+'%':'—'}</td><td>${esc(p.workouts)}</td><td style="white-space:normal">${esc(p.note)}</td><td><button class="btn ghost sm" onclick="editG('${p.id}')">Edit</button> <button class="btn del sm" onclick="del('progress','${p.id}')">✕</button></td></tr>`).join('')}</table>`:'<div class="empty">No entries yet. Log your first check-in.</div>'}},
me:{head(){return`<div class="top"><h2>My profile</h2></div><div class="card" style="max-width:520px"><h3>${esc(me.name)}</h3><p class="mu">${esc(me.email)} · ${esc(me.role)} · member since ${esc(me.joined)}</p><p>Plan: <b>${esc(me.plan)}</b> ${bd(me.status)}</p><p>Phone: ${esc(me.phone||'—')}<br>Goal: ${esc(me.goal||'—')}</p><div class="row" style="justify-content:flex-start"><button class="btn" onclick="editMe()">Edit profile</button><button class="btn ghost" onclick="chPw()">Change password</button></div></div>`},list:()=>''}};
function classCard(c){const full=c.booked.length>=c.cap,b=c.booked.includes(me.id);
 return`<div class="card"><div class="top" style="margin:0"><h3>${esc(c.title)}</h3>${isStaff()?`<select onchange="setS('classes','${c.id}',this.value)">${opts(CS,c.status)}</select>`:bd(c.status)}</div><p class="mu">${esc(c.date)} · ${esc(c.time)} · ${esc(c.trainer)}<br>${c.booked.length}/${c.cap} booked${full?' (full)':''}</p>
 <div class="row">${me.role==='member'&&c.status==='scheduled'?`<button class="btn sm ${b?'ghost':''}" onclick="book('${c.id}')">${b?'Cancel booking':full?'Full':'Book'}</button>`:''}${isStaff()?`<button class="btn ghost sm" onclick="editC('${c.id}')">Edit</button><button class="btn del sm" onclick="del('classes','${c.id}')">Delete</button>`:''}</div></div>`}
function chart(id){const r=DB.progress.filter(p=>p.memberId===id).sort((a,b)=>a.date.localeCompare(b.date));if(r.length<2)return'<div class="empty">Add 2+ entries to see the weight trend</div>';
 const w=r.map(p=>+p.weight),mn=Math.min(...w)-1,mx=Math.max(...w)+1,pt=r.map((p,i)=>[20+i*(560/(r.length-1)),130-((p.weight-mn)/(mx-mn))*110]);
 return`<b>Weight trend (kg)</b><svg class="ch" viewBox="0 0 600 150" role="img" aria-label="Weight trend"><polyline fill="none" stroke="var(--pr)" stroke-width="3" points="${pt.map(p=>p.join(',')).join(' ')}"/>${pt.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--pr)"/><text x="${p[0]}" y="${p[1]-9}" font-size="11" text-anchor="middle" fill="var(--mu)">${w[i]}</text>`).join('')}</svg>`}
/* ---------- actions (permissions re-checked on every write) ---------- */
function go(v){view=v;F.q='';F.st='';if(v!=='prog')F.m=F.m;draw()}
function deny(){toast('Not permitted');return false}
function setU(id,k,v){const u=U(id);if(!u||!isStaff())return deny();if(k==='role'&&(!isAdmin()||u.id===me.id))return deny();if(u.role!=='member'&&!isAdmin())return deny();if(!['role','status'].includes(k))return;u[k]=v;save();toast('Updated');draw()}
function delU(id){if(!isAdmin()||id===me.id)return deny();if(!confirm('Delete this user and all their records?'))return;DB.users=DB.users.filter(u=>u.id!==id);DB.plans=DB.plans.filter(p=>p.memberId!==id);DB.progress=DB.progress.filter(p=>p.memberId!==id);DB.classes.forEach(c=>c.booked=c.booked.filter(b=>b!==id));save();draw()}
function setS(t,id,v){if(!isStaff())return deny();const o=DB[t].find(x=>x.id===id);if(o){o.status=v;save();toast('Status updated');draw()}}
function del(t,id){const o=DB[t].find(x=>x.id===id);if(!o)return;if(t==='progress'?!(isStaff()||o.memberId===me.id):!isStaff())return deny();if(!confirm('Delete this record?'))return;DB[t]=DB[t].filter(x=>x.id!==id);save();draw()}
function book(id){const c=DB.classes.find(x=>x.id===id);if(!c||me.role!=='member')return;if(c.booked.includes(me.id))c.booked=c.booked.filter(x=>x!==me.id);else{if(me.status!=='active')return toast('Membership must be active to book');if(c.booked.length>=c.cap)return toast('Class is full');c.booked.push(me.id)}save();draw()}
const PH=/^[0-9+\-\s()]{7,18}$/;
function editU(id){if(!isStaff())return deny();const u=id?U(id):null;if(u&&u.role!=='member'&&!isAdmin())return deny();
 form(u?'Edit person':'Add member',[{k:'name',l:'Full name',req:1,len:60,v:u?.name},{k:'email',l:'Email',t:'email',req:1,len:80,v:u?.email},...(u?[]:[{k:'pw',l:'Temporary password',t:'password',req:1,pat:PW,msg:PWM}]),{k:'phone',l:'Phone',pat:PH,msg:'7–18 digits',len:18,v:u?.phone},{k:'plan',l:'Membership plan',t:'select',o:MP,v:u?.plan},{k:'expires',l:'Membership expires',t:'date',v:u?.expires},{k:'status',l:'Status',t:'select',o:US,v:u?.status||'active'}],async d=>{
  const em=d.email.toLowerCase();if(DB.users.some(x=>x.email===em&&x.id!==id))return'Email already in use';
  if(u)Object.assign(u,{name:d.name,email:em,phone:d.phone,plan:d.plan,expires:d.expires,status:d.status});else DB.users.push(await mk(d.name,em,d.pw,'member',d.status,{phone:d.phone,plan:d.plan,expires:d.expires}));save()})}
function editMe(){form('Edit profile',[{k:'name',l:'Full name',req:1,len:60,v:me.name},{k:'phone',l:'Phone',pat:PH,msg:'7–18 digits',len:18,v:me.phone},{k:'goal',l:'Fitness goal',t:'textarea',len:300,v:me.goal}],d=>{Object.assign(me,d);save()})}
function chPw(){form('Change password',[{k:'o',l:'Current password',t:'password',req:1},{k:'n',l:'New password',t:'password',req:1,pat:PW,msg:PWM}],async d=>{if(me.hash!==await hash(d.o,me.salt))return'Current password is incorrect';me.salt=uid()+uid();me.hash=await hash(d.n,me.salt);save();toast('Password changed')})}
function editC(id){if(!isStaff())return deny();const c=DB.classes.find(x=>x.id===id);
 form(c?'Edit class':'New class',[{k:'title',l:'Class name',req:1,len:50,v:c?.title},{k:'trainer',l:'Trainer',req:1,len:50,v:c?.trainer||me.name},{k:'date',l:'Date',t:'date',req:1,min:c?undefined:today,v:c?.date},{k:'time',l:'Time',t:'time',req:1,v:c?.time||'09:00'},{k:'cap',l:'Capacity',t:'number',req:1,min:1,max:100,v:c?.cap||15}],d=>{d.cap=Math.round(+d.cap);if(c&&d.cap<c.booked.length)return'Capacity is below current bookings';c?Object.assign(c,d):DB.classes.push({id:uid(),...d,booked:[],status:'scheduled'});save()})}
function editP(id){if(!isStaff())return deny();const p=DB.plans.find(x=>x.id===id);
 form(p?'Edit plan':'New plan',[{k:'memberId',l:'Member',t:'select',o:members().map(u=>[u.id,u.name]),v:p?.memberId||F.m},{k:'title',l:'Plan title',req:1,len:60,v:p?.title},{k:'exercises',l:'Exercises / schedule',t:'textarea',req:1,len:1000,v:p?.exercises},{k:'status',l:'Status',t:'select',o:PS,v:p?.status||'active'}],d=>{if(!U(d.memberId))return'Choose a member';p?Object.assign(p,d):DB.plans.push({id:uid(),...d,by:me.name});save()})}
function editG(id){const mid=selM(),p=DB.progress.find(x=>x.id===id);if(!(isStaff()||mid===me.id)||(p&&p.memberId!==mid))return deny();
 form(p?'Edit entry':'Log progress',[{k:'date',l:'Date',t:'date',req:1,v:p?.date||today},{k:'weight',l:'Weight (kg)',t:'number',req:1,min:20,max:400,v:p?.weight},{k:'fat',l:'Body fat % (optional)',t:'number',min:2,max:70,v:p?.fat},{k:'workouts',l:'Workouts this week',t:'number',req:1,min:0,max:21,v:p?.workouts},{k:'note',l:'Note',len:200,v:p?.note}],d=>{if(d.date>today)return'Date cannot be in the future';d.workouts=Math.round(+d.workouts);p?Object.assign(p,d):DB.progress.push({id:uid(),memberId:mid,...d});save()})}
/* ---------- shell ---------- */
const NAV=[['dash','Dashboard','▦'],['people','People','👥',1],['classes','Classes','📅'],['plans','Plans','📋'],['prog','Progress','📈'],['me','Profile','👤']];
function draw(){if(!me)return authView(false);if(me&&!U(me.id))return logout();
 if(view==='people'&&!isStaff())view='dash';if(!F.m&&isStaff())F.m=members()[0]?.id||'';
 $('#root').innerHTML=`<div class="app"><nav><div class="logo">City Fitness Club</div>${NAV.filter(n=>!n[3]||isStaff()).map(n=>`<a class="${view===n[0]?'on':''}" onclick="go('${n[0]}')"><span>${n[2]}</span>${n[0]==='people'&&!isAdmin()?'Members':n[1]}</a>`).join('')}<div class="sp"></div><div class="who">${esc(me.name)}<br>${esc(me.role)}</div><a onclick="logout()"><span>⎋</span>Sign out</a></nav><main>${V[view].head()}</main></div>`}
init();