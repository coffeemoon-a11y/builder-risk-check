{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),E=RiskEngine,KEY='builder-risk-check-1';
const B=[['asksEarly','Asked for money before the stage was finished'],['missedDays','Missed days without telling me'],['stopped','Has stopped turning up'],['slowReplies','Replies more slowly than before'],['pressure','Rushed me to decide or pay'],['noAddress','I only have a mobile number or no full address']];
const blank=()=>({nation:'ew',where:'unknown',pay:'unknown',trader:'unknown',references:'unknown',insurance:'unknown',contract:'unknown',timing:'unknown',materials:'unknown',extras:'unknown',company:{status:'unknown',overdue:'unknown',closed:'unknown',months:''},behaviour:{},terms:{},stages:[{name:'',price:'',paid:'',done:0}]});
const st=(name,price,paid,done)=>({name,price,paid,done}),T=(...no)=>Object.fromEntries(E.TERMS.map(t=>[t[0],no.includes(t[0])?'no':'yes']));
const EX={
ahead:{...blank(),where:'home',pay:'transfer',timing:'dates',materials:'waiting',trader:'company',contract:'messages',company:{status:'active',overdue:'no',closed:'unknown',months:19},behaviour:{missedDays:true},terms:T('dates','snagging','disputes','insurance'),stages:[st('Strip out and prepare',4000,4000,100),st('Plumbing and electrics',7000,7000,30),st('Plastering',5000,2000,0),st('Kitchen and finish',8000,0,0)]},
steady:{...blank(),where:'home',pay:'credit',timing:'finished',materials:'none',trader:'sole',contract:'signed',references:'yes',insurance:'yes',terms:T(),stages:[st('Strip out and prepare',3000,3000,100),st('Tiling and plumbing',5000,3000,80),st('Fit bathroom',4000,0,0)]},
start:{...blank(),pay:'unknown',contract:'none',stages:[st('Groundwork',9000,0,0),st('Walls and roof',18000,0,0),st('Inside work',11000,0,0)]}};
const copy=o=>JSON.parse(JSON.stringify(o));
let d=copy(EX.ahead),example=true,quotes={},prev=null,result;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({d,example}))}catch{}};
const opts=v=>[['unknown','Not checked'],['yes','Covered'],['no','Missing']].map(o=>`<option value="${o[0]}"${o[0]===(v||'unknown')?' selected':''}>${o[1]}</option>`).join('');
const link=s=>`<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`;

function drawStages(){$('stages').innerHTML=d.stages.map((s,i)=>`<div class="stage"><label>Stage<input id="s${i}-name" data-i="${i}" data-k="name" value="${esc(s.name)}" placeholder="e.g. Plastering"></label><label>Price £<input id="s${i}-price" data-i="${i}" data-k="price" type="number" min="0" inputmode="decimal" value="${esc(s.price)}"></label><label>Paid £<input id="s${i}-paid" data-i="${i}" data-k="paid" type="number" min="0" inputmode="decimal" value="${esc(s.paid)}"></label><label>Finished %<input id="s${i}-done" data-i="${i}" data-k="done" type="number" min="0" max="100" inputmode="numeric" value="${esc(s.done)}"></label><button type="button" data-del="${i}" aria-label="Remove stage ${i+1}">✕</button></div>`).join('')}
function drawTerms(){$('terms').innerHTML=E.TERMS.map(([k,t])=>`<label><span>${esc(t)}</span><select id="t-${k}" data-t="${k}">${opts(d.terms[k])}</select>${quotes[k]?`<q>${esc(quotes[k])}</q>`:''}</label>`).join('')}
function fill(){for(const k of['nation','where','pay','trader','references','insurance','contract','timing','materials','extras'])$(k).value=d[k];for(const k of['status','overdue','closed','months'])$('c-'+k).value=d.company[k];
$('behaviour').innerHTML=B.map(([k,t])=>`<label><input type="checkbox" id="b-${k}" data-b="${k}"${d.behaviour[k]?' checked':''}>${t}</label>`).join('');drawStages();drawTerms()}
function draw(){
result=E.assess(d);const r=result,m=r.money,g=E.gbp;
$('level').textContent={high:'High risk',medium:'Some risk',low:'Low risk so far',unsure:'Not enough checked'}[r.level];$('reason').textContent=r.reason;$('sample').hidden=!example;$('company').hidden=d.trader!=='company';$('agreement').hidden=!['messages','signed'].includes(d.contract);
// The wall: 50 bricks for the full price, laid from the bottom. Every second row starts and ends with a half brick.
const p=m.price||1,f=Math.round(m.finished/p*50),a=Math.round(m.ahead/p*50),brick=(n,c='')=>`<i class="${c}${n<f?'f':n<f+a?'a':'n'}"></i>`;
$('wall').innerHTML=[4,3,2,1,0].map(row=>{const n=[...Array(10).keys()].map(c=>row*10+c);return row%2?brick(n[0],'h ')+n.slice(1).map(x=>brick(x)).join('')+brick(n[9],'h '):n.map(x=>brick(x)).join('')}).join('');
$('wall').setAttribute('aria-label',m.price?`Of ${g(m.price)}, work worth ${g(m.finished)} is finished and ${g(m.ahead)} is paid ahead.`:'No prices entered yet');
$('figs').innerHTML=`<div class="k1"><b>${g(m.finished)}</b><span>Work finished</span></div><div class="k2"><b>${g(m.ahead)}</b><span>Paid, not built</span></div><div class="k3"><b>${g(Math.max(0,m.price-m.finished-m.ahead))}</b><span>Still to come</span></div>`;
$('signs').innerHTML=r.signs.map(s=>`<li class="sign ${s.level}"><span class="tag">${{high:'Serious',medium:'Medium',note:'Note'}[s.level]}</span><div><h3>${esc(s.title)}</h3><p>${esc(s.evidence)}</p><p class="small">${esc(s.why)}</p></div></li>`).join('')||'<li>None in what you entered.</li>';
$('unknown').innerHTML=r.unknown.map(u=>`<li>${esc(u)}</li>`).join('')||'<li>Everything on the list has an answer.</li>';
const li=s=>`<li><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p><p class="small">${s.sources.map(link).join(', ')}</p></li>`;
for(const w of['now','know'])$(w).innerHTML=r.steps.filter(s=>s.when===w).map(li).join('');
const c=r.contract;$('ct').textContent=c.title;$('cs').textContent=c.short;$('cp').innerHTML=c.points.map(x=>`<li>${esc(x)}</li>`).join('');$('cn').textContent=c.not;$('ce').textContent=c.example;$('cl').innerHTML=c.sources.map(link).join(', ');
$('attach-row').hidden=example;$('message').textContent=r.message;save()}
function load(next,ex){prev={d,example,quotes};d=next;example=ex;quotes={};$('found').textContent='';$('undo').hidden=false;fill();draw()}

document.querySelectorAll('[data-ex]').forEach(b=>b.addEventListener('click',()=>load(copy(EX[b.dataset.ex]),true)));
$('clear').addEventListener('click',()=>{load(blank(),false);$('form').scrollIntoView()});
$('undo').addEventListener('click',()=>{if(!prev)return;({d,example,quotes}=prev);prev=null;$('undo').hidden=true;fill();draw()});
$('form').addEventListener('submit',e=>e.preventDefault());
$('form').addEventListener('input',e=>{const t=e.target,s=t.dataset;if(t.id==='q')return;
if(s.k)d.stages[s.i][s.k]=t.value;else if(s.b)d.behaviour[s.b]=t.checked;else if(s.t){d.terms[s.t]=t.value;delete quotes[s.t];t.parentNode.querySelector('q')?.remove()}
else if(t.id.startsWith('c-')){d.company[t.id.slice(2)]=t.value;if(t.id==='c-closed')delete d.company.closedDetail}else d[t.id]=t.value;draw()});
$('add').addEventListener('click',()=>{d.stages.push({name:'',price:'',paid:'',done:0});drawStages();draw();$(`s${d.stages.length-1}-name`).focus()});
$('stages').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;prev={d:copy(d),example,quotes};$('undo').hidden=false;d.stages.splice(+b.dataset.del,1);if(!d.stages.length)d.stages=blank().stages;drawStages();draw()});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(result.message);$('copied').textContent='Copied'}catch{getSelection().selectAllChildren($('message'));$('copied').textContent='Selected. Copy it with your keyboard.'}});

// Company lookup needs server.js, which holds the Companies House key.
const enableLookup=()=>{
$('lookup').hidden=false;$('manual').textContent='Or fill these in yourself.';
const api=async p=>{const r=await fetch(p),j=await r.json();if(!r.ok)throw Error(j.error);return j};
$('find').addEventListener('click',async()=>{$('found').textContent='Looking…';try{const l=await api('/api/search?q='+encodeURIComponent($('q').value));$('found').textContent=l.length?'':'No company found.';
for(const c of l){const b=document.createElement('button');b.type='button';b.style.margin='8px 8px 0 0';b.textContent=`${c.name} (${c.number}) ${c.address}`;b.addEventListener('click',async()=>{const forDeal=d;$('found').textContent='Checking the record…';try{const f=await api('/api/company?number='+encodeURIComponent(c.number));if(d!==forDeal)return;d.company=f;fill();draw();$('found').textContent=`Filled in from ${f.name}. Check it is the right company.`}catch(e){$('found').textContent=e.message}});$('found').append(b)}}catch(e){$('found').textContent=e.message}})}

// Comments and company lookup need the server. If it is missing or switched off, the check still works.
const KINDS={helpful:'Seemed right','too-worried':'Seemed too worried','too-calm':'Missed a real problem',idea:'Idea'},MINE='builder-risk-comments-1';
const mine=()=>{try{return JSON.parse(localStorage.getItem(MINE))||{}}catch{return{}}},keep=o=>{try{localStorage.setItem(MINE,JSON.stringify(o))}catch{}};
async function call(path,method='GET',body){const r=await fetch(path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body&&JSON.stringify(body)}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'That did not work. Try again later.');return j}
async function drawComments(){const list=await call('/api/comments'),own=mine();
const shown=list.map(c=>({...c,live:true})),seen=new Set(list.map(c=>c.id));for(const[id,c]of Object.entries(own))if(!seen.has(id))shown.unshift({id,...c});
$('clist').innerHTML=shown.map(c=>`<li><p class="small">${esc(KINDS[c.kind]||'Comment')}${c.live?'':'. Yours, not public yet'}</p><p class="said">${esc(c.body)}</p>${own[c.id]?`<button type="button" data-gone="${esc(c.id)}">Delete my comment</button>`:''}</li>`).join('')||'<li>No comments yet.</li>'}
$('cform').addEventListener('submit',async e=>{e.preventDefault();const kind=$('kind').value,body=$('body').value.trim();if(!body){$('cmsg').textContent='Write a comment first.';return}
$('send').disabled=true;$('cmsg').textContent='Sending…';
try{const about=!example&&$('attach').checked?{level:result.level,signs:result.signs.map(s=>s.id)}:null;
const c=await call('/api/comments','POST',{kind,body,about,website:$('website').value});keep({...mine(),[c.id]:{kind,body,token:c.token}});$('body').value='';$('cmsg').textContent='Thank you. It will appear once it has been checked.';await drawComments().catch(()=>{})}
catch(x){$('cmsg').textContent=x.message}finally{$('send').disabled=false}});
$('clist').addEventListener('click',async e=>{const id=e.target.dataset?.gone;if(!id)return;e.target.disabled=true;const own=mine();
try{await call('/api/comments/'+id,'DELETE',{token:own[id].token});delete own[id];keep(own);$('cmsg').textContent='Your comment was deleted.';await drawComments()}catch(x){$('cmsg').textContent=x.message;e.target.disabled=false}});
call('/api/features').then(f=>{if(f.lookup)enableLookup();if(f.comments)return drawComments().then(()=>{$('comments').hidden=false})}).catch(()=>{});

// Installing. Android offers a prompt. On iPhone the person adds it from the Share menu.
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
let ask=null;const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
$('add-home').hidden=true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('install').hidden=false;$('add-home').hidden=false});
$('add-home').addEventListener('click',async()=>{if(!ask)return;const p=ask;ask=null;p.prompt();await p.userChoice;$('install').hidden=true});
addEventListener('appinstalled',()=>{$('install').hidden=true});
if(!installed&&/iPhone|iPad|iPod/.test(navigator.userAgent)){$('install').hidden=false;$('ios').hidden=false}

let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch{}
if(s&&s.d){const b=blank();d={...b,...s.d,company:{...b.company,...s.d.company}};example=!!s.example}
fill();draw();
}
