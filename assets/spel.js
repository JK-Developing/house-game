// De lichtjes van nummer 4: straatbeeld, rondlopen, munten en herinneringenboek.
(function(){
'use strict';
const $=q=>document.querySelector(q), mat=Huis.mat, doek=$('#doek'), labels=$('#labels'), venster=$('#venster'), inhoud=$('#inhoud'), acties=$('#acties');
const rustig=matchMedia('(prefers-reduced-motion:reduce)').matches;
const maak=(t,c,p,tx)=>{const e=document.createElement(t);if(c)e.className=c;if(tx!=null)e.textContent=tx;if(t==='button')e.type='button';p&&p.append(e);return e;};
const knop=(tx,f,p,c='')=>{const b=maak('button','knop '+c,p,tx);b.onclick=f;return b;};
const kl=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255), zacht=t=>t<=0?0:t>=1?1:t*t*(3-2*t), mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
const draaiNaar=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// ───────── kamers: laag, vakken [x0,x1,d0,d1], nodig = munten om open te gaan, n = munten in de kamer
const KAMERS=[
 {id:'berging',l:'bg',n:3,nodig:40,naam:'De berging',v:[[-.2,2.0,18.4,22.6]]},
 {id:'tuin',l:'bg',n:10,nodig:20,naam:'De tuin',v:[[-.2,5.4,8.62,22.6]]},
 {id:'voortuin',l:'bg',n:4,nodig:0,naam:'Voor het huis',v:[[-.2,5.4,-3,-.12]]},
 {id:'keuken',l:'bg',n:5,nodig:5,naam:'De keuken',v:[[2.3,5.2,-.12,3.0]]},
 {id:'hal',l:'bg',n:4,nodig:0,naam:'De hal',v:[[-.1,2.3,-.12,2.98]]},
 {id:'woonkamer',l:'bg',n:7,nodig:5,naam:'De woonkamer',v:[[-.1,5.2,2.98,8.62]]},
 {id:'bad',l:'v1',n:3,nodig:65,naam:'De badkamer',v:[[0,2.53,0,1.76]]},
 {id:'slaap1',l:'v1',n:5,nodig:45,naam:'De roze kamer',v:[[1.98,5.2,0,3.62]]},
 {id:'slaap2',l:'v1',n:5,nodig:75,naam:'De grote slaapkamer',v:[[1.98,5.2,3.62,8.4]]},
 {id:'werk',l:'v1',n:4,nodig:55,naam:'De werkkamer',v:[[0,1.98,5.31,8.4]]},
 {id:'overloop1',l:'v1',n:4,nodig:0,naam:'De overloop',v:[[0,1.98,1.76,5.31]]},
 {id:'slaap5',l:'v2',n:5,nodig:108,naam:'De treinkamer',v:[[1.945,5.2,1.5,4.6]]},
 {id:'slaap4',l:'v2',n:5,nodig:98,naam:'De junglekamer',v:[[1.945,5.2,4.6,7.7]]},
 {id:'overloop2',l:'v2',n:5,nodig:0,naam:'De zolder',v:[[0,1.945,1.5,7.7]]}];
const KM=Object.fromEntries(KAMERS.map(k=>[k.id,k]));
// deuren: x of d is de lijn van de deur, a-b de opening
const DEUREN=[{k:'woonkamer',l:'bg',d:2.975,a:1.02,b:1.85},{k:'tuin',l:'bg',d:8.59,a:3.4,b:4.12},{k:'berging',l:'bg',x:2.02,a:20.75,b:21.6},{k:'slaap1',l:'v1',x:1.975,a:2.09,b:2.93},{k:'werk',l:'v1',d:5.31,a:1.07,b:1.88},{k:'bad',l:'v1',d:1.755,a:.98,b:1.84},{k:'slaap2',l:'v1',x:1.975,a:4.36,b:5.22},{k:'slaap5',l:'v2',x:1.945,a:3.62,b:4.47},{k:'slaap4',l:'v2',x:1.945,a:4.73,b:5.58}];
const TRAPPEN=[{l:'bg',p:[1.3,2.45],naar:'v1',doel:[1.35,3.0],nodig:30,t:'Naar boven'},{l:'v1',p:[1.3,3.9],naar:'bg',doel:[1.5,2.0],nodig:0,t:'Naar beneden',omlaag:1},{l:'v1',p:[1.3,2.3],naar:'v2',doel:[1.4,3.4],nodig:88,t:'Naar de zolder'},{l:'v2',p:[1.3,3.9],naar:'v1',doel:[1.35,2.9],nodig:0,t:'Naar beneden',omlaag:1}];
// herinneringen: plek [x,d,hoogte], waar je gaat staan, en het spelletje
const PLEK={
 bank:{k:'voortuin',p:[3.6,-.75,1.05],s:[3.6,-1.45],i:'🛋️',g:'vang',o:{dier:['🦋','🐝','🐞'],kleur:'linear-gradient(#cfe6f2,#cfe3bd)',uitleg:'Vlinders, bijen en lieveheersbeestjes in de voortuin! Vang er tien.'}},
 piano:{k:'woonkamer',p:[.3,4.95,1.3],s:[1.25,4.95],i:'🎹',g:'piano'}, zithoek:{k:'woonkamer',p:[2.6,7.7,1.15],s:[3.6,7.5],i:'🛋️',g:'verstop'}, keuken:{k:'keuken',p:[2.7,1.35,1.4],s:[3.35,1.35],i:'🥞',g:'pan'},
 tafel:{k:'woonkamer',p:[4.12,4.15,1.35],s:[3.0,4.12],i:'🎲',g:'vier'}, trampoline:{k:'tuin',p:[4.32,21.62,2.75],s:[4.32,21.62],i:'🤸',g:'trampoline'},
 katten:{k:'keuken',p:[4.93,1.56,.85],s:[4.2,1.6],i:'🐈',g:'katten'},
 tuin:{k:'tuin',p:[2.6,15.2,.55],s:[3.1,15.2],i:'🍂',g:'blad'}, berging:{k:'berging',p:[.75,19.55,1.1],s:[1.5,19.55],i:'🚲',g:'fiets'},
 slaap1:{k:'slaap1',p:[4.6,2.05,3.95],s:[3.85,2.05],i:'🧸',g:'paren'}, werk:{k:'werk',p:[.25,6.0,4.6],s:[.85,6.0],i:'📚',g:'boeken'}, bad:{k:'bad',p:[.45,.45,4.0],s:[1.35,.5],i:'🫧',g:'vang',o:{dier:['🫧','🫧','🦆'],kleur:'linear-gradient(#d9eef6,#b9dbe8)',uitleg:'De badkamer zit vol bubbels. Prik er tien kapot!'}}, slaap2:{k:'slaap2',p:[4.0,6.4,3.9],s:[3.6,5.25],i:'🛏️',g:'sluip'},
 was:{k:'overloop2',p:[1.25,1.9,6.7],s:[1.35,2.55],i:'🧦',g:'sokken'}, slaap4:{k:'slaap4',p:[4.4,5.6,6.7],s:[3.6,5.95],i:'🐯',g:'zaklamp'}, slaap5:{k:'slaap5',p:[2.75,2.75,6.0],s:[2.75,2.75],i:'🚂',g:'rails'}};
const H_=window.HERINNERINGEN.filter(h=>PLEK[h.id]), HM=Object.fromEntries(H_.map(h=>[h.id,h])), TOTAAL=H_.length, BELONING=5;

// ───────── trampoline in de tuin: wie erop staat, veert vanzelf
const TRAMP={x:4.32,d:21.62,r:.86,h:.61};
let veer=0;const lift=()=>{const q=Math.hypot(lijf.x-TRAMP.x,lijf.d-TRAMP.d);if(lijf.l!=='bg'||q>TRAMP.r+.2){veer=0;return 0;}const in_=zacht((TRAMP.r+.2-q)/.3);return in_*TRAMP.h+(q<TRAMP.r-.1&&!venster.open&&!rustig?Math.abs(Math.sin(veer*3.3))*.75:0);};

// ───────── loopkaart
const KT={};for(const [n,k] of Object.entries(window.KAART)){const v=new Uint8Array(k.nx*k.nd);let i=0;k.s.replace(/([ab])(\d+)/g,(m,a,c)=>{v.fill(a==='a'?1:0,i,i+=+c);});KT[n]={...k,v};}
const cel=(K,x,d)=>[Math.floor((x-K.x0)/K.st),Math.floor((d-K.d0)/K.st)], mid=(K,i,j)=>[K.x0+(i+.5)*K.st,K.d0+(j+.5)*K.st];
const kamerVan=(l,x,d)=>KAMERS.find(k=>k.l===l&&k.v.some(r=>x>=r[0]&&x<r[1]&&d>=r[2]&&d<r[3]));
for(const [l,K] of Object.entries(KT)){K.r=new Int8Array(K.v.length).fill(-1);for(let j=0;j<K.nd;j++)for(let i=0;i<K.nx;i++){const k=kamerVan(l,...mid(K,i,j));if(k)K.r[j*K.nx+i]=KAMERS.indexOf(k);}}
let speler=null;
const heeft=()=>speler.munten.length+speler.straat.length+Object.keys(speler.licht).length*BELONING;
const openK=i=>i>=0&&heeft()>=KAMERS[i].nodig;
const vrij=(l,x,d)=>{const K=KT[l],[i,j]=cel(K,x,d);return i>=0&&j>=0&&i<K.nx&&j<K.nd&&K.v[j*K.nx+i]===1&&openK(K.r[j*K.nx+i]);};
function vloed(l,x,d,alles){const K=KT[l],[i,j]=cel(K,x,d),van=new Int32Array(K.v.length).fill(-1),q=[j*K.nx+i];van[q[0]]=q[0];const goed=n=>K.v[n]===1&&(alles||openK(K.r[n]));
  for(let h=0;h<q.length;h++){const n=q[h],a=n%K.nx,b=(n-a)/K.nx;for(const [u,w] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const A=a+u,B=b+w;if(A<0||B<0||A>=K.nx||B>=K.nd)continue;const m=B*K.nx+A;if(van[m]>=0||!goed(m)||(u&&w&&(!goed(b*K.nx+A)||!goed(B*K.nx+a))))continue;van[m]=n;q.push(m);}}return{K,van,q};}
const zichtlijn=(l,a,b)=>{const L=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.ceil(L/.05);for(let i=1;i<n;i++)if(!vrij(l,a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;return true;};
function pad(l,van0,naar0){const F=vloed(l,...van0),K=F.K;let beste=-1,bd=1e9;for(const n of F.q){const [x,d]=mid(K,n%K.nx,Math.floor(n/K.nx)),q=(x-naar0[0])**2+(d-naar0[1])**2;if(q<bd){bd=q;beste=n;}}
  let n=beste,P=[];while(n>=0){P.push(mid(K,n%K.nx,Math.floor(n/K.nx)));if(F.van[n]===n)break;n=F.van[n];}P.reverse();P[0]=van0;const R=[];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+60);while(j>i+1&&!zichtlijn(l,P[i],P[j]))j--;R.push(P[j]);i=j;}return R;}

// ───────── munten: elke keer op dezelfde plek (vast getal als begin)
const MUNTEN=[];{let z=41;const rnd=()=>(z=(z*16807)%2147483647)/2147483647;const bereik={bg:vloed('bg',1.5,1.2,true),v1:vloed('v1',1.35,3,true),v2:vloed('v2',1.4,3.4,true)};
  KAMERS.forEach((k,ki)=>{const {K,q}=bereik[k.l],cs=q.filter(n=>K.r[n]===ki).map(n=>mid(K,n%K.nx,Math.floor(n/K.nx)));const uit=[];const niet=[...H_.map(h=>PLEK[h.id].s),...TRAPPEN.filter(t=>t.l===k.l).map(t=>t.p)];
    for(let m=0;m<k.n;m++){let b=null,bs=-1;for(let t=0;t<70;t++){const c=cs[Math.floor(rnd()*cs.length)];const s=Math.min(1.6,...uit.map(u=>Math.hypot(u[0]-c[0],u[1]-c[1])),...niet.map(u=>Math.hypot(u[0]-c[0],u[1]-c[1])*2.5));if(s>bs){bs=s;b=c;}}uit.push(b);MUNTEN.push({id:k.id+m,k:k.id,l:k.l,x:b[0],d:b[1]});}});}
const STRAAT=[
 {id:'overkant',n:'Aan de overkant van het water',p:[1.5,-21.6,1.75],y:0,g:['voor'],m:[-1.2,-19.4,.35]},
 {id:'voor',n:'Voor ons huis',p:[1.9,-4.9,1.65],y:0,g:['hoek','rechts','overkant'],m:[3.9,-3.4,.7],deur:1},
 {id:'hoek',n:'De hoek bij nummer 2',p:[-7.6,-4.4,1.65],y:.75,g:['voor','steeg'],m:[-6.2,-3.6,.4]},
 {id:'rechts',n:'Bij de knotwilg',p:[9.4,-4.4,1.65],y:-.8,g:['voor'],m:[10.6,-5.8,.4]},
 {id:'steeg',n:'De steeg',p:[-7.7,9,1.65],y:0,g:['hoek','achter'],m:[-7.4,12.5,.35]},
 {id:'achter',n:'Achter ons huis, op je tenen',p:[2.7,24.2,2.45],y:Math.PI,g:['steeg'],m:[2.4,22.1,2.0]}];
const SM=Object.fromEntries(STRAAT.map(s=>[s.id,s]));

// ───────── opslag (alleen op dit apparaat)
const SLEUTEL='lichtjes-nummer-4';let data={spelers:[],geluid:true};
try{data={...data,...JSON.parse(localStorage.getItem(SLEUTEL)||'{}')};}catch(e){}
const bewaar=()=>{try{localStorage.setItem(SLEUTEL,JSON.stringify(data));return true;}catch(e){return false;}};

// ───────── geluidjes, geen muziek
let AC;const toon=(f,d=.2,v=.12,t='sine',w=0)=>{if(!data.geluid)return;try{AC??=new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();const o=AC.createOscillator(),g=AC.createGain(),n=AC.currentTime+w;o.type=t;o.frequency.value=f;g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+.01);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g).connect(AC.destination);o.start(n);o.stop(n+d+.05);}catch(e){}};
const geluid={toon:(f,d)=>toon(f,d+.3,.16,'triangle'),tik:()=>toon(420,.07,.06),pop:()=>{toon(620,.09,.1);toon(930,.1,.07,'sine',.05);},munt:()=>{toon(988,.09,.09,'triangle');toon(1319,.28,.09,'triangle',.07);},goed:()=>[523,659,784].forEach((f,i)=>toon(f,.25,.1,'triangle',i*.08)),mis:()=>toon(190,.18,.09,'triangle'),miauw:()=>{if(!data.geluid)return;toon(1,.01,.0001);try{const o=AC.createOscillator(),g=AC.createGain(),n=AC.currentTime;o.type='triangle';o.frequency.setValueAtTime(520,n);o.frequency.linearRampToValueAtTime(860,n+.16);o.frequency.linearRampToValueAtTime(480,n+.5);g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.09,n+.06);g.gain.linearRampToValueAtTime(0,n+.52);o.connect(g).connect(AC.destination);o.start(n);o.stop(n+.55);}catch(e){}},open:()=>[392,523,659,1047].forEach((f,i)=>toon(f,.35,.1,'triangle',i*.09)),bel:()=>{toon(784,.5,.14);toon(622,.8,.14,'sine',.35);}};

// ───────── poppetje
const HUID=['#f6d2b8','#e5b18d','#b97f57','#7c4f34'],HAAR=['#e9c66b','#a56a35','#5a3a24','#25201f','#c4552d'],SHIRT=['#e2574c','#2f7fd0','#4f9a4b','#f0a63c','#9a5cc0','#f08bb0'],STIJL=[['kort','Kort'],['lang','Lang'],['staart','Staart']];
const NIEUW={huid:0,haar:1,shirt:0,stijl:'kort'};
const poppetje=u=>{const s=SHIRT[u.shirt],h=HAAR[u.haar],v=HUID[u.huid];return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 100c0-22 12-32 28-32s28 10 28 32z" fill="${s}"/>${u.stijl==='lang'?`<path d="M22 42c0-40 56-40 56 0v34H22z" fill="${h}"/>`:''}${u.stijl==='staart'?`<circle cx="80" cy="30" r="13" fill="${h}"/>`:''}<circle cx="50" cy="45" r="26" fill="${v}"/><path d="M23 42c-2-38 56-38 54 0-10-3-16-8-20-14-6 8-20 13-34 14z" fill="${h}"/><circle cx="41" cy="47" r="3.500" fill="#2a2320"/><circle cx="59" cy="47" r="3.500" fill="#2a2320"/><path d="M41 57q9 8 18 0" fill="none" stroke="#2a2320" stroke-width="3" stroke-linecap="round"/></svg>`;};
function tekenKind(D,x,h,z,ry,loop,u,sch=1.12){const s=kl(SHIRT[u.shirt]),v=kl(HUID[u.huid]),k=kl(HAAR[u.haar]),b=kl('#33456e'),c=Math.cos(ry),q=Math.sin(ry);
  const P=(vm,a,y,f,sx,sy,sz,kk,rx=0)=>D.push({v:vm,m:mat(x+(a*c+f*q)*sch,h+y*sch,z+(-a*q+f*c)*sch,sx*sch,sy*sch,sz*sch,ry,rx),k:kk,a:1});
  const w=Math.sin(loop)*.55,wip=Math.abs(Math.cos(loop))*.03*(loop?1:0);
  D.push({v:'cil',m:mat(x,h+.02,z,.46*sch,.004,.46*sch),k:[0,0,0],a:.28});
  P('cil',-.075,.17,w*.12,.12,.34,.12,b,w);P('cil',.075,.17,-w*.12,.12,.34,.12,b,-w);P('bol',-.075,.03,w*.24+.03,.13,.09,.2,[.95,.95,.95]);P('bol',.075,.03,-w*.24+.03,.13,.09,.2,[.95,.95,.95]);
  P('bol',0,.5+wip,0,.36,.44,.27,s);P('cil',-.19,.5+wip,-w*.08,.09,.3,.09,s,-w);P('cil',.19,.5+wip,w*.08,.09,.3,.09,s,w);P('bol',-.19,.35+wip,-w*.18,.1,.1,.1,v);P('bol',.19,.35+wip,w*.18,.1,.1,.1,v);
  P('bol',0,.86+wip,0,.4,.42,.4,v);P('bol',0,.94+wip,-.035,.45,.34,.45,k);if(u.stijl==='lang')P('bol',0,.8+wip,-.11,.44,.52,.3,k);if(u.stijl==='staart'){P('bol',0,.98+wip,-.26,.18,.18,.18,k);P('bol',0,.82+wip,-.3,.13,.3,.13,k);}
  P('bol',-.075,.86+wip,.19,.045,.06,.03,[.13,.1,.09]);P('bol',.075,.86+wip,.19,.045,.06,.03,[.13,.1,.09]);}

// ───────── Guus en Sjoef: eerst bij hun bakjes, na het eten lopen ze met je mee
const KAT=window.KATTEN||[{naam:'Guus',soort:'grijs'},{naam:'Sjoef',soort:'lapjes'}];
// Ze mogen alleen in de woonkamer (met de open keuken) en de tuin. Daarbuiten wachten ze tot je terugkomt.
const KATZONE=['woonkamer','keuken','tuin'],BAKJE=i=>[4.6,1.38+i*.36];
let poezen=[0,1].map(i=>({x:4.6,d:1.38+i*.36,y:Math.PI/2,loop:0,n:0})),spoor=[],katVan=null;
function katStap(dt){
  if(katVan!==speler||!speler.licht.katten){katVan=speler;spoor=[[4.45,1.6]];poezen.forEach((p,i)=>Object.assign(p,{x:BAKJE(i)[0],d:BAKJE(i)[1],y:Math.PI/2,loop:0,n:0}));}
  if(!speler.licht.katten)return;
  const k=kamerVan(lijf.l,lijf.x,lijf.d),e=spoor[spoor.length-1],a=Math.hypot(e[0]-lijf.x,e[1]-lijf.d);
  if(k&&KATZONE.includes(k.id)&&a>.06&&Math.hypot(lijf.x-TRAMP.x,lijf.d-TRAMP.d)>TRAMP.r+.25){
    if(a<.5)spoor.push([lijf.x,lijf.d]);
    else{let v=e;for(const q of pad('bg',e,[lijf.x,lijf.d])){const l=Math.hypot(q[0]-v[0],q[1]-v[1]),m=Math.max(1,Math.round(l/.06));for(let t=1;t<=m;t++)spoor.push(mix(v,q,t/m));v=q;}}
    const weg_=spoor.length-900;if(weg_>0){spoor.splice(0,weg_);poezen.forEach(p=>p.n=Math.max(0,p.n-weg_));}}
  poezen.forEach((p,i)=>{const eind=Math.max(0,spoor.length-9-i*8);let r=dt*(eind-p.n>25?4.4:2.9),liep=false;
    while(r>0){const q=spoor[Math.min(p.n,eind)],dx=q[0]-p.x,dd=q[1]-p.d,l=Math.hypot(dx,dd);if(l>r){p.x+=dx/l*r;p.d+=dd/l*r;r=0;}else{p.x=q[0];p.d=q[1];r-=l;if(p.n>=eind)r=0;else p.n++;}if(l>.01){liep=true;p.y+=draaiNaar(p.y,Math.atan2(dx,dd))*Math.min(1,dt*9);}}
    p.loop=liep?p.loop+dt*15:0;});}
function tekenKat(D,p,h,soort,i){const ry=Math.PI-p.y,c=Math.cos(ry),q=Math.sin(ry),g=[.56,.58,.62],dk=[.42,.44,.48],w=[.96,.95,.92],o=[.87,.5,.18],z=[.14,.13,.14],lap=soort==='lapjes',B=lap?w:g;
  const P=(vm,a,y,f,sx,sy,sz,k,rx=0,rz=0)=>D.push({v:vm,m:mat(p.x+a*c+f*q,h+y,-p.d-a*q+f*c,sx,sy,sz,ry,rx,rz),k,a:1});const s=Math.sin(p.loop)*.05,t=Math.sin(klok*2.2+i*2)*.05,eet=!speler.licht.katten?Math.max(0,Math.sin(klok*3+i))*.03:0;
  D.push({v:'cil',m:mat(p.x,h+.015,-p.d,.24,.003,.24),k:[0,0,0],a:.22});
  P('bol',0,.17,-.02,.17,.17,.34,B);P('bol',0,.27-eet,.17,.17,.15,.15,B);P('kegel',-.05,.355-eet,.165,.055,.07,.04,lap?o:g);P('kegel',.05,.355-eet,.165,.055,.07,.04,lap?z:g);
  if(lap){P('bol',.045,.215,-.07,.11,.1,.14,o);P('bol',-.045,.21,.03,.11,.1,.11,z);P('bol',-.045,.3-eet,.175,.08,.09,.12,o);P('bol',.05,.305-eet,.17,.075,.08,.12,z);P('bol',.02,.19,-.15,.1,.09,.08,z);}else{for(const f of [-.1,-.02,.06])P('bol',0,.225,f,.13,.07,.025,dk);P('bol',0,.245,.225,.08,.06,.05,[.72,.74,.77]);}
  for(const [a,f,u] of [[-.05,.09,1],[.05,.09,-1],[-.05,-.13,-1],[.05,-.13,1]])P('cil',a,.055,f+s*u,.042,.12,.042,lap&&u>0&&a>0?o:B);
  P('bol',-.035,.285-eet,.238,.026,.03,.015,lap?[.45,.7,.35]:[.93,.75,.25]);P('bol',.035,.285-eet,.238,.026,.03,.015,lap?[.45,.7,.35]:[.93,.75,.25]);P('bol',0,.262-eet,.247,.018,.014,.012,[.88,.55,.55]);
  P('cil',t*.5,.27,-.2,.035,.2,.035,lap?o:g,-.35);P('cil',t*1.6,.42,-.22,.033,.15,.033,lap?z:dk,.15,-t*3);}

// ───────── de televisie: een eigen tekenfilmpje zonder geluid
const TV=document.createElement('canvas');TV.width=320;TV.height=180;let tvT=-1;
function tvBeeld(t){const x=TV.getContext('2d'),W=320,Hh=180;x.fillStyle='#8fd3ee';x.fillRect(0,0,W,Hh);x.fillStyle='#ffd84d';x.beginPath();x.arc(272,34,18,0,7);x.fill();
  x.fillStyle='#fff';for(let i=0;i<4;i++){const X=((i*110-t*14)%440+440)%440-60,Y=28+i%3*22;x.beginPath();x.ellipse(X,Y,24,9,0,0,7);x.ellipse(X+12,Y-7,14,9,0,0,7);x.fill();}
  for(const [k,v,h,a] of [['#79b98a',9,118,26],['#5da36b',20,138,20],['#3f8a52',38,158,13]]){x.fillStyle=k;x.beginPath();x.moveTo(0,Hh);for(let X=0;X<=W;X+=8)x.lineTo(X,h+Math.sin((X+t*v)/46+h)*a*.6);x.lineTo(W,Hh);x.fill();}
  x.fillStyle='#d9574a';for(let i=0;i<3;i++){const X=((i*150-t*38)%450+450)%450-40;x.fillStyle='#f3e3c8';x.fillRect(X,140,26,20);x.fillStyle='#c4553f';x.beginPath();x.moveTo(X-5,141);x.lineTo(X+13,125);x.lineTo(X+31,141);x.fill();x.fillStyle='#4a7fb5';x.fillRect(X+9,148,8,12);}
  const bx=140+Math.sin(t*.7)*42,by=58+Math.sin(t*1.3)*13;['#e2574c','#ffd43c','#2f7fd0','#ffd43c','#e2574c'].forEach((k,i)=>{x.fillStyle=k;x.beginPath();x.ellipse(bx,by,34-i*7.5>0?34-i*7.5:4,36,0,0,7);x.fill();});
  x.strokeStyle='#6b4a2f';x.lineWidth=1.5;x.beginPath();x.moveTo(bx-18,by+29);x.lineTo(bx-10,by+52);x.moveTo(bx+18,by+29);x.lineTo(bx+10,by+52);x.stroke();
  x.fillStyle='#6b4a35';for(let i=0;i<9;i++){const a=Math.PI+i/8*Math.PI;x.beginPath();x.moveTo(bx+Math.cos(a-.2)*8,by+50+Math.sin(a-.2)*8);x.lineTo(bx+Math.cos(a)*15,by+50+Math.sin(a)*14);x.lineTo(bx+Math.cos(a+.2)*8,by+50+Math.sin(a+.2)*8);x.fill();}x.fillStyle='#e9c9a0';x.beginPath();x.arc(bx,by+50,8,0,7);x.fill();x.fillStyle='#222';x.beginPath();x.arc(bx-3,by+48,1.4,0,7);x.arc(bx+3,by+48,1.4,0,7);x.arc(bx,by+51.5,1.6,0,7);x.fill();
  if(Math.sin(t*2)>.2){x.strokeStyle='#e9c9a0';x.lineWidth=3;x.beginPath();x.moveTo(bx+8,by+54);x.lineTo(bx+17,by+44+Math.sin(t*9)*4);x.stroke();}x.fillStyle='#b98652';x.fillRect(bx-13,by+54,26,14);x.strokeStyle='#8a5f36';x.lineWidth=1;for(let i=0;i<4;i++)x.strokeRect(bx-13+i*6.5,by+54,6.5,14);}

// ───────── toestand
let H,modus='laden',vroeger=0,klok=0;
let lijf={l:'bg',x:1.5,d:1.0,y:0,loop:0},weg=[],doel=null,ogen=false,kijk={y:0,p:-.12},cam={t:[1.5,.6,-1],r:7.6},sleep=null,toetsen={},vonken=[],laatstePraat='',straat=null,reis=null,vlucht=0,finale=0,avond=0;
const A={huis:[1,1,1,1,1,1,1],bg:[1,1,1,0,0,0,0],v1:[1,1,1,1,0,0,0],v2:[1,1,1,1,1,0,0]},KLIP={bg:1.38,v1:4.15,v2:6.95};
const CY=-.35,CP=.93;
let praatT;function zeg(t,ms=5200){const p=$('#praat');p.textContent=t;p.hidden=!t;clearTimeout(praatT);if(t)praatT=setTimeout(()=>p.hidden=true,ms);}
function tellers(hop){const n=speler?heeft():0,l=speler?Object.keys(speler.licht).length:0;$('#tMunt b').textContent=n;$('#tLicht b').textContent=`${l}/${TOTAAL}`;if(hop){const t=$(hop);t.classList.remove('hop');void t.offsetWidth;t.classList.add('hop');}}
const vonk=(x,h,z,k,n=10)=>{if(rustig)return;for(let i=0;i<n;i++){const a=i/n*6.28;vonken.push({x,h,z,vx:Math.cos(a)*(1+Math.random()),vh:1.5+Math.random()*1.5,vz:Math.sin(a)*(1+Math.random()),t:0,k});}};

// ───────── label boven een punt in 3D
let L=[];const label=(cls,html,P,f,naam)=>{const b=maak('button',cls,labels);b.innerHTML=html;b.setAttribute('aria-label',naam);b.onclick=f;L.push({b,P});return b;};
const wisLabels=()=>{labels.replaceChildren();L=[];};
function plaatsLabels(){const W=doek.clientWidth,Hh=doek.clientHeight;for(const {b,P} of L){const p=H.punt(...P);const ok=p&&p[0]>-.05&&p[0]<1.05&&p[1]>.04&&p[1]<1.02;b.style.visibility=ok?'visible':'hidden';if(ok)b.style.transform=`translate(${p[0]*W}px,${p[1]*Hh}px) translate(-50%,-50%)`;}}
const PIJL='<svg viewBox="0 0 80 80" aria-hidden="true"><ellipse cx="40" cy="46" rx="36" ry="26" fill="#1b2850" opacity=".75"/><path d="M18 52 40 32l22 20" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ───────── STRAATBEELD
function naarStraat(id){modus='straat';ogen=false;straat=SM[id];reis=null;Object.assign(H,{a:[...A.huis],klip:99,open:0,binnen:0,nacht:0,licht:0});kijk={y:straat.y,p:id==='overkant'?.08:id==='voor'?.16:.02};$('#hud').hidden=false;$('#start').hidden=true;straatLabels();
  if(!speler.uitleg){speler.uitleg=1;zeg('Hoi '+speler.naam+'! Kijk rond door te slepen. Tik op een pijl om verder te lopen.',9000);bewaar();}}
function straatLabels(){wisLabels();acties.replaceChildren();$('#plek').textContent=straat.n;tellers();
  for(const g of straat.g){const q=SM[g],dx=q.p[0]-straat.p[0],dd=q.p[1]-straat.p[1],l=Math.hypot(dx,dd);label('pijl',PIJL+`<span>${q.n}</span>`,[straat.p[0]+dx/l*2.6,.1+(straat.p[2]-1.65),-(straat.p[1]+dd/l*2.6)],()=>loopStraat(g),'Loop naar: '+q.n);}
  if(!speler.straat.includes(straat.id))label('pluk','',[straat.m[0],straat.m[2],-straat.m[1]],()=>{const m=straat.m;speler.straat.push(straat.id);geluid.munt();vonk(m[0],m[2],-m[1],[1,.8,.25]);tellers('#tMunt');straatLabels();bewaar();zeg(speler.straat.length===STRAAT.length?'Alle munten in de straat gevonden!':'Een munt! In de straat liggen er '+STRAAT.length+'.');},'Pak de munt');
  if(straat.deur)label('bel','Aanbellen',[1.55,1.35,.35],aanbellen,'Aanbellen en naar binnen gaan');
  knop(straat.deur?'Naar binnen':'Naar de voordeur',straat.deur?aanbellen:()=>loopStraat('voor'),acties);}
function loopStraat(id){if(reis)return;const a=straat,b=SM[id];if(a===b)return;wisLabels();acties.replaceChildren();geluid.tik();const via=(a.id==='steeg'&&id==='achter'||a.id==='achter'&&id==='steeg')?[[-7.7,23.6,1.9]]:a.id==='voor'&&id==='overkant'||a.id==='overkant'&&id==='voor'?[[1.7,-13,4.5]]:[];reis={P:[a.p,...via,b.p],t:0,T:rustig?.05:1.3+via.length*.9,y0:kijk.y,p0:kijk.p,b};}
async function aanbellen(){if(reis)return;geluid.bel();wisLabels();acties.replaceChildren();const v=[...straat.p];reis={P:[v,[1.5,-1.3,1.45]],t:0,T:rustig?.05:1.7,y0:kijk.y,p0:kijk.p,b:null,klaar:()=>naarHuis('bg',1.5,.55)};zeg('Ding dong! De deur gaat open…',2600);}

// ───────── IN HET HUIS
function naarHuis(l,x,d){modus='huis';Object.assign(lijf,{l,x,d,loop:0,y:Math.PI});weg=[];doel=null;H.nacht=0;H.licht=0;cam={t:[x,KT[l].h+.6,-d],r:7.6};$('#hud').hidden=false;$('#start').hidden=true;kijk={y:0,p:-.12};zetLaag();
  if(!speler.binnen){speler.binnen=1;zeg('Welkom thuis! Ik ben het huis. Straks wonen hier nieuwe mensen, maar jullie herinneringen mogen mee. Tik op de vloer om te lopen.',11000);}
  bewaarPlek();}
const bewaarPlek=()=>{speler.plek=[lijf.l,+lijf.x.toFixed(2),+lijf.d.toFixed(2)];bewaar();};
function zetLaag(){const l=lijf.l;if(ogen)Object.assign(H,{a:[...A.huis],klip:99,open:0,binnen:lijf.d>8.6||lijf.d<-.1?0:1});else Object.assign(H,{a:[...A[l]],klip:KLIP[l],open:1,binnen:0});huisLabels();}
function huisLabels(){wisLabels();const l=lijf.l,n=heeft();
  for(const h of H_){const p=PLEK[h.id],k=KM[p.k];if(k.l!==l||n<k.nodig)continue;const af=speler.licht[h.id];label('doel'+(af?' af':''),af?'⭐':p.i,[p.p[0],p.p[2]+.25,-p.p[1]],()=>loopNaar(p.s,()=>herinnering(h.id)),h.naam);}
  for(const q of DEUREN){if(q.l!==l||n>=KM[q.k].nodig)continue;const m=(q.a+q.b)/2;label('slot',`<i class="munt"></i>${KM[q.k].nodig}`,[q.x??m,KT[l].h+1.15,-(q.d??m)],()=>zeg(`${KM[q.k].naam} gaat open bij ${KM[q.k].nodig} munten. Je hebt er ${heeft()}.`),`${KM[q.k].naam}, open bij ${KM[q.k].nodig} munten`);}
  for(const t of TRAPPEN){if(t.l!==l)continue;const op=n>=t.nodig;label('slot'+(op?' open':''),op?(t.omlaag?'↓ ':'↑ ')+t.t:`<i class="munt"></i>${t.nodig} ↑`,[t.p[0]-.55,KT[l].h+1.0,-t.p[1]],()=>loopNaar(t.p,()=>trap(t)),t.t);}
  hint();}
function hint(){if(modus!=='huis')return;const n=heeft(),k=kamerVan(lijf.l,lijf.x,lijf.d);$('#plek').textContent=k?k.naam:'';acties.replaceChildren();
  if(Object.keys(speler.licht).length===TOTAAL&&!speler.feest)knop('Steek alle lichtjes aan',startFinale,acties);}
function volgende(){const n=heeft(),op=H_.find(h=>!speler.licht[h.id]&&n>=KM[PLEK[h.id].k].nodig&&bereikbaar(KM[PLEK[h.id].k].l));if(op)return `Er wacht nog een lichtje: ${KM[PLEK[op.id].k].naam.toLowerCase()}.`;const m=MUNTEN.filter(q=>!speler.munten.includes(q.id)&&n>=KM[q.k].nodig&&bereikbaar(q.l));if(m.length)return `Er liggen nog ${m.length} munten. Kijk eens in: ${KM[m[0].k].naam.toLowerCase()}.`;return Object.keys(speler.licht).length===TOTAAL?'Alle lichtjes zijn gevonden!':'Kijk nog eens goed rond.';}
const bereikbaar=l=>l==='bg'||heeft()>=(l==='v1'?30:88);
function trap(t){if(heeft()<t.nodig)return zeg(`De trap gaat open bij ${t.nodig} munten. Je hebt er ${heeft()}.`);geluid.tik();Object.assign(lijf,{l:t.naar,x:t.doel[0],d:t.doel[1]});weg=[];doel=null;zetLaag();bewaarPlek();if(t.l==='bg'&&speler.licht.katten&&!speler.katUitleg){speler.katUitleg=1;zeg(`${KAT[0].naam} en ${KAT[1].naam} mogen niet naar boven. Ze wachten beneden op je!`,6000);}}
function loopNaar(p,f){if(venster.open)return;if(Math.hypot(p[0]-lijf.x,p[1]-lijf.d)<.3){weg=[];doel=null;return f&&f();}weg=pad(lijf.l,[lijf.x,lijf.d],p);const e=weg[weg.length-1];doel=f&&e&&Math.hypot(e[0]-p[0],e[1]-p[1])<.5?f:null;if(f&&!doel)zeg('Daar kom je nog niet. Zoek eerst meer munten!');}
function pakken(){let iets=false;for(const m of MUNTEN)if(m.l===lijf.l&&!speler.munten.includes(m.id)&&Math.hypot(m.x-lijf.x,m.d-lijf.d)<.42){const oud=heeft();speler.munten.push(m.id);iets=true;geluid.munt();vonk(m.x,KT[m.l].h+.5,-m.d,[1,.8,.25],8);nieuwOpen(oud);}if(iets){tellers('#tMunt');bewaarPlek();}}
function nieuwOpen(oud){const n=heeft(),o=[...KAMERS.filter(k=>k.nodig>oud&&k.nodig<=n&&k.id!=='keuken').map(k=>k.naam),...(oud<30&&n>=30?['De trap naar boven']:[]),...(oud<88&&n>=88?['De trap naar zolder']:[])];if(o.length){geluid.open();zeg(o.length===1?`${o[0]} is nu open!`:`Nu open: ${o.map((x,i)=>i?x[0].toLowerCase()+x.slice(1):x).join(' en ')}!`);huisLabels();}}

// ───────── vensters
function toonVenster(vul,dicht){inhoud.replaceChildren();if(!venster.open)venster.showModal();inhoud.focus({preventScroll:true});vul(inhoud);venster.onclose=()=>{inhoud.replaceChildren();toetsen={};if(modus==='huis')huisLabels();dicht&&dicht();};venster.scrollTop=0;}
venster.querySelector('.dicht').onclick=()=>venster.close();
const sluit=()=>venster.close();
function herinnering(id){const h=HM[id],p=PLEK[id];if(speler.licht[id])return kaart(id);spelletje(id);}
function spelletje(id,weer){const h=HM[id],p=PLEK[id],S=window.SPELLETJES[p.g],o={...p.o,kind:poppetje(speler.uit),kleur2:SHIRT[speler.uit.shirt],katten:KAT};toonVenster(w=>{maak('h2','',w,S.titel);maak('p','',w,S.uitleg(o));const v=maak('div','speelveld'),st=maak('p','stand');w.append(v,st);let al=false;S.doe(v,st,()=>{if(al||!v.isConnected)return;al=true;if(!weer)gewonnen(id);else{geluid.open();kaart(id);}},geluid,o);});}
function gewonnen(id){const oud=heeft();speler.licht[id]={t:Date.now()};geluid.open();tellers('#tLicht');const P=PLEK[id].p;vonk(P[0],P[2],-P[1],[1,.85,.45],18);bewaarPlek();kaart(id,true);if(oud!==heeft())setTimeout(()=>nieuwOpen(oud),50);}
function kaart(id,nieuw){const h=HM[id],q=speler.licht[id];toonVenster(w=>{maak('h2','',w,nieuw?'Een lichtje! '+h.naam:h.naam);if(nieuw)maak('p','',w,`Je krijgt ${BELONING} munten. En dit huis wil graag iets weten:`);
  if(h.foto){const i=maak('img','foto',w);i.src=h.foto;i.alt=h.naam;i.onerror=()=>i.remove();}
  if(h.ouders){const o=maak('div','ouders',w);maak('b','',o,'Papa en mama weten nog:');o.append(h.ouders);}
  const l=maak('label','',w);maak('p','',l,h.vraag).style.cssText='font-weight:700;font-size:1.2rem;margin-bottom:.5rem';const t=maak('textarea','',l);t.value=q.tekst||'';t.maxLength=1200;t.placeholder='Schrijf het op, of vraag of iemand helpt';
  let d=q.teken||null;if(d){const i=maak('img','foto',w);i.src=d;i.alt='Jouw tekening';i.style.cssText='margin-top:.9rem;object-fit:contain;border:.15rem solid #b9c6dc';}
  const vast=()=>{q.tekst=t.value.trim();if(!bewaar())zeg('Dit apparaat is vol. Bewaar eerst het boek.');};t.onchange=vast;t.onblur=vast;
  const r=maak('div','rij',w);knop('Klaar',()=>{vast();sluit();if(nieuw&&id==='katten')zeg(`${KAT[0].naam} en ${KAT[1].naam} hebben hun buik vol. Ze lopen met je mee in de woonkamer en de tuin!`,7000);else if(nieuw)zeg(Object.keys(speler.licht).length===TOTAAL?'Alle lichtjes zijn gevonden! Steek ze aan met de gele knop.':volgende());},r);knop(d?'Teken opnieuw':'Maak een tekening',()=>{vast();tekenen(id);},r,'blauw');if(!nieuw)knop('Speel nog eens',()=>{vast();spelletje(id,true);},r,'stil');});}
function tekenen(id){const h=HM[id],q=speler.licht[id];toonVenster(w=>{maak('h2','',w,'Teken je herinnering');maak('p','',w,h.vraag);const c=maak('canvas','',w);c.id='teken';c.width=720;c.height=480;const x=c.getContext('2d');const leeg=()=>{x.fillStyle='#fff';x.fillRect(0,0,720,480);};leeg();x.lineCap=x.lineJoin='round';let k='#1b2850',dik=8,vorig=null;
  const K=maak('div','kleuren',w);K.style.marginTop='.8rem';['#1b2850','#e2574c','#f0a63c','#ffd43c','#4f9a4b','#2f7fd0','#9a5cc0','#8a5a38','#ffffff'].forEach((f,i)=>{const b=maak('button','',K);b.style.background=f;b.setAttribute('aria-label',f==='#ffffff'?'Gum':'Kleur '+(i+1));b.setAttribute('aria-pressed',!i);b.onclick=()=>{k=f;dik=f==='#ffffff'?34:8;K.querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b));};});
  const P=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)/r.width*720,(e.clientY-r.top)/r.height*480];};const lijn=e=>{const p=P(e);x.strokeStyle=k;x.lineWidth=dik;x.beginPath();x.moveTo(...(vorig||p));x.lineTo(p[0]+.01,p[1]);x.stroke();vorig=p;};
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);vorig=null;lijn(e);};c.onpointermove=e=>vorig&&lijn(e);c.onpointerup=c.onpointercancel=()=>vorig=null;
  const r=maak('div','rij',w);knop('Bewaar tekening',()=>{const oud=q.teken;q.teken=c.toDataURL('image/jpeg',.72);if(!bewaar()){q.teken=oud;zeg('Dit apparaat is vol. Bewaar eerst het boek.');}geluid.goed();kaart(id);},r);knop('Begin opnieuw',leeg,r,'stil');knop('Terug',()=>kaart(id),r,'stil');});}
function boek(){toonVenster(w=>{maak('h2','',w,'Het boek van '+speler.naam);const n=Object.keys(speler.licht).length;maak('p','',w,n?`${n} van de ${TOTAAL} herinneringen gevonden.`:'Je boek is nog leeg. Zoek een lichtje in het huis!');const G=maak('div','boek',w);
  for(const h of H_){const q=speler.licht[h.id];if(!q)continue;const a=maak('article','',G);maak('h3','',a,h.naam);maak('p',q.tekst?'':'leeg',a,q.tekst||h.vraag);if(q.teken){const i=maak('img','',a);i.src=q.teken;i.alt='Tekening bij '+h.naam;}const b=maak('button','link',a,'Schrijf of teken');b.onclick=()=>kaart(h.id);}
  const r=maak('div','rij',w);if(n)knop('Bewaar het boek',download,r);knop('Terug',sluit,r,'stil');if(n)maak('p','',w,'Je boek staat alleen op dit apparaat. Met "Bewaar het boek" krijg je een bestand dat je kunt bewaren, printen of naar opa en oma sturen.').style.cssText='margin-top:1rem;font-size:.98rem';});}
function download(){const e=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const s=`<!DOCTYPE html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Het boek van ${e(speler.naam)}</title><style>body{font:18px/1.5 system-ui,sans-serif;color:#1b2850;max-width:44rem;margin:0 auto;padding:2rem 1.2rem}h1{font-size:2.4rem;line-height:1.1}article{break-inside:avoid;border-top:3px solid #ffc93c;padding:1rem 0 1.6rem}h2{margin:0}img{max-width:100%;border:1px solid #ccd;border-radius:12px;margin-top:.8rem}.v{color:#5a6a94;margin:.2rem 0 .8rem}.o{background:#fff3cd;padding:.7rem 1rem;border-radius:12px}p{white-space:pre-wrap}</style><h1>Het boek van ${e(speler.naam)}</h1><p>Herinneringen aan ons huis, nummer 4 in Maarssen. ${new Date().toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})}</p>${H_.filter(h=>speler.licht[h.id]).map(h=>{const q=speler.licht[h.id];return`<article><h2>${e(h.naam)}</h2><p class="v">${e(h.vraag)}</p>${q.tekst?`<p>${e(q.tekst)}</p>`:''}${h.ouders?`<p class="o"><b>Papa en mama weten nog:</b> ${e(h.ouders)}</p>`:''}${q.teken?`<img src="${q.teken}" alt="Tekening">`:''}</article>`;}).join('')}</html>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/html'}));a.download='herinneringen-'+(speler.naam.replace(/[^\p{L}\d]+/gu,'-')||'boek')+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function menu(){toonVenster(w=>{maak('h2','',w,'Menu');if(modus==='huis')maak('p','',w,volgende());const m=maak('div','menu',w);
  if(modus==='huis'){knop(ogen?'Kijk van bovenaf':'Kijk door je eigen ogen',()=>{ogen=!ogen;kijk={y:lijf.y,p:-.12};zetLaag();sluit();zeg(ogen?'Sleep om rond te kijken. Tik op de vloer om te lopen.':'');},m,'blauw');knop('Naar buiten, de straat op',()=>{sluit();naarStraat('voor');},m,'stil');speler.feest?knop('Alle lichtjes nog eens aansteken',()=>{sluit();startFinale();},m,'stil'):knop('Het huis bij avond',()=>{sluit();naarAvond();},m,'stil');}
  else if(modus==='straat')knop('Naar binnen',()=>{sluit();const q=speler.plek;q&&vrij(...q)?naarHuis(...q):naarHuis('bg',1.5,.55);},m,'blauw');
  knop('Mijn herinneringenboek',boek,m,'stil');knop(data.geluid?'Geluid uitzetten':'Geluid aanzetten',()=>{data.geluid=!data.geluid;bewaar();menu();},m,'stil');knop('Andere speler',()=>{sluit();startscherm();},m,'stil');});}
$('#menuKnop').onclick=()=>{if(modus==='avond'||modus==='finale')return terugBinnen();menu();};

// ───────── avond en slot
function naarAvond(){modus='avond';avond=0;wisLabels();acties.replaceChildren();Object.assign(H,{a:[...A.huis],klip:99,open:0,binnen:0});const n=Object.keys(speler.licht).length;$('#plek').textContent='Het huis bij avond';zeg(n?`${n} van de ${TOTAAL} lichtjes branden al.`:'Nog alles donker. Zoek de lichtjes in het huis!');knop('Terug naar binnen',terugBinnen,acties);}
function terugBinnen(){if(!speler)return;const q=speler.plek||['bg',1.5,.55];naarHuis(...q);}
function startFinale(){modus='finale';finale=0;speler.feest=1;bewaar();wisLabels();acties.replaceChildren();$('#plek').textContent='';zeg('');Object.assign(H,{a:[...A.huis],klip:99,open:0,binnen:0});}
const SLOT=[[1,'Kijk… het wordt avond bij nummer 4.'],[6,'Elk lichtje is iets wat jullie hier hebben meegemaakt.'],[11.5,'In dit huis zijn jullie geboren. Hier hebben jullie gelachen, gespeeld en gedroomd.'],[18,'Het huis blijft hier staan. De lichtjes gaan met jullie mee.'],[24,n=>`Dankjewel, ${n}. Slaap lekker, waar je ook woont.`]];

// ───────── startscherm en spelers
function startscherm(){modus='start';speler=null;vlucht=0;wisLabels();acties.replaceChildren();zeg('');$('#hud').hidden=true;$('#start').hidden=false;Object.assign(H,{a:[...A.huis],klip:99,open:0,binnen:0,nacht:0,licht:0});
  $('#startTekst').textContent='Ons huis zit vol herinneringen. Verdien munten, open de kamers en neem alle lichtjes mee.';const S=$('#spelers');S.replaceChildren();
  for(const s of data.spelers){const b=maak('button','speler',S);b.innerHTML=poppetje(s.uit);const t=maak('span','',b,s.naam);maak('small','',t,`${Object.keys(s.licht).length} van ${TOTAAL} lichtjes`);b.onclick=()=>begin(s);}
  if(data.spelers.length<8)knop(data.spelers.length?'Nieuwe speler':'Begin het spel',()=>spelerMaken(),S);}
function begin(s){speler=s;if(s.feest&&Object.keys(s.licht).length<TOTAAL)s.feest=0;geluid.goed();tellers();if(!s.uitleg)naarStraat('overkant');else if(s.plek&&KT[s.plek[0]])naarHuis(...s.plek);else naarStraat('voor');}
function spelerMaken(){const u={...NIEUW,shirt:data.spelers.length%SHIRT.length};toonVenster(w=>{maak('h2','',w,'Wie gaat er op zoek?');const g=maak('div','maker',w),B=maak('div','',g),R=maak('div','',g);const teken=()=>B.innerHTML=poppetje(u);teken();
  const l=maak('label','',R,'Je naam'),n=maak('input','',l);n.type='text';n.maxLength=16;n.autocomplete='off';n.style.margin='.3rem 0 .9rem';
  const rij=(t,lijst,k,tekst)=>{maak('div','',R,t);const K=maak('div','kleuren'+(tekst?' tekst':''),R);lijst.forEach((c,i)=>{const w=tekst?c[0]:i,b=maak('button','',K,tekst?c[1]:null);if(!tekst)b.style.background=c;b.setAttribute('aria-label',t+' '+(tekst?c[1]:i+1));b.setAttribute('aria-pressed',u[k]===w);b.onclick=()=>{u[k]=w;K.querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b));teken();geluid.tik();};});};
  rij('Haar',HAAR,'haar');rij('Kapsel',STIJL,'stijl',1);rij('Huid',HUID,'huid');rij('Shirt',SHIRT,'shirt');
  const r=maak('div','rij',w);const klaar=()=>{const naam=n.value.trim();if(!naam){n.focus();n.placeholder='Vul eerst je naam in';return;}const s={naam,uit:u,munten:[],straat:[],licht:{}};data.spelers.push(s);bewaar();sluit();begin(s);};knop('Start',klaar,r);n.onkeydown=e=>{if(e.key==='Enter')klaar();};
  if(data.spelers.length){const b=maak('button','link',w,'Een speler weghalen');b.style.cssText='border:0;background:none;text-decoration:underline;margin-top:1rem;padding:.5rem 0';b.onclick=weghalen;}});}
function weghalen(){toonVenster(w=>{maak('h2','',w,'Wie wil je weghalen?');maak('p','',w,'Alle munten, teksten en tekeningen van die speler verdwijnen dan voorgoed.');const m=maak('div','menu',w);data.spelers.forEach(s=>{const b=knop('Verwijder '+s.naam,()=>{if(b.dataset.zeker){data.spelers.splice(data.spelers.indexOf(s),1);bewaar();sluit();startscherm();}else{b.dataset.zeker=1;b.textContent=`Echt? Tik nog eens om ${s.naam} te verwijderen`;}},m,'stil');});knop('Terug',sluit,m);});}

// ───────── besturing
const punt=e=>{const r=doek.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
function vloerPunt(e){const s=H.straal(...punt(e)),c=H.cam.e,h=KT[lijf.l].h;if(s[1]>-.02)return null;const t=(h-c[1])/s[1];return[c[0]+s[0]*t,-(c[2]+s[2]*t)];}
doek.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;doek.setPointerCapture(e.pointerId);sleep={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,ver:false,t:0};if(modus==='huis'&&!ogen){const p=vloerPunt(e);if(p)loopNaar(p);}});
doek.addEventListener('pointermove',e=>{if(!sleep||!e.isPrimary)return;const dx=e.clientX-sleep.x,dy=e.clientY-sleep.y;if(Math.hypot(e.clientX-sleep.x0,e.clientY-sleep.y0)>9)sleep.ver=true;
  if(modus==='straat'&&!reis||modus==='huis'&&ogen){if(sleep.ver){const f=1.5/doek.clientHeight;kijk.y-=dx*f;kijk.p=Math.max(-1.1,Math.min(1.1,kijk.p+dy*f));}}else if(modus==='huis'&&sleep.ver&&klok-sleep.t>.13){sleep.t=klok;const p=vloerPunt(e);if(p)loopNaar(p);}sleep.x=e.clientX;sleep.y=e.clientY;});
doek.addEventListener('pointerup',e=>{if(sleep&&!sleep.ver&&modus==='huis'&&ogen){const p=vloerPunt(e);if(p)loopNaar(p);}sleep=null;});doek.addEventListener('pointercancel',()=>sleep=null);
const TK={ArrowUp:'v',w:'v',W:'v',ArrowDown:'a',s:'a',S:'a',ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r'};
addEventListener('keydown',e=>{if(venster.open||/INPUT|TEXTAREA/.test(e.target.tagName))return;if(TK[e.key]){toetsen[TK[e.key]]=1;e.preventDefault();}if((e.key==='Enter'||e.key===' ')&&modus==='huis'&&e.target.tagName!=='BUTTON'){const h=dichtbij();if(h){e.preventDefault();h();}}});
addEventListener('keyup',e=>{if(TK[e.key])toetsen[TK[e.key]]=0;});addEventListener('blur',()=>toetsen={});
function dichtbij(){for(const h of H_){const p=PLEK[h.id];if(KM[p.k].l===lijf.l&&heeft()>=KM[p.k].nodig&&Math.hypot(p.s[0]-lijf.x,p.s[1]-lijf.d)<.75&&vrij(lijf.l,lijf.x,lijf.d))return()=>herinnering(h.id);}for(const t of TRAPPEN)if(t.l===lijf.l&&Math.hypot(t.p[0]-lijf.x,t.p[1]-lijf.d)<.6)return()=>trap(t);return null;}

// ───────── elke tel
let plekNu='';
function stap(dt){veer+=dt;
  if(modus==='huis'&&!venster.open){const snel=lijf.d>8.7?2.9:2.1;let vx=0,vd=0;const f=(toetsen.v||0)-(toetsen.a||0),z=(toetsen.r||0)-(toetsen.l||0);
    if(f||z){weg=[];doel=null;if(ogen){kijk.y+=z*2.1*dt;vx=Math.sin(kijk.y)*f;vd=Math.cos(kijk.y)*f;}else{const y=-CY;vx=Math.sin(y)*f+Math.cos(y)*z;vd=Math.cos(y)*f-Math.sin(y)*z;const l=Math.hypot(vx,vd)||1;vx/=l;vd/=l;}
      const nx=lijf.x+vx*snel*dt,nd=lijf.d+vd*snel*dt;if(vrij(lijf.l,nx,nd)){lijf.x=nx;lijf.d=nd;}else if(vrij(lijf.l,nx,lijf.d))lijf.x=nx;else if(vrij(lijf.l,lijf.x,nd))lijf.d=nd;}
    else if(weg.length){let r=snel*dt;while(r>0&&weg.length){const [x,d]=weg[0],l=Math.hypot(x-lijf.x,d-lijf.d);if(l<=r){lijf.x=x;lijf.d=d;weg.shift();r-=l;}else{vx=(x-lijf.x)/l;vd=(d-lijf.d)/l;lijf.x+=vx*r;lijf.d+=vd*r;r=0;}}if(!weg.length){const g=doel;doel=null;bewaarPlek();if(g)g();}}
    if(vx||vd){lijf.loop+=dt*11;const y=Math.atan2(vx,vd);lijf.y+=draaiNaar(lijf.y,y)*Math.min(1,dt*12);if(ogen&&!(f||z)&&!sleep)kijk.y+=draaiNaar(kijk.y,y)*Math.min(1,dt*2.6);}else lijf.loop=0;
    katStap(dt);pakken();const k=kamerVan(lijf.l,lijf.x,lijf.d);if(k&&k.id!==plekNu){plekNu=k.id;$('#plek').textContent=k.naam;if(ogen)H.binnen=k.id==='tuin'||k.id==='voortuin'?0:1;}}
  if(reis){reis.t+=dt/reis.T;const t=zacht(reis.t),P=reis.P,n=P.length-1,i=Math.min(n-1,Math.floor(t*n)),u=t*n-i;reis.nu=mix(P[i],P[i+1],u);const by=reis.b?reis.b.y:0,bp=reis.b?(reis.b.id==='overkant'?.08:reis.b.id==='voor'?.16:.02):0;kijk.y=reis.y0+draaiNaar(reis.y0,by)*zacht(reis.t*1.1);kijk.p=mix(reis.p0,bp,t);if(reis.t>=1){const r=reis;reis=null;if(r.b){straat=r.b;straatLabels();}else r.klaar();}}
  for(const v of vonken){v.t+=dt;v.x+=v.vx*dt;v.z+=v.vz*dt;v.h+=v.vh*dt;v.vh-=6*dt;}vonken=vonken.filter(v=>v.t<.8);}
function camera(dt){
  if(modus==='start'||modus==='laden'){vlucht+=dt;const y=-.62+Math.sin(vlucht*.09)*.5,b=doek.clientHeight>doek.clientWidth;H.cam={e:[1+Math.sin(y)*20*(b?1.15:1),7.5+Math.sin(vlucht*.12)*1.2,-3+Math.cos(y)*20*(b?1.15:1)],t:[1.2,b?.2:1.4,-3.5],f:.72};}
  else if(modus==='straat'){const p=reis?reis.nu:straat.p;H.cam={e:[p[0],p[2],-p[1]],t:[p[0]+Math.sin(kijk.y)*Math.cos(kijk.p),p[2]+Math.sin(kijk.p),-p[1]-Math.cos(kijk.y)*Math.cos(kijk.p)],f:1.12};}
  else if(modus==='huis'){const h=KT[lijf.l].h;if(ogen){const wip=Math.abs(Math.sin(lijf.loop*.5))*.03;const wh=h+lift();H.cam={e:[lijf.x,wh+1.22+wip,-lijf.d],t:[lijf.x+Math.sin(kijk.y)*Math.cos(kijk.p),wh+1.22+wip+Math.sin(kijk.p),-lijf.d-Math.cos(kijk.y)*Math.cos(kijk.p)],f:1.18};}
    else{const k=Math.min(1,dt*5);cam.t=mix(cam.t,[lijf.x,h+.45,-lijf.d-.15],k);const r=cam.r*(doek.clientHeight>doek.clientWidth?.98:.92);H.cam={e:[cam.t[0]+Math.sin(CY)*Math.cos(CP)*r,cam.t[1]+Math.sin(CP)*r,cam.t[2]+Math.cos(CY)*Math.cos(CP)*r],t:cam.t,f:.72};}}
  else{let t;if(modus==='avond'){avond+=dt;t=avond;H.nacht=zacht(t/2);H.licht=Object.keys(speler.licht).length/TOTAAL*zacht((t-1.2)/1.5);}else{finale+=dt;t=finale;H.nacht=zacht((t-.5)/4);H.licht=zacht((t-4)/5);const s=[...SLOT].reverse().find(q=>t>=q[0]);if(s&&s!==startFinale.s){startFinale.s=s;zeg(typeof s[1]==='function'?s[1](speler.naam):s[1],6500);}if(t>29&&!acties.childElementCount){knop('Bekijk mijn boek',boek,acties);knop('Terug naar binnen',terugBinnen,acties,'blauw');}}
    const y=-.45+Math.sin(t*.07)*.4,b=doek.clientHeight>doek.clientWidth?1.02:.88;H.cam={e:[1.5+Math.sin(y)*15*b,5+Math.sin(t*.05)*1.4,.5+Math.cos(y)*15*b],t:[1.9,3.3,-1.5],f:.78};}}
function voorwerpen(){
  if(modus==='huis'&&lijf.l==='bg'){if(klok-tvT>.08||tvT>klok){tvT=klok;tvBeeld(klok);if(H.tv)H.tv.nieuw=true;}H.tv??={beeld:TV,nieuw:true,O:[4.874,.61,-5.53],U:[0,0,-1.04],V:[0,.56,0]};H.tvAan??=H.tv;H.tv=H.tvAan;}else H.tv=null;const D=[],dag=klok,n=speler?heeft():0;const munt=(x,h,z,s=1)=>{const a=dag*2.6+x*3+z;D.push({v:'cil',m:mat(x,h+Math.sin(dag*3+x*5)*.04,z,.3*s,.045*s,.3*s,a,1.5708),k:[1,.76,.15],a:1,g:.35},{v:'cil',m:mat(x,h+Math.sin(dag*3+x*5)*.04,z,.2*s,.06*s,.2*s,a,1.5708),k:[.93,.6,.05],a:1,g:.35});};
  // voordeur
  const open=modus==='straat'&&reis&&!reis.b?zacht(reis.t*1.6):0;if(modus!=='huis'||ogen)D.push({v:'doos',m:mat(1.13+Math.cos(open*1.5)*.4,1.12,.195-Math.sin(open*1.5)*.4,.8,2.18,.05,open*1.5),k:kl('#3f629f'),a:1},{v:'bol',m:mat(1.13+Math.cos(open*1.5)*.72,1.1,.23-Math.sin(open*1.5)*.72,.07,.07,.07),k:[.8,.8,.78],a:1});
  if(modus==='straat'&&!speler.straat.includes(straat.id)&&!reis)munt(straat.m[0],straat.m[2],-straat.m[1],1.35);
  if(modus==='huis'){const l=lijf.l,h=KT[l].h;for(const m of MUNTEN)if(m.l===l&&!speler.munten.includes(m.id)){const op=n>=KM[m.k].nodig;if(op)munt(m.x,h+.34,-m.d);}
    for(const q of H_){const p=PLEK[q.id],k=KM[p.k];if(k.l!==l||n<k.nodig||speler.licht[q.id])continue;const s=1+Math.sin(dag*3)*.12;D.push({v:'cil',m:mat(p.s[0],h+.02,-p.s[1],.7*s,.02,.7*s),k:[1,.8,.25],a:.5,g:1},{v:'cil',m:mat(p.s[0],h+.03,-p.s[1],.36*s,.02,.36*s),k:[1,.95,.7],a:.8,g:1});}
    for(const q of DEUREN){if(q.l!==l||n>=KM[q.k].nodig)continue;const m=(q.a+q.b)/2,w=q.b-q.a,hg=ogen?2.04:1.3;D.push({v:'doos',m:q.x?mat(q.x,h+hg/2,-m,.05,hg,w):mat(m,h+hg/2,-q.d,w,hg,.05),k:kl('#3f629f'),a:1},{v:'bol',m:q.x?mat(q.x,h+1,-(m+w*.36),.14,.09,.09):mat(m+w*.36,h+1,-q.d,.09,.09,.14),k:[1,.78,.2],a:1,g:.3});}
    for(const t of TRAPPEN)if(t.l===l){const op=n>=t.nodig;D.push({v:'cil',m:mat(t.p[0],h+.02,-t.p[1],.62,.02,.62),k:op?[.35,.72,.38]:[.4,.45,.6],a:.75,g:.6});if(op)D.push({v:'kegel',m:mat(t.p[0],h+.28+Math.sin(dag*4)*.06,-t.p[1],.26,.3,.26,0,t.omlaag?3.1416:0),k:[.4,.85,.45],a:1,g:.4});}
    if(weg.length&&!ogen){const e=weg[weg.length-1];D.push({v:'cil',m:mat(e[0],h+.02,-e[1],.3,.015,.3),k:[1,1,1],a:.65,g:1});}
    if(lijf.l==='bg')poezen.forEach((p,i)=>tekenKat(D,p,h,KAT[i].soort,i));
    if(!ogen)tekenKind(D,lijf.x,h+lift(),-lijf.d,Math.PI-lijf.y,lijf.loop,speler.uit);}
  if(modus==='finale'||modus==='avond'){const m=modus==='finale'?TOTAAL:Object.keys(speler.licht).length,t=modus==='finale'?finale-5:avond-1.5;for(let i=0;i<m*(modus==='finale'?3:1);i++){const q=t-i*.28;if(q<0)continue;const a=i*2.4+q*.16,r=2.2+(i%5)*.8,h=Math.min(1.2+q*.55,3.5+(i*1.7)%8)+Math.sin(q+i)*.25,s=.16+.03*Math.sin(q*3+i),x=2.5+Math.cos(a)*r,z=-1+Math.sin(a)*r*1.1+2.2;D.push({v:'bol',m:mat(x,h,z,s,s,s),k:[1,.93,.65],a:1,g:1},{v:'bol',m:mat(x,h,z,s*2.6,s*2.6,s*2.6),k:[1,.75,.25],a:.22,g:1});}
    if(modus==='finale'){let i=0;for(const s of data.spelers.slice(0,8)){const x=1.6+(i-(Math.min(8,data.spelers.length)-1)/2)*.8;tekenKind(D,x,-.09,4.25+(i%2)*.35,Math.PI+Math.sin(klok+i)*.15,0,s.uit,1.3);i++;}}}
  for(const v of vonken)D.push({v:'bol',m:mat(v.x,v.h,v.z,.07,.07,.07),k:v.k,a:1-v.t/.85,g:1});
  H.dyn=D;}
function maat(){const r=Math.min(devicePixelRatio||1,innerWidth<900?1.6:1.75)*kwaliteit,w=Math.round(doek.clientWidth*r),h=Math.round(doek.clientHeight*r);if(doek.width!==w||doek.height!==h){doek.width=w;doek.height=h;}}
let kwaliteit=1,traag=0;
function beeld(nu){const echt=(nu-vroeger)/1000,dt=Math.min(.05,echt||0);vroeger=nu;klok+=dt;
  if(echt>.045&&echt<.4&&!venster.open){if(++traag>40&&kwaliteit>.55){kwaliteit*=.82;traag=0;}}else traag=Math.max(0,traag-.5);
  if(!(venster.open&&modus==='huis'&&Math.random()<.8)){maat();stap(dt);camera(dt);voorwerpen();H.render();plaatsLabels();}requestAnimationFrame(beeld);}
addEventListener('visibilitychange',()=>{if(document.hidden&&speler&&modus==='huis')bewaarPlek();});

(async()=>{try{const model=await Huis.laad('assets/wereld.bin.gz?v=3');H=new Huis(doek,{model});startscherm();requestAnimationFrame(t=>{vroeger=t;beeld(t);});window.spel={get poezen(){return poezen;},get lijf(){return lijf;},get modus(){return modus;},get speler(){return speler;},get weg(){return weg;},get H(){return H;},set finale(v){finale=v;},MUNTEN,KAMERS,PLEK,TRAPPEN,DEUREN,heeft:()=>heeft(),loopNaar,trap,naarStraat,naarHuis,loopStraat,gewonnen,sluit,vloed,openK,KT,data};}
catch(e){console.error(e);$('#startTekst').textContent='Dit apparaat kan het huis niet in 3D laten zien. Probeer een nieuwere telefoon, tablet of computer, of werk de browser bij.';}})();
})();
