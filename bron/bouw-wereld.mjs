// Bouwt het 3D-model van Ab Degenplein 4 uit de maten op de plattegronden (meters).
// Assen: x = links-rechts gezien vanaf de straat, d = diepte vanaf de voorgevel, h = hoogte.
// Uitvoer: assets/wereld.bin.gz en assets/kaart.js      Gebruik: node bron/bouw-wereld.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const UIT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'wereld.bin.gz');

const G = {terrein:0, tuin:1, bg:2, v1:3, v2:4, dak:5, buren:6};
const M = {glad:0, steen:1, plank:2, pan:3, tegel:4, gras:5, wandtegel:6, tapijt:7, schutting:8, paneel:9, water:10, klinker:11, blad:12};
const WAND = 64; // vlag: snijvlak donker tekenen
let g = 0, cel = .4;
const faces = [];           // rasters van punten
const glas = [];
const occ = [];             // {b:[x0,x1,y0,y1,z0,z1], g} of {t:[a,b,c], g}
const K = {};
const rgb = c => K[c] ??= [1,3,5].map(i => parseInt(c.slice(i,i+2),16));

function quad(a,b,c,e,n,kleur,mat,o={}) { // a,b,c,e tegen de klok in gezien vanaf de buitenkant
  const L=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
  const s=o.cel||cel, nu=Math.max(1,Math.ceil(L(a,b)/s)), nv=Math.max(1,Math.ceil(L(b,c)/s)), P=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;
    P.push([0,1,2].map(k=>(a[k]*(1-u)+b[k]*u)*(1-v)+(e[k]*(1-u)+c[k]*u)*v));}
  const m=[0,1,2].map(k=>(a[k]+b[k]+c[k]+e[k])/4);
  faces.push({P,nu,nv,n,m,kleur:rgb(kleur),mat,g,ao:o.ao});
}
// kleuren per zijde: v=voor(straat) a=achter l=links r=rechts b=boven o=onder
function box(x0,x1,d0,d1,h0,h1,kleur,mat=0,z={}) {
  if(x1-x0<1e-4||d1-d0<1e-4||h1-h0<1e-4) return;
  const p=(x,d,h)=>[x,h,-d], k=s=>(z[s]&&z[s][0])||kleur, m=s=>(z[s]?(z[s][1]??mat):mat);
  quad(p(x0,d0,h0),p(x1,d0,h0),p(x1,d0,h1),p(x0,d0,h1),[0,0,1],k('v'),m('v'),z);
  quad(p(x1,d1,h0),p(x0,d1,h0),p(x0,d1,h1),p(x1,d1,h1),[0,0,-1],k('a'),m('a'),z);
  quad(p(x0,d1,h0),p(x0,d0,h0),p(x0,d0,h1),p(x0,d1,h1),[-1,0,0],k('l'),m('l'),z);
  quad(p(x1,d0,h0),p(x1,d1,h0),p(x1,d1,h1),p(x1,d0,h1),[1,0,0],k('r'),m('r'),z);
  quad(p(x0,d0,h1),p(x1,d0,h1),p(x1,d1,h1),p(x0,d1,h1),[0,1,0],k('b'),m('b'),z);
  quad(p(x0,d1,h0),p(x1,d1,h0),p(x1,d0,h0),p(x0,d0,h0),[0,-1,0],k('o'),m('o'),z);
  if(!z.geenOcc) occ.push({g,b:[x0,x1,h0,h1,-d1,-d0]});
}
const muren=[]; // [x0,x1,d0,d1,h0,h1] van veelhoekige wanden
const norm=(a,b,c)=>{const u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]);const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n);return n.map(v=>v/l)};
// bolle veelhoek [(d,h)...] uitgetrokken over x0..x1
function poly(x0,x1,pts,kleur,mat=0,z={}) {
  if(g===G.v2){const D=pts.map(p=>p[0]),h=pts.map(p=>p[1]);muren.push([x0,x1,Math.min(...D),Math.max(...D),Math.min(...h),Math.max(...h)]);}
  let A=0; pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];A+=p[0]*q[1]-q[0]*p[1]}); if(A<0) pts=[...pts].reverse();
  const P=(x,q)=>[x,q[1],-q[0]];
  for(let i=1;i<pts.length-1;i++){
    const [a,b,c]=[pts[0],pts[i],pts[i+1]];
    const kr=(z.r||[kleur,mat]), kl=(z.l||[kleur,mat]);
    quad(P(x1,a),P(x1,b),P(x1,c),P(x1,c),[1,0,0],kr[0],kr[1]??mat);
    quad(P(x0,a),P(x0,c),P(x0,b),P(x0,b),[-1,0,0],kl[0],kl[1]??mat);
    occ.push({g,t:[P(x1,a),P(x1,b),P(x1,c)]},{g,t:[P(x0,a),P(x0,c),P(x0,b)]});
  }
  pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];if(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-4)return;
    const a=P(x0,p),b=P(x0,q),c=P(x1,q),e=P(x1,p),n=norm(a,b,c);
    const kz=n[1]>.3?(z.b||[kleur,mat]):n[1]<-.3?(z.o||[kleur,mat]):(z.s||[kleur,mat]);
    quad(a,b,c,e,n,kz[0],kz[1]??mat); occ.push({g,t:[a,b,c]},{g,t:[a,c,e]});});
}
function cil(x,d,h0,h1,r0,r1,kleur,mat=0,n=20,occl=true){
  const p=(r,h,i)=>[x+Math.cos(i/n*6.28319)*r,h,-d+Math.sin(i/n*6.28319)*r];
  for(let i=0;i<n;i++){const a=(i+.5)/n*6.28319;
    quad(p(r0,h0,i+1),p(r0,h0,i),p(r1,h1,i),p(r1,h1,i+1),[Math.cos(a),0,Math.sin(a)],kleur,mat,{cel:1});
    quad([x,h1,-d],p(r1,h1,i+1),p(r1,h1,i),p(r1,h1,i),[0,1,0],kleur,mat,{cel:1});
    quad([x,h0,-d],p(r0,h0,i),p(r0,h0,i+1),p(r0,h0,i+1),[0,-1,0],kleur,mat,{cel:1});}
  if(occl){const r=Math.max(r0,r1)*.75;occ.push({g,b:[x-r,x+r,h0,h1,-d-r,-d+r]});}
}
function drie(a,b,c,n,kleur,mat,ao){ faces.push({P:[a,b,c],tri:1,n,m:a,kleur:rgb(kleur),mat,g,ao}); }
const tint=(k,f)=>'#'+rgb(k).map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0')).join('');
let zaad=7; const rnd=()=>(zaad=(zaad*16807)%2147483647)/2147483647;
const rnd2=(a,b)=>{const v=Math.sin(a*127.1+b*311.7+zaad%97)*43758.5;return v-Math.floor(v)};
function struik(x,d,h,rx,rh,rd,kleur,ruw=.22){
  const N=14,Mv=22,pt=[];const f1=rnd()*9,f2=rnd()*9;
  for(let j=0;j<=N;j++)for(let i=0;i<=Mv;i++){const t=j/N*Math.PI,a=(i%Mv)/Mv*6.28319;
    const v=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];
    const r=1+.05*(rnd2(i%Mv,j)-.5)*2+ruw*(Math.sin(v[0]*5+f1)*Math.sin(v[1]*6+f2)*.8+Math.sin(v[2]*9+f1*2+v[0]*7)*.5);
    pt.push([x+v[0]*rx*r,Math.max(-.1,h+v[1]*rh*r),-d+v[2]*rd*r,v]);}
  for(let j=0;j<N;j++)for(let i=0;i<Mv;i++){const k=j*(Mv+1)+i,a=pt[k],b=pt[k+1],c=pt[k+Mv+2],e=pt[k+Mv+1];
    faces.push({P:[a,b,e,c].map(q=>q.slice(0,3)),nu:1,nv:1,n:null,N:[a,b,e,c].map(q=>q[3]),m:[x,h,-d],kleur:rgb(kleur),mat:M.blad,g,
      ao:[a,b,e,c].map(q=>.32+.42*Math.max(0,q[3][1]*.6+.4))});}
  // blaadjes op de buitenkant
  const ver=g===G.buren&&(x>12||d>9), aantalB=Math.round(Math.min(ver?130:1500,Math.max(40,(rx+rd)*(rh+.2)*(ver?100:1100))));
  for(let i=0;i<aantalB;i++){const k0=Math.floor(rnd()*(pt.length-Mv-2)),u0=rnd(),w0=rnd(),M3=(A,B,t)=>A.map((e,z)=>e+(B[z]-e)*t),vl=q=>[q[0],q[1],q[2],...q[3]],m0=M3(M3(vl(pt[k0]),vl(pt[k0+1]),u0),M3(vl(pt[k0+Mv+1]),vl(pt[k0+Mv+2]),u0),w0),q=m0.slice(0,3),v=m0.slice(3);if(q[1]<.02)continue;const j=()=>(rnd()-.5)*.2;
    const c=[q[0]+v[0]*.02+j(),q[1]+v[1]*.02+j(),q[2]+v[2]*.02+j()],l=ver?.05+rnd()*.05:.026+rnd()*.034;
    let n=[v[0]+(rnd()-.5)*1.1,v[1]+rnd()*.7,v[2]+(rnd()-.5)*1.1];const L=Math.hypot(...n)||1;n=n.map(u=>u/L);
    const up=Math.abs(n[1])>.9?[1,0,0]:[0,1,0];let a=[n[1]*up[2]-n[2]*up[1],n[2]*up[0]-n[0]*up[2],n[0]*up[1]-n[1]*up[0]];const La=Math.hypot(...a);a=a.map(u=>u/La);
    const b=[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]],h0=rnd()*6.28,P=k=>[0,1,2].map(u=>c[u]+(a[u]*Math.cos(h0+k)+b[u]*Math.sin(h0+k))*l);
    drie(P(0),P(2.3),P(4),n,tint(kleur,.85+rnd()*.5),M.blad,[.95,.8,.8]);}
  occ.push({g,b:[x-rx*.6,x+rx*.6,Math.max(0,h-rh*.8),h+rh*.6,-d-rd*.6,-d+rd*.6]});
}
function ruit(x0,x1,d0,d1,h0,h1){ // dunne ruit
  const p=(x,d,h)=>[x,h,-d];
  if(Math.abs(d1-d0)<1e-6) glas.push({g,q:[p(x0,d0,h0),p(x1,d0,h0),p(x1,d0,h1),p(x0,d0,h1)],n:[0,0,1]});
  else glas.push({g,q:[p(x0,d0,h0),p(x0,d1,h0),p(x0,d1,h1),p(x0,d0,h1)],n:[1,0,0]});
}

// ---------- kleuren uit de foto's
const STEEN='#c0a99a', PLINT='#8b6d5e', WIT='#eeeeea', STUC='#f0eee9', KOZ='#f4f4f1', DEUR='#3f629f', PLAFOND='#f7f6f3',
  TEAL='#5f7a82', EIK='#c9b291', PVC='#a39383', LAMINAAT='#94897d', TAPIJT='#8b8987', KEUKEN='#e9e6df', BLAD='#3a3b3e',
  PANNEN='#4f5256', PANVOOR='#80766a', BANK='#77736f', WENGE='#5c4a40', BEIGE='#cfc6ba', ANTR='#55514e', HOUTGRIJS='#9a9184', GROEN='#5e7a3e';

const B=5.17, DI=8.39, W=.3;
// wand langs x met openingen [x0,x1,onder,boven]
function wandX(x0,x1,d0,d1,h0,h1,op,kl,mat,z={}) {
  op=[...op].sort((a,b)=>a[0]-b[0]); let x=x0;
  for(const [a,b,s,t] of op){ box(x,a,d0,d1,h0,h1,kl,mat,z); box(a,b,d0,d1,h0,h0+s,kl,mat,z); box(a,b,d0,d1,h0+t,h1,kl,mat,z); x=b; }
  box(x,x1,d0,d1,h0,h1,kl,mat,z);
}
function wandD(x0,x1,d0,d1,h0,h1,op,kl,mat,z={}) {
  op=[...op].sort((a,b)=>a[0]-b[0]); let d=d0;
  for(const [a,b,s,t] of op){ box(x0,x1,d,a,h0,h1,kl,mat,z); box(x0,x1,a,b,h0,h0+s,kl,mat,z); box(x0,x1,a,b,h0+t,h1,kl,mat,z); d=b; }
  box(x0,x1,d,d1,h0,h1,kl,mat,z);
}
function raam(x0,x1,d,h0,h1,stijlen=[],kl=KOZ,f=.07){ // kozijn in gevelvlak
  const a=d-.04,b=d+.04;
  box(x0,x1,a,b,h0,h0+f,kl); box(x0,x1,a,b,h1-f,h1,kl);
  box(x0,x0+f,a,b,h0+f,h1-f,kl); box(x1-f,x1,a,b,h0+f,h1-f,kl);
  stijlen.forEach(s=>box(s-f/2,s+f/2,a,b,h0+f,h1-f,kl));
  ruit(x0+f,x1-f,d,d,h0+f,h1-f);
}
function binnendeurX(x0,x1,d,h,open=0,glasdeur=false){ // deur in wand langs x
  box(x0-.05,x0,d-.06,d+.06,h,h+2.1,KOZ); box(x1,x1+.05,d-.06,d+.06,h,h+2.1,KOZ); box(x0-.05,x1+.05,d-.06,d+.06,h+2.05,h+2.1,KOZ);
  return; // in het spel staan de binnendeuren open
  if(glasdeur){const w=x1-x0; box(x0,x1,d-.02,d+.02,h+.01,h+.75,KOZ);box(x0,x0+.12,d-.02,d+.02,h+.75,h+2.05,KOZ);box(x1-.12,x1,d-.02,d+.02,h+.75,h+2.05,KOZ);
    box(x0+.12,x1-.12,d-.02,d+.02,h+1.93,h+2.05,KOZ);box(x0+w/2-.02,x0+w/2+.02,d-.02,d+.02,h+.75,h+1.93,KOZ);[1.14,1.53].forEach(y=>box(x0+.12,x1-.12,d-.02,d+.02,h+y,h+y+.03,KOZ));ruit(x0+.12,x1-.12,d,d,h+.75,h+1.93);}
  else box(x0,x1,d-.02,d+.02,h+.01,h+2.05,KOZ);
}
function binnendeurD(d0,d1,x,h,open=0){
  box(x-.06,x+.06,d0-.05,d0,h,h+2.1,KOZ); box(x-.06,x+.06,d1,d1+.05,h,h+2.1,KOZ); box(x-.06,x+.06,d0-.05,d1+.05,h+2.05,h+2.1,KOZ);
}
function gevel(h0,h1,voor,achter,uit0=h0,uit1=h1){
  wandX(-W,B+W,-W,-.14,uit0,uit1,voor.map(([a,b,s,t])=>[a,b,s+h0-uit0,t+h0-uit0]),STEEN,M.steen|WAND);
  wandX(0,B,-.14,0,h0,h1,voor,STUC,WAND);
  wandX(-W,B+W,DI+.14,DI+W,uit0,uit1,achter.map(([a,b,s,t])=>[a,b,s+h0-uit0,t+h0-uit0]),STEEN,M.steen|WAND);
  wandX(0,B,DI,DI+.14,h0,h1,achter,STUC,WAND);
  // woningscheidende muren
  box(-W,0,-.14,DI+.14,uit0,uit1,STUC,WAND,{l:[STEEN,M.steen|WAND]}); box(B,B+W,-.14,DI+.14,uit0,uit1,STUC,WAND,{r:[STEEN,M.steen|WAND]});
}
function vloer(h,kl,mat,gat){ // plafond aan onderkant
  const z={o:[PLAFOND,0]}, h0=h-.25;
  if(!gat) return box(0,B,0,DI,h0,h,kl,mat,z);
  const [x0,x1,d0,d1]=gat;
  box(0,B,0,d0,h0,h,kl,mat,z); box(0,B,d1,DI,h0,h,kl,mat,z); box(x1,B,d0,d1,h0,h,kl,mat,z); if(x0>0) box(0,x0,d0,d1,h0,h,kl,mat,z);
}
function trap(x0,x1,d0,d1,h0,h1,n,kl,mat,dicht){
  const dh=(h1-h0)/n, dd=(d1-d0)/n;
  for(let i=0;i<n;i++){const h=h0+dh*(i+1); box(x0,x1,d0+dd*i,d0+dd*(i+1)+.03,dicht?Math.max(h0,h-dh-.12):h-.04,h,kl,mat);}
}
function plint(x0,x1,d0,d1,h){ box(x0,x1,d0,d1,h,h+.07,KOZ,0,{geenOcc:true}); }
function stoel(x,d,ri,kl=ANTR){ // ri: 1 = rugleuning rechts
  box(x-.23,x+.23,d-.23,d+.23,.4,.5,kl); const r=ri>0?x+.17:x-.23; box(r,r+.07,d-.23,d+.23,.5,1.02,kl);
  [[-.2,-.2],[.16,-.2],[-.2,.16],[.16,.16]].forEach(([a,b])=>box(x+a,x+a+.04,d+b,d+b+.04,0,.4,BLAD));
}

// =================== BEGANE GROND ===================
g=G.bg;
box(-W,B+W,-W,DI+W,-.3,-.005,PLINT,M.steen); 
box(0,B,0,DI,-.005,0,PVC,M.plank,{cel:.3});
gevel(0,2.5,[[1.05,2.25,.02,2.3],[3.11,4.30,.95,2.25]],[[.62,2.85,.55,2.3],[3.31,4.21,.02,2.3]],0,2.6);
const ORANJE='#bb9280';
wandX(-W,1.05,-.306,-.3,0,2.6,[],ORANJE,M.steen);
box(5.38,5.47,-.4,-.31,0,5.2,'#b9bbbb');box(5.38,5.47,DI+.31,DI+.4,0,5.2,'#b9bbbb');
// voordeur met zijlicht
box(1.05,1.12,-.24,-.16,.02,2.3,KOZ);box(2.18,2.25,-.24,-.16,.02,2.3,KOZ);box(1.05,2.25,-.24,-.16,2.22,2.3,KOZ);box(1.93,2.0,-.24,-.16,.02,2.22,KOZ);
// de voordeur zelf wordt door het spel getekend
box(2.0,2.18,-.23,-.17,.03,.75,KOZ); ruit(2.0,2.18,-.2,-.2,.75,2.22);
raam(3.11,4.30,-.2,.95,2.25,[],KOZ); box(3.18,4.23,-.235,-.225,1.02,1.08,DEUR);box(3.18,4.23,-.235,-.225,2.1,2.18,DEUR);box(3.18,3.24,-.235,-.225,1.02,2.18,DEUR);box(4.17,4.23,-.235,-.225,1.02,2.18,DEUR);
box(3.06,4.35,-.42,-.3,2.25,2.42,KOZ); box(3.06,4.35,-.36,-.28,.88,.95,PLINT);
raam(.62,2.85,DI+.2,.55,2.3,[2.23],KOZ); box(.57,2.9,DI+.3,DI+.4,2.3,2.44,KOZ); box(.57,2.9,DI+.28,DI+.36,.48,.55,PLINT); box(.55,2.92,DI-.14,DI+.02,.5,.55,KOZ);
// achterdeur 2024
box(3.31,3.40,DI+.16,DI+.24,.02,2.3,DEUR);box(4.12,4.21,DI+.16,DI+.24,.02,2.3,DEUR);box(3.31,4.21,DI+.16,DI+.24,2.2,2.3,DEUR);box(3.40,4.12,DI+.16,DI+.24,.02,.18,DEUR);
ruit(3.4,4.12,DI+.2,DI+.2,.18,2.2);
box(.72,2.26,-1.02,-W,2.42,2.62,KOZ); // luifel
// binnenwanden
const bw=(...a)=>box(...a,STUC,WAND);
bw(0,.95,4.12,4.21,0,2.5); box(0,.95,4.21,4.225,0,2.5,TEAL); box(0,.9,4.225,4.24,1.55,2.3,KOZ);box(.04,.86,4.24,4.40,1.55,1.58,EIK);box(.04,.86,4.24,4.40,1.9,1.93,EIK);
wandD(.86,.95,3.02,4.12,0,2.5,[[3.2,4.0,.02,2.1]],STUC,WAND); binnendeurD(3.2,4.0,.905,0);
wandX(.86,2.36,2.93,3.02,0,2.5,[[1.02,1.85,.02,2.1]],STUC,WAND); binnendeurX(1.02,1.85,2.975,0,1);
bw(2.27,2.36,0,2.93,0,2.5);
wandD(.88,.97,0,2.03,0,2.5,[[.24,1.09,.02,2.1]],STUC,WAND); binnendeurD(.24,1.09,.925,0);
bw(0,.88,1.93,2.03,0,2.5); bw(0,.88,1.27,1.35,0,2.5); box(.1,.75,1.55,1.9,1.0,1.75,'#f3f3f3');
bw(1.9,2.27,1.75,2.03,0,2.5); wandD(1.88,1.94,2.03,2.93,0,2.5,[[2.1,2.85,.02,2.1]],STUC,WAND); binnendeurD(2.1,2.85,1.91,0);
// toilet
box(0,.88,0,1.27,0,.012,'#6d665e',M.plank); box(0,.012,0,1.27,0,1.2,ANTR,M.wandtegel); box(.02,.88,0,.16,0,1.2,BEIGE,M.wandtegel);
box(.27,.62,.16,.66,.22,.42,'#fbfbfa'); box(.0,.22,.8,1.15,.85,.95,'#fbfbfa');
// trap naar 1e
trap(0,.82,2.05,4.0,0,2.75,13,'#4b4d50',M.tapijt,true);
// hal
box(1.0,1.95,.05,.95,0,.012,'#5b5c5e',M.tapijt); box(2.0,2.27,.35,1.55,.35,1.25,'#54565a'); box(2.22,2.27,.3,1.6,1.75,1.95,EIK);
// keuken
const kk=(x0,x1,d0,d1,h0,h1)=>box(x0,x1,d0,d1,h0,h1,KEUKEN);
kk(2.36,2.96,.05,2.02,.12,.88); kk(2.96,B,.0,.6,.12,.88); box(2.4,2.9,.05,2.02,0,.12,'#d9d6cf');box(2.9,B,.05,.54,0,.12,'#d9d6cf');
box(2.36,2.99,0,2.02,.88,.92,BLAD); box(2.99,B,0,.63,.88,.92,BLAD);
kk(2.36,2.98,2.02,3.03,0,2.3); box(2.98,2.995,2.06,2.62,1.15,1.6,'#1c1d1f'); box(2.98,3.02,2.1,2.58,1.52,1.545,'#c9c9c7');
[[.8,2.1],[.8,2.65],[1.75,2.1]].forEach(([h,d])=>box(2.98,3.01,d,d+.3,h,h+.025,'#b9b9b7'));
box(2.98,2.985,2.63,2.64,.12,2.3,'#bdbab3');
[[.65],[1.35]].forEach(([d])=>box(2.96,2.965,d,d+.01,.12,.88,'#bdbab3')); [3.6,4.05,4.55].forEach(x=>box(x,x+.01,.6,.605,.12,.88,'#bdbab3'));
[3.2,3.72,4.2,4.7].forEach(x=>box(x,x+.28,.605,.63,.78,.805,'#b9b9b7')); [1.0,1.0].forEach((d,i)=>box(2.965,2.99,1.05,1.65,i?.78:.45,i?.805:.475,'#b9b9b7'));
box(2.43,2.9,.95,1.72,.92,.94,'#2a2b2d'); [[2.55,1.1],[2.78,1.1],[2.66,1.34],[2.55,1.57],[2.78,1.57]].forEach(([x,d])=>cil(x,d,.94,.965,.07,.07,'#141414'));
box(2.36,2.375,.62,2.02,.92,1.55,'#77797c'); box(2.36,2.86,.92,1.75,1.55,1.62,'#b4b4b1'); box(2.36,2.62,1.2,1.48,1.62,2.5,'#c0c0bd'); kk(2.36,2.7,.05,.6,1.4,2.1);
box(3.45,3.95,.12,.5,.921,.926,'#8c8c8a'); cil(3.7,.1,.92,1.2,.015,.015,'#b9b9b7'); 
box(4.36,5.15,0,.2,1.35,1.39,KOZ); box(4.36,5.15,0,.2,1.68,1.72,KOZ); [4.5,4.72,4.95].forEach((x,i)=>{cil(x,.1,1.39,1.54,.05,.05,['#c8b18a','#b98a52','#d8d2c4'][i]);cil(x,.1,1.72,1.88,.055,.055,'#c9ccca')});
box(4.75,5.1,.1,.5,.92,1.24,'#a9abad'); [[3.35],[3.62]].forEach(([x])=>{cil(x,.02,1.0,1.18,.04,.03,'#a7a49d');});
// eethoek
box(3.72,4.52,3.35,4.95,.7,.77,EIK); [[3.74,3.37],[4.41,3.37],[3.74,4.84],[4.41,4.84]].forEach(([x,d])=>box(x,x+.09,d,d+.09,0,.7,EIK));
stoel(3.5,3.75,-1);stoel(3.5,4.5,-1);stoel(4.74,3.75,1);stoel(4.74,4.5,1); cil(4.12,4.1,.77,1.0,.05,.06,'#cfe0dc'); struik(4.12,4.1,1.1,.13,.12,.13,'#c95a4a');
box(4.09,4.15,3.5,4.75,2.44,2.5,'#9c9c9a'); [3.75,4.45].forEach(d=>{cil(4.12,d,2.15,2.45,.01,.01,'#777777',0,6,false);cil(4.12,d,1.86,2.16,.24,.24,'#6f6864',0,20);});
// zithoek
box(0,.014,4.225,DI,.07,2.5,TEAL); plint(.0,.02,4.225,DI,0); plint(B-.02,B,0.65,DI,0);
box(1.0,3.35,4.95,7.25,0,.018,'#d9d3c7',M.tapijt);
box(.1,1.0,5.75,8.15,.12,.43,BANK,M.tapijt); box(1.0,3.0,7.25,8.15,.12,.43,BANK,M.tapijt); box(.1,.36,5.75,8.15,.43,.86,BANK,M.tapijt); box(.36,3.0,7.89,8.15,.43,.86,BANK,M.tapijt); box(.1,1.0,5.52,5.75,.08,.62,BANK,M.tapijt); box(3.0,3.22,7.25,8.15,.08,.62,BANK,M.tapijt);
box(.4,.55,5.85,6.3,.45,.82,'#d8cfbf',M.tapijt); box(1.75,2.25,7.75,7.88,.45,.84,'#e5dccb',M.tapijt);
[[1.75,6.35,.36,.42],[2.2,5.95,.3,.37],[2.5,5.6,.25,.32]].forEach(([x,d,r,h])=>{cil(x,d,h,h+.035,r,r,'#b8946b',0,18);[0,2.1,4.2].forEach(a=>cil(x+Math.cos(a)*r*.6,d+Math.sin(a)*r*.6,.0,h,.02,.025,BLAD,0,6,false));});
box(4.72,5.12,5.15,6.95,.08,.48,EIK); box(4.70,4.72,5.75,6.35,.14,.4,'#3b3733'); box(4.88,4.92,5.5,6.6,.58,1.2,'#121315'); box(4.8,4.98,5.9,6.2,.48,.58,'#1b1b1c');
box(4.72,5.12,7.15,8.0,.05,1.95,EIK); box(4.7,4.72,7.2,7.42,.75,1.85,'#4b4640');
box(.06,.42,4.45,5.45,.68,.8,'#222326'); box(.3,.42,4.5,5.4,.8,.805,'#efefec'); box(.1,.16,4.5,4.56,0,.68,'#222326');box(.1,.16,5.34,5.4,0,.68,'#222326');box(.5,.85,4.65,5.25,.42,.5,'#1d1d1f');[[.52,4.67],[.8,4.67],[.52,5.2],[.8,5.2]].forEach(([x,d])=>box(x,x+.03,d,d+.03,0,.42,'#1d1d1f'));
box(.014,.05,5.55,6.15,1.5,1.98,'#b98f66',M.plank); // houten wandlijst
for(let i=0;i<24;i++){const a=i/24*6.28319,b=(i+1)/24*6.28319,c=[.05,1.75,-4.95],r=.3;quad([c[0],c[1],c[2]],[c[0],c[1]+Math.sin(a)*r,c[2]+Math.cos(a)*-r],[c[0],c[1]+Math.sin(b)*r,c[2]+Math.cos(b)*-r],[c[0],c[1]+Math.sin(b)*r,c[2]+Math.cos(b)*-r],[1,0,0],'#bd9469',M.plank);}
box(.12,.5,8.2,8.34,.05,2.42,'#6a5c56',M.schutting); box(4.35,4.6,8.24,8.34,.05,2.42,'#6a5c56',M.schutting); box(0,B,8.05,DI,2.4,2.5,PLAFOND);

// =================== 1e VERDIEPING ===================
g=G.v1; let H=2.75;
vloer(H,TAPIJT,M.tapijt,[0,.86,2.03,4.02]);
gevel(H,H+2.49,[[.5,1.01,1.45,2.2],[2.66,3.78,.9,2.35]],[[.62,1.78,.85,2.3],[2.83,4.05,.85,2.3]],H-.15,H+2.6);
wandX(-W,1.05,-.306,-.3,2.6,5.25,[[.5,1.01,1.6,2.35],[1.045,1.05,0,2.65]],ORANJE,M.steen); raam(.5,1.01,-.2,H+1.45,H+2.2);box(.45,1.06,-.42,-.3,H+2.2,H+2.5,KOZ);
raam(2.66,3.78,-.2,H+.9,H+2.35);box(2.6,3.84,-.44,-.3,H+2.35,H+2.6,KOZ);box(2.62,3.82,-.36,-.28,H+.83,H+.9,PLINT);
raam(.62,1.78,DI+.2,H+.85,H+2.3);raam(2.83,4.05,DI+.2,H+.85,H+2.3);[[.62,1.78],[2.83,4.05]].forEach(([a,b])=>{box(a-.05,b+.05,DI+.3,DI+.38,H+.78,H+.85,PLINT);box(a-.05,b+.05,DI+.3,DI+.38,H+2.3,H+2.4,KOZ);box(a-.05,b+.05,DI-.12,DI+.01,H+.8,H+.85,KOZ);});
box(2.6,3.84,-.01,.12,H+.85,H+.9,KOZ);
wandD(1.93,2.02,1.8,DI,H,H+2.49,[[2.09,2.93,.02,2.1],[4.36,5.22,.02,2.1]],STUC,WAND); binnendeurD(2.09,2.93,1.975,H,1); binnendeurD(4.36,5.22,1.975,H);
wandX(0,1.93,5.26,5.36,H,H+2.49,[[1.07,1.88,.02,2.1]],STUC,WAND); binnendeurX(1.07,1.88,5.31,H,1);
bw(2.02,B,3.58,3.67,H,H+2.49); wandX(0,2.58,1.71,1.8,H,H+2.49,[[.98,1.84,.02,2.1]],STUC,WAND); binnendeurX(.98,1.84,1.755,H);
bw(2.48,2.58,0,1.71,H,H+2.49);
bw(2.27,2.38,3.67,4.31,H,H+2.49); [[2.38,3.33],[3.31,4.26],[4.24,B]].forEach(([a,b],i)=>box(a,b,4.24+(i%2)*.03,4.27+(i%2)*.03,H,H+2.4,'#efece6')); box(2.38,B,4.22,4.32,H+2.4,H+2.49,KOZ);
// trap naar 2e
trap(0,.78,2.1,4.0,H,5.5,13,WIT,0,false); box(.78,.83,2.05,2.12,H,H+2.49,KOZ); box(.8,.84,3.2,4.0,H+.9,H+.96,KOZ); for(let d=3.22;d<4;d+=.12) box(.81,.83,d,d+.025,H,H+.9,KOZ); box(0,.84,4.0,4.05,H+.9,H+.96,KOZ);for(let x=.05;x<.8;x+=.12) box(x,x+.025,4.01,4.03,H,H+.9,KOZ);
// slaapkamer achter (master)
box(2.02,2.035,5.27,DI,H,H+2.49,'#a9b5a6');box(2.02,2.035,4.32,5.27,H+2.1,H+2.49,'#a9b5a6'); box(4.98,5.12,5.55,7.25,H+.05,H+1.12,'#4b4c50',M.tapijt); box(3.0,4.98,5.6,6.39,H+.1,H+.36,'#4b4c50',M.tapijt);box(3.0,4.98,6.41,7.2,H+.1,H+.36,'#4b4c50',M.tapijt);box(3.0,4.98,5.6,7.2,H+.37,H+.58,'#44454a',M.tapijt);box(3.06,4.62,5.56,7.24,H+.44,H+.66,'#e9e7e3');box(4.45,4.92,5.68,6.36,H+.58,H+.76,'#f6f5f2');box(4.45,4.92,6.44,7.12,H+.58,H+.76,'#f6f5f2');[[3.08,5.7],[3.08,6.32],[3.08,6.5],[3.08,7.12]].forEach(([x,d])=>cil(x,d,H,H+.1,.03,.03,'#c9c9c7',0,10,false));
[[4.72,5.02],[4.72,7.35]].forEach(([x,d])=>{box(x,x+.4,d,d+.42,H,H+.55,'#f1f0ec');cil(x+.2,d+.2,H+.55,H+.72,.05,.04,'#b9b3a7');cil(x+.2,d+.2,H+.72,H+.92,.11,.08,'#ece5d8');});
box(2.6,2.8,8.22,8.34,H+.05,H+2.4,'#5d5c63',M.schutting);box(4.08,4.3,8.22,8.34,H+.05,H+2.4,'#5d5c63',M.schutting);
box(3.95,4.6,4.4,4.95,H+.18,H+.42,'#9a9da1',M.tapijt);box(3.95,4.6,4.38,4.5,H+.42,H+.98,'#9a9da1',M.tapijt);
// slaapkamer voor
box(B-.015,B,0,3.58,H,H+2.49,'#c4938b'); box(4.2,5.1,1.55,3.45,H+.2,H+.36,'#f5f4f1');box(4.23,5.08,1.58,3.05,H+.36,H+.5,'#f8f5f3');box(4.28,5.03,2.98,3.4,H+.36,H+.6,'#fbf8f6');[[1.49,.5],[3.45,.82]].forEach(([d,t])=>{[4.18,5.06].forEach(x=>box(x,x+.05,d,d+.05,H,H+t,'#f5f4f1'));box(4.18,5.11,d,d+.05,H+t-.09,H+t,'#f5f4f1');box(4.18,5.11,d,d+.05,H+.2,H+.3,'#f5f4f1');for(let x=4.33;x<5.03;x+=.14)box(x,x+.05,d+.012,d+.038,H+.3,H+t-.09,'#f5f4f1');});
box(2.12,4.0,3.0,3.56,H,H+2.2,'#6f7074',0,{v:['#6f7074',0]}); [2.59,3.06,3.53].forEach(x=>box(x,x+.01,2.99,3.0,H,H+2.2,'#4e4f52'));
box(4.4,5.05,.35,.85,H+.45,H+.49,'#f5f4f1');[[4.42,.37],[4.99,.37],[4.42,.8],[4.99,.8]].forEach(([x,d])=>box(x,x+.04,d,d+.04,H,H+.45,'#f5f4f1'));box(4.93,5.15,1.9,2.9,H+1.45,H+1.5,EIK);
box(2.6,2.72,.04,.14,H+.6,H+2.35,'#e9e9ec',M.schutting);box(3.76,3.98,.04,.14,H+.6,H+2.35,'#e9e9ec',M.schutting);
cil(3.8,1.9,H+2.05,H+2.28,.26,.26,'#2f5a6b',0,20);
// werkkamer
box(0,.015,5.36,DI,H,H+1.2,'#5f6b76');box(1.915,1.93,5.36,DI,H,H+1.2,'#5f6b76'); box(.02,.42,5.4,6.9,H,H+1.05,'#8d867e');box(.02,.42,5.4,6.9,H+1.05,H+1.09,'#a59d94');box(.02,.42,5.4,5.43,H+1.09,H+2.0,'#8d867e');box(.02,.42,6.87,6.9,H+1.09,H+2.0,'#8d867e');box(.02,.42,5.4,6.9,H+1.5,H+1.53,'#8d867e');box(.02,.42,5.4,6.9,H+2.0,H+2.03,'#8d867e');
for(let i=0;i<14;i++){const k=['#3f6fa5','#e2c33d','#6fa04e','#e9e7e1','#a8323a','#22507c'][i%6];box(.12,.36,5.5+i*.09,5.57+i*.09,H+(i%3?1.09:1.53),H+(i%3?1.09:1.53)+.27+(i%4)*.02,k);}
box(1.2,1.9,6.6,8.0,H+.72,H+.75,'#f4f4f2');box(1.5,1.58,6.7,6.78,H,H+.72,KOZ);box(1.5,1.58,7.8,7.88,H,H+.72,KOZ);box(1.72,1.76,7.0,7.65,H+.9,H+1.3,'#17181a');box(1.68,1.8,7.25,7.4,H+.75,H+.9,'#17181a');
box(.72,1.12,7.1,7.55,H+.44,H+.52,'#222326');box(.72,.79,7.1,7.55,H+.55,H+1.15,'#222326');cil(.92,7.32,H+.05,H+.44,.03,.03,'#888888');cil(.92,7.32,H,H+.05,.26,.26,'#222326',0,5);
box(.42,.6,8.24,8.34,H+.1,H+2.4,'#3f6a78',M.schutting);box(1.75,1.9,8.24,8.34,H+.1,H+2.4,'#3f6a78',M.schutting);
// badkamer
box(0,2.48,0,1.71,H,H+.012,'#4d4a47',M.tegel); [[0,.012,0,1.71,'#6b625b'],[2.468,2.48,0,1.71,BEIGE]].forEach(([a,b,c,e,k])=>box(a,b,c,e,H,H+2.49,k,M.wandtegel));
wandX(.01,2.47,0,.012,H,H+2.49,[[.5,1.01,1.45,2.2]],BEIGE,M.wandtegel); wandX(0,2.48,1.698,1.71,H,H+2.49,[[.93,1.89,.02,2.12]],BEIGE,M.wandtegel);
box(0,1.03,.92,1.01,H,H+2.1,'#6b625b',M.wandtegel|WAND); ruit(1.03,1.03,.1,.9,H+.02,H+2.05); box(1.01,1.05,.02,.06,H,H+2.1,'#b9b9b7');
cil(.08,.46,H+.9,H+2.1,.012,.012,'#c9c9c7');box(.08,.35,.45,.47,H+2.08,H+2.1,'#c9c9c7');cil(.35,.46,H+2.04,H+2.08,.11,.11,'#c9c9c7');
box(0,.18,1.01,1.7,H,H+1.15,'#6b625b',M.wandtegel);box(.18,.68,1.18,1.54,H+.22,H+.42,'#fbfbfa');
box(2.0,2.46,.12,1.22,H+.42,H+.82,WENGE,M.plank);box(1.98,2.46,.1,1.24,H+.82,H+.9,'#fbfbfa');box(1.985,2.0,.25,1.1,H+.72,H+.735,'#c9c9c7');box(1.985,2.0,.25,1.1,H+.52,H+.535,'#c9c9c7');
box(2.32,2.46,.12,1.22,H+1.35,H+1.98,'#c8d3d6');box(2.12,2.46,1.28,1.66,H+.3,H+2.0,WENGE,M.plank);
box(-W-.0,B+W,-.62,-.3,5.22,5.5,KOZ); // voor-boeideel
box(-W,B+W,DI+.3,DI+.55,5.22,5.45,KOZ);

// =================== 2e VERDIEPING ===================
g=G.v2; H=5.5;
vloer(H,LAMINAAT,M.plank,[0,.86,2.03,4.02]);
box(-W,B+W,-W,0,H-.15,H,STEEN,M.steen|WAND); box(-W,B+W,DI,DI+W,H-.15,H,STEEN,M.steen|WAND);
const TAN=.7813, hi=d=>H+1.5+TAN*(Math.min(d,8.4-d)-2.06);
const top=(d,x)=> d>4.77?8.25:Math.min(8.25,hi(d));
const prof=(x0,x1,d0,d1,h0,kl,z={})=>{const bp=[d0,3.67,4.77,d1].filter(d=>d>=d0&&d<=d1);for(let i=0;i<bp.length-1;i++){const a=bp[i],b=bp[i+1];if(b-a<1e-3)continue;poly(x0,x1,[[a,h0],[b,h0],[b,top(b-1e-6)],[a,top(a+1e-6)]],kl,WAND,z);}};
// zijmuren (driehoekig)
for(const [a,b,z] of [[-W,0,{l:[STEEN,M.steen|WAND]}],[B,B+W,{r:[STEEN,M.steen|WAND]}]]) poly(a,b,[[0,H-.15],[8.4,H-.15],[8.4,hi(8.4)],[4.2,hi(4.2)],[0,hi(0)]],STUC,WAND,z);
const TS={l:[STUC],r:['#a5a29d',M.steen|WAND]};
prof(1.9,1.99,1.58,3.62,H,STUC,TS); prof(1.9,1.99,3.62,4.47,H+2.1,STUC); prof(1.9,1.99,4.47,4.73,H,STUC); prof(1.9,1.99,4.73,5.58,H+2.1,STUC); prof(1.9,1.99,5.58,7.62,H,STUC);
binnendeurD(3.62,4.47,1.945,H,1); binnendeurD(4.73,5.58,1.945,H);
box(1.99,B,4.55,4.64,H,8.25,STUC,WAND); box(0,B,1.5,1.58,H,hi(1.5)-.01,STUC,WAND);
// dakkapelgevel
box(0,.37,7.6,7.7,H,hi(7.7)-.02,STUC,WAND);box(4.76,B,7.6,7.7,H,hi(7.7)-.02,STUC,WAND);
wandX(.37,4.76,7.62,7.72,H,8.25,[[.5,1.85,.85,2.55],[2.06,4.62,.85,2.55]],STUC,WAND,{a:[KOZ,0]}); 
raam(.5,1.85,7.68,H+.85,H+2.55,[1.2]); raam(2.06,4.62,7.68,H+.85,H+2.55,[2.72,3.95]);
box(.45,1.87,7.5,7.64,H+.8,H+.85,KOZ);box(2.0,4.66,7.5,7.64,H+.8,H+.85,KOZ);
// trap/balustrade
box(.84,.88,1.95,4.02,H+.85,H+.92,KOZ);for(let d=2;d<3.3;d+=.12)box(.85,.87,d,d+.025,H,H+.85,KOZ);box(0,.88,4.02,4.06,H+.85,H+.92,KOZ);for(let x=.05;x<.86;x+=.12)box(x,x+.025,4.03,4.05,H,H+.85,KOZ);
// overloop: wasmachine en bureau
box(.95,1.55,1.6,2.15,H,H+.84,'#f4f4f3');{const c=[1.25,H+.45,-2.155];for(let i=0;i<20;i++){const a=i/20*6.28319,b=(i+1)/20*6.28319,r=.17;quad(c,[c[0]+Math.cos(b)*r,c[1]+Math.sin(b)*r,c[2]],[c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,c[2]],[c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,c[2]],[0,0,-1],'#3d4247',0);}}
box(.03,.75,4.6,6.2,H+.72,H+.75,'#7e756c');box(.1,.5,5.7,6.1,H+.05,H+.65,'#857d76');box(.35,.42,4.7,4.78,H,H+.72,BLAD);box(.35,.42,5.55,5.63,H,H+.72,BLAD);
box(.85,1.25,5.05,5.5,H+.44,H+.52,'#1f2022');box(1.2,1.26,5.05,5.5,H+.55,H+1.25,'#1f2022');cil(1.05,5.28,H,H+.44,.03,.03,'#333333');cil(1.05,5.28,H,H+.05,.26,.26,'#1f2022',0,5);
// slaapkamer achter: bed + bureau, behang groen
poly(B-.012,B,[[4.64,H],[7.6,H],[7.6,hi(7.6)-.02],[4.77,8.2],[4.64,8.2]],'#3f7d67',M.blad); box(4.17,5.1,4.75,6.75,H,H+.56,'#e6e5e1');box(4.15,4.17,4.75,6.75,H,H+.06,'#f3f2ef');for(const d of [4.77,5.77])for(const h of [.07,.31])box(4.145,4.17,d,d+.96,H+h,H+h+.21,'#f5f4f1');box(4.145,4.2,4.75,6.75,H+.55,H+.63,'#f5f4f1');box(4.15,5.12,4.68,4.74,H,H+.86,'#f5f4f1');box(4.15,5.12,6.75,6.79,H,H+.63,'#f5f4f1');box(4.2,5.08,4.8,6.72,H+.56,H+.7,'#f7f8f6');box(4.27,5.02,4.78,5.2,H+.62,H+.8,'#fbfbfa');
box(2.7,4.05,4.68,5.2,H+.72,H+.76,'#f5f4f1');box(2.7,3.1,4.7,5.18,H,H+.72,'#f5f4f1');box(4.0,4.04,4.7,5.18,H,H+.72,'#f5f4f1');box(3.4,3.8,5.3,5.7,H+.42,H+.5,'#b9babb');box(2.8,3.9,6.0,7.2,H,H+.015,'#a9abac',M.tapijt);
// slaapkamer voor: hoogslaper + bureau, blauwe wand
poly(B-.012,B,[[1.58,H],[4.55,H],[4.55,8.2],[3.6,8.2],[1.58,hi(1.58)-.02]],'#6b9bb0',0); box(3.1,5.12,3.6,4.52,H+1.55,H+1.68,'#f3f2ef');box(3.1,5.12,3.6,3.64,H+1.55,H+1.95,'#f3f2ef');box(3.1,3.14,3.6,4.52,H,H+1.95,'#f3f2ef');box(3.2,5.05,3.68,4.5,H+1.68,H+1.8,'#e6edf0');
box(3.2,5.1,3.75,4.5,H+.72,H+.76,'#f5f4f1');box(4.55,5.1,3.8,4.48,H,H+.72,'#eceded');[[.04,.3],[.34,.5],[.53,.69]].forEach(([a,b],i)=>{box(4.58,5.07,3.785,3.8,H+a,H+b,'#cfd1d3');const h=H+(a+b)/2,s=i===1?-1:1;box(4.72,4.92,3.777,3.785,h-.008,h+.008,'#1f2124');drie([4.82-s*.13,h,-3.776],[4.82-s*.07,h+.035,-3.776],[4.82-s*.07,h-.035,-3.776],[0,0,1],'#1f2124',0,[.9,.9,.9]);drie([4.82-s*.13,h,-3.776],[4.82-s*.07,h-.035,-3.776],[4.82-s*.07,h+.035,-3.776],[0,0,1],'#1f2124',0,[.9,.9,.9]);});box(3.95,5.0,1.62,2.05,H,H+.45,'#f3f2ef');box(3.95,5.0,1.62,2.05,H+.45,H+.5,'#b4b3ae',M.tapijt);
box(2.2,3.3,1.64,2.05,H,H+.6,'#f3f2ef');


// =================== SPEELGOED (naar de foto's) ===================
function bol(x,d,h,r,kl,fx=1,fh=1,fd=1,mat=0){const N=8,Q=14,p=(i,j)=>{const t=i/N*Math.PI,a=j/Q*6.28319;return[x+Math.sin(t)*Math.cos(a)*r*fx,h+Math.cos(t)*r*fh,-d+Math.sin(t)*Math.sin(a)*r*fd]};
  for(let i=0;i<N;i++)for(let j=0;j<Q;j++){const t=(i+.5)/N*Math.PI,a=(j+.5)/Q*6.28319,k=typeof kl==='function'?kl(i,j):kl;quad(p(i+1,j+1),p(i+1,j),p(i,j),p(i,j+1),[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)],k,mat,{cel:9});}
  occ.push({g,b:[x-r*fx*.7,x+r*fx*.7,h-r*fh*.7,h+r*fh*.7,-d-r*fd*.7,-d+r*fd*.7]});}
const schijf=(c,r,n,as,kl)=>{for(let i=0;i<24;i++){const q=t=>{const a=t/24*6.28319,u=Math.cos(a)*r,v=Math.sin(a)*r;return as==='x'?[c[0],c[1]+v,c[2]+u]:as==='y'?[c[0]+u,c[1],c[2]+v]:[c[0]+u,c[1]+v,c[2]]};let a=q(i),b=q(i+1);const w=norm(c,a,b);if(w[0]*n[0]+w[1]*n[1]+w[2]*n[2]<0)[a,b]=[b,a];quad(c,a,b,b,n,kl,0,{cel:9});}};
const voetbal=(i,j)=>(i%3===1&&(j+i)%5<2)||i===0||i===7?'#26282b':'#f6f5f1';
g=G.v1;
// slaapkamer 1: poppenhuis en knuffels
box(2.75,3.4,.2,.6,2.75,3.25,'#f5f4f2');poly(2.7,3.45,[[.15,3.25],[.65,3.25],[.4,3.55]],'#4a6fb0');[[2.85,2.85],[3.1,2.85],[2.85,3.05],[3.1,3.05]].forEach(([x,h])=>box(x,x+.17,.6,.605,h,h+.14,'#8fb4d8'));
 // knuffelleeuw en vriendje aan het voeteneind
bol(4.9,1.74,3.36,.12,'#b97a35',1,.9,1.3);bol(4.86,1.95,3.45,.115,'#a5642a');bol(4.86,2.0,3.45,.08,'#dba35c');bol(4.99,2.12,3.33,.09,'#b9a48c',1,.9,1.2);bol(4.97,2.28,3.4,.075,'#c9b69e');
// dekbed met roze hartjes
const vlak=(P,h,kl)=>{for(let i=1;i<P.length-1;i++){const [a,b,c]=[P[0],P[i],P[i+1]].map(p=>[p[0],h,-p[1]]);const n=norm(a,b,c);n[1]>0?drie(a,b,c,[0,1,0],kl,0,[.95,.95,.95]):drie(a,c,b,[0,1,0],kl,0,[.95,.95,.95]);}};
const hart=(x,d,h,r,kl,t=0)=>{const P=[];for(let i=0;i<14;i++){const a=i/14*6.28319,u=16*Math.sin(a)**3/17,v=(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/17;P.push([x+(u*Math.cos(t)-v*Math.sin(t))*r,d+(u*Math.sin(t)+v*Math.cos(t))*r]);}vlak([[x,d],...P,P[0]],h,kl);};
for(let i=0;i<9;i++)for(let j=0;j<6;j++){const x=4.31+j*.14+(i%2)*.07,d=1.68+i*.155;if(x<5.05)hart(x,d,3.253,.034,['#dd8b97','#e9a9ae','#c97484'][(i+j)%3],(i*j%5-2)*.15);}
for(let j=0;j<5;j++)for(let i=0;i<2;i++)hart(4.36+j*.14+(i%2)*.06,3.1+i*.15,3.353,.032,'#e09aa4',.2);
for(let i=0;i<9;i++)box(4.227,4.231,1.68+i*.155,1.72+i*.155,3.15,3.19,'#dd8b97',0,{geenOcc:true,cel:9});
[4.4,4.66].forEach(x=>{bol(x+.08,3.44,3.5,.055,'#ffffff',1.2,.8,.3);bol(x+.15,3.44,3.49,.045,'#ffffff',1.2,.8,.3);}); // wolkjes in het hoofdeind
box(4.78,5.1,1.02,1.34,2.75,3.0,'#c99aa5',M.tapijt);box(4.82,5.05,1.08,1.28,3.0,3.03,'#efe9dd');box(4.42,4.7,.4,.62,3.24,3.33,'#cf93a4');box(4.86,5.02,.42,.52,3.24,3.4,'#e56fa3');bol(4.94,.47,3.48,.07,'#f08bb8',1,1.2,.4);
box(4.45,4.72,.98,1.02,3.05,3.35,'#f5f4f1');box(4.45,4.72,1.02,1.26,3.02,3.06,'#f5f4f1');
// grote bed: bloemen, slierten en een hart op het dekbed
{const h=2.75+.663,K='#c9c6c1';[[3.35,5.9],[3.75,6.6],[3.4,7.0],[4.05,6.0],[3.9,7.0],[3.25,6.4]].forEach(([x,d],i)=>{for(let k=0;k<6;k++){const a=k/6*6.28+i;vlak([[x,d],[x+Math.cos(a-.3)*.07,d+Math.sin(a-.3)*.07],[x+Math.cos(a)*.115,d+Math.sin(a)*.115],[x+Math.cos(a+.3)*.07,d+Math.sin(a+.3)*.07]],h,k%2?K:'#d6d3ce');}});
 for(let i=0;i<46;i++){const t=i/46,d=5.68+t*1.44,x=4.36+Math.sin(t*26)*.05,e=5.68+(i+1)/46*1.44,y=4.36+Math.sin((i+1)/46*26)*.05;vlak([[x,d],[y,e],[y+.018,e],[x+.018,d]],h,'#8f8c8c');}hart(4.2,6.4,h,.07,'#a9a6a4',1.57);
 [5.95,6.85].forEach(d=>{box(5.0,5.08,d,d+.08,3.87,3.96,'#f3f3f0');cil(5.02,d+.04,3.96,4.12,.008,.008,'#b9b9b7',0,6,false);});cil(5.05,6.4,3.87,3.98,.025,.035,'#e8e6e0',0,10,false);struik(5.05,6.4,4.04,.05,.05,.05,'#c4412f');}
// werkkamer: rode racefiets op de kast
schijf([.2,4.98,-5.75],.16,[1,0,0],'x','#c3372f');schijf([.2,4.98,-6.2],.16,[1,0,0],'x','#c3372f');box(.19,.215,5.75,6.2,5.08,5.12,'#c3372f');
g=G.v2;
// overloop: gitaar
box(1.99,1.996,1.6,3.56,5.5,6.62,'#a9a7a4',M.steen);
bol(1.68,7.25,5.78,.17,'#c07a3a',.55,1.05,1);bol(1.7,7.25,6.02,.12,'#c07a3a',.55,1,1);box(1.7,1.74,7.22,7.28,6.1,6.6,'#5b3a22');
// slaapkamer 4: tijger, jungle, voetbalzitzak
schijf([2.45,7.05,-4.655],.34,[0,0,-1],'z','#26221f');schijf([2.45,7.02,-4.665],.27,[0,0,-1],'z','#d9812f');schijf([2.45,6.93,-4.675],.13,[0,0,-1],'z','#f2e6d4');[[-.1,.08],[.1,.08]].forEach(([a,b])=>schijf([2.45+a,7.05+b,-4.68],.035,[0,0,-1],'z','#f5d54a'));[-.18,-.09,0,.09,.18].forEach(a=>box(2.45+a-.012,2.45+a+.012,4.672,4.678,7.17,7.26,'#26221f'));
for(let i=0;i<46;i++){const d=4.8+rnd()*2.4,h=5.6+rnd()*(d<5.6?2.2:1.0);box(5.15,5.157,d,d+.07+rnd()*.06,h,h+.06+rnd()*.05,['#f0a63c','#e9ede6','#8fb7c9','#d8d052','#cf6b3a'][i%5],0,{geenOcc:true,cel:9});}
bol(2.75,7.2,5.72,.27,voetbal,1,.8,1);// tijgerknuffel op het bed, dekbed met autootjes en heuveltjes, oranje racebaan, bal en beer op het bureau
bol(4.92,6.45,6.32,.12,(i,j)=>i%3===1?'#4a3020':'#d9812f',1,1.1,1);bol(4.9,6.42,6.53,.1,(i,j)=>i%4===1?'#4a3020':'#e08a35');bol(4.83,6.4,6.5,.05,'#f3e6d2');bol(4.86,6.33,6.62,.035,'#d9812f');bol(4.86,6.52,6.62,.035,'#d9812f');
{const h=6.203,KL=['#d8cf45','#59626c','#49a883','#94b4bb','#7d868d'];let q=0;for(let i=0;i<9;i++)for(let j=0;j<5;j++){const x=4.29+j*.18+(i%2)*.06,d=5.3+i*.155;if(x>5.03||(x>4.78&&d>6.28))continue;const kl=KL[q%5];if(q++%4===2){vlak([[x-.05,d-.06],[x-.05,d+.06],[x,d+.06],[x,d-.06]],h,kl);vlak([[x,d-.035],[x,d+.03],[x+.035,d+.02],[x+.035,d-.025]],h,kl);[-.032,.032].forEach(o=>vlak([[x-.062,d+o-.014],[x-.062,d+o+.014],[x-.04,d+o+.014],[x-.04,d+o-.014]],h+.002,'#30353b'));}else{const P=[];for(let k=0;k<=8;k++){const a=k/8*Math.PI;P.push([x-.02+Math.sin(a)*.045,d+Math.cos(a)*.06]);}vlak(P,h,kl);}}
 for(let j=0;j<4;j++){const P=[];for(let k=0;k<=8;k++){const a=k/8*Math.PI;P.push([4.37+j*.17+Math.sin(a)*.045,5.0+(j%2)*.1+Math.cos(a)*.06]);}vlak(P,6.303,KL[j]);}}
for(let i=0;i<20;i++){const a=i/20*5.2+.5;box(4.32+Math.cos(a)*.0-.05,4.32+.05,6.98+Math.cos(a)*.2-.03,6.98+Math.cos(a)*.2+.03,5.74+Math.sin(a)*.22-.03,5.74+Math.sin(a)*.22+.03,'#e8622a',0,{geenOcc:true,cel:9});}
bol(3.9,4.86,6.37,.11,voetbal);bol(3.25,4.85,6.34,.07,'#c98a45');bol(3.25,4.87,6.45,.055,'#d79a52');box(3.2,3.3,4.83,4.93,6.49,6.505,'#1f2124');box(3.4,3.7,4.9,5.1,6.26,6.285,'#2f7fb8');
[[2.95,6.15],[3.3,6.3],[3.65,6.12],[3.1,6.6],[3.5,6.7],[3.8,6.5],[2.95,6.95],[3.35,7.05],[3.7,7.0]].forEach(([x,d])=>{const P=[];for(let k=0;k<10;k++){const a=k/10*6.283;P.push([x+Math.cos(a)*.045,d+Math.sin(a)*.045]);}vlak(P,5.517,'#eef0ef');});
// slaapkamer 5: treinbaan en voetbalzitzak
for(let i=0;i<30;i++){const a=i/30*6.28319,x=2.75+Math.cos(a)*.55,d=2.75+Math.sin(a)*.36;box(x-.035,x+.035,d-.035,d+.035,5.5,5.515,i%2?'#4a4d52':'#6b6f75',0,{geenOcc:true,cel:9});}
[[2.75,2.39,'#f0b429'],[2.93,2.41,'#3a3d42'],[3.09,2.47,'#f0b429']].forEach(([x,d,k])=>box(x-.07,x+.07,d-.035,d+.035,5.52,5.62,k,0,{geenOcc:true,cel:9}));
bol(4.75,2.75,5.72,.28,voetbal,1,.8,1);
// slaapkamer 5: ladder, tekeningen op de hoogslaper, dekbed, prikbord, vis, speelgoed op de kist
for(const h of [.3,.62,.94,1.26])box(2.98,3.1,3.66,4.1,5.5+h,5.53+h,'#f5f4f1',0,{geenOcc:true});[3.62,4.1].forEach(d=>box(2.98,3.12,d,d+.04,5.5,7.5,'#f5f4f1',0,{geenOcc:true}));
[[3.3,3.55,'#fbf6e6','#e2574c'],[3.65,4.0,'#dff0e2','#4f9a4b'],[4.35,4.6,'#7cc3b4','#f0a63c'],[4.68,4.88,'#f4cf4a','#2f5bb0']].forEach(([a,b,k,q])=>{box(a,b,3.59,3.6,7.12,7.4,k,0,{geenOcc:true,cel:9});box(a+.05,b-.05,3.585,3.59,7.3,7.35,q,0,{geenOcc:true,cel:9});box(a+.07,a+.13,3.585,3.59,7.17,7.25,q,0,{geenOcc:true,cel:9});});
for(let i=0;i<10;i++)for(let j=0;j<4;j++)box(3.32+i*.17,3.36+i*.17,3.78+j*.17,3.82+j*.17,7.3,7.304,['#6b9bb0','#26365f','#f0a63c'][(i+j)%3],0,{geenOcc:true,cel:9});box(4.65,5.0,3.75,4.45,7.3,7.42,'#f6f6f4');
box(3.35,3.75,4.535,4.55,6.45,6.85,'#26282c',0,{geenOcc:true});[[3.38,6.66,'#7cc3b4'],[3.38,6.48,'#f0c95a'],[3.57,6.6,'#e99ab0']].forEach(([x,h,k])=>box(x,x+.14,4.53,4.535,h,h+.16,k,0,{geenOcc:true,cel:9}));
bol(4.35,4.2,6.34,.1,'#d8362f',1.5,.8,.4);bol(4.18,4.2,6.36,.05,'#d8362f',.8,1.6,.4);
cil(3.85,4.1,5.5,5.9,.02,.02,'#e8e8e4',0,8,false);cil(3.85,4.1,5.5,5.53,.2,.2,'#f1f1ee',0,5,false);box(3.67,4.03,3.93,4.27,5.9,5.95,'#f6f5f2');box(3.67,4.03,4.24,4.28,5.95,6.2,'#f6f5f2');
bol(2.35,1.84,6.17,.07,'#f2efe9',1.3,1,1);bol(2.35,1.76,6.18,.04,'#f2efe9');[[2.62,'#e8792a'],[2.95,'#f0b429'],[3.12,'#d8362f']].forEach(([x,k])=>{box(x,x+.13,1.8,1.88,6.12,6.19,k);box(x+.02,x+.07,1.8,1.88,6.19,6.23,'#33373c');});box(2.78,2.85,1.78,1.85,6.1,6.17,'#4f9a4b');
box(2.65,2.8,1.625,1.64,5.92,5.94,'#1f2124');for(let i=0;i<40;i++)box(3.98+(i%10)*.1,3.995+(i%10)*.1,1.66+Math.floor(i/10)*.1,1.675+Math.floor(i/10)*.1,6.0,6.003,'#f3f2ee',0,{geenOcc:true,cel:9});
g=G.bg;
// keuken: prullenbak met daarnaast de kattenbakjes, tegenover het fornuis; op de vensterbank tulpen
cil(4.97,.86,0,.62,.15,.16,'#b9bcbe',0,22);cil(4.97,.86,.62,.68,.165,.15,'#2b2d30',0,22);
box(4.72,5.12,1.2,1.92,0,.008,'#5f7a82');[1.38,1.74].forEach((d,i)=>{const k=i?'#d9674a':'#4a7fb5';cil(4.93,d,.008,.06,.13,.1,k,0,20,false);cil(4.93,d,.06,.066,.085,.085,'#8a5a38',0,16,false);});
g=G.v2;
g=G.tuin;
// berging: fietsen, tuin: bal
[[.75,19.2,'#c3372f'],[.75,19.95,'#3a67b5']].forEach(([x,d,k])=>{[[-.0],[.62]].forEach(([o])=>{cil(x-.35+o*1.1,d,0,.02,.01,.01,'#222222',0,6,false);for(let i=0;i<18;i++){const a=i/18*6.28319;const X=x-.35+o*1.1+Math.cos(a)*.22,Y=.24+Math.sin(a)*.22;box(X-.035,X+.035,d-.015,d+.015,Y-.025,Y+.025,'#24262a',0,{geenOcc:true,cel:9});}});box(x-.35,x+.33,d-.015,d+.015,.4,.44,k);box(x-.1,x-.06,d-.015,d+.015,.24,.62,k);box(x-.17,x+.02,d-.05,d+.05,.62,.66,'#24262a');box(x+.29,x+.33,d-.015,d+.015,.24,.72,k);box(x+.28,x+.34,d-.17,d+.17,.72,.75,'#24262a');});
bol(2.6,15.2,.05,.13,voetbal);
// trampoline achter in de hoek (foto 2 en 47): zwart, met hoge palen en een net
{const X=4.32,D=21.62,R=.88,Z='#1d1f23',N=24,p=(r,i)=>[X+Math.cos(i/N*6.28319)*r,D+Math.sin(i/N*6.28319)*r],los={geenOcc:true,cel:9};
 schijf([X,.6,-D],.7,[0,1,0],'y','#2a2d33');
 for(let i=0;i<N;i++){const a=p(.7,i),b=p(.7,i+1),c=p(R,i+1),e=p(R,i),q=(v,h)=>[v[0],h,-v[1]];
  quad(q(a,.61),q(e,.61),q(c,.61),q(b,.61),[0,1,0],i%2?'#3c4148':'#33383f',0,{cel:9});quad(q(e,.53),q(e,.61),q(c,.61),q(c,.53),[Math.cos((i+.5)/N*6.28),0,-Math.sin((i+.5)/N*6.28)],Z,0,{cel:9});
  const m=p(R-.02,i);box(m[0]-.004,m[0]+.004,m[1]-.004,m[1]+.004,.62,2.2,'#3a3e45',0,los);
  for(const h of [1.0,1.4,1.8,2.2]){const n=p(R-.02,i+1);const lo=[Math.min(m[0],n[0])-.004,Math.max(m[0],n[0])+.004,Math.min(m[1],n[1])-.004,Math.max(m[1],n[1])+.004];if(h===2.2)drie([m[0],h,-m[1]],[n[0],h,-n[1]],[n[0],h+.025,-n[1]],[0,1,0],Z,0,[.8,.8,.8]);}}
 for(let i=0;i<6;i++){const m=p(R,i*4+2);cil(m[0],m[1],-.08,2.25,.025,.025,Z,0,8,false);bol(m[0],m[1],2.27,.04,Z);occ.pop();}
 for(let i=0;i<3;i++){const a=p(R,i*8+2),b=p(R,i*8+6);box(Math.min(a[0],b[0]),Math.max(a[0],b[0])+.02,Math.min(a[1],b[1]),Math.min(a[1],b[1])+.03,-.08,-.05,Z,0,los);}}

// =================== DAK ===================
g=G.dak;
const T=.24, DZ={b:[PANNEN,M.pan],o:[PLAFOND,0],s:[KOZ,0]};
const helling=(x0,x1,a,b)=>poly(x0,x1,[[a,hi(a)],[b,hi(b)],[b,hi(b)+T],[a,hi(a)+T]],KOZ,0,{...DZ,b:[b<=4.2?PANVOOR:PANNEN,M.pan]});
const X0=-W,X1=B+W;
helling(X0,3.04,-.55,4.2);helling(4.02,X1,-.55,4.2);helling(3.04,4.02,-.55,1.97);helling(3.04,4.02,2.91,4.2);
const DK0=.25,DK1=4.88;
helling(X0,DK0,4.2,8.95);helling(DK1,X1,4.2,8.95);helling(DK0,DK1,4.2,4.77);helling(DK0,DK1,7.72,8.95);
box(X0,X1,4.1,4.3,hi(4.2)+T-.06,hi(4.2)+T+.07,'#4a4c4f'); // nok
box(0,B,3.66,4.8,8.25,8.3,PLAFOND);
// dakkapel: dak en wangen
box(DK0-.1,DK1+.1,4.4,7.95,8.25,8.5,KOZ,0,{b:['#6d7073',0],o:[PLAFOND,0]});
poly(DK0,.37,[[4.77,8.25],[7.72,8.25],[7.72,hi(7.72)]],STUC,0,{l:['#dfe0dd',M.schutting]});poly(4.76,DK1,[[4.77,8.25],[7.72,8.25],[7.72,hi(7.72)]],STUC,0,{r:['#dfe0dd',M.schutting]});
// Velux
{const p=(x,d,t)=>[x,hi(d)+t,-d];const f=(x0,x1,a,b)=>poly(x0,x1,[[a,hi(a)-.01],[b,hi(b)-.01],[b,hi(b)+T+.07],[a,hi(a)+T+.07]],'#8a8c8e',0,{o:[KOZ,0],s:[KOZ,0]});
 f(3.04,3.12,1.97,2.91);f(3.94,4.02,1.97,2.91);f(3.12,3.94,1.97,2.05);f(3.12,3.94,2.83,2.91);
 glas.push({g,q:[p(3.12,2.05,T),p(3.94,2.05,T),p(3.94,2.83,T),p(3.12,2.83,T)],n:[0,.79,.61]});}
// 8 zonnepanelen op het voordakvlak
const pan=(x,a,b)=>poly(x,x+1.02,[[a,hi(a)+T+.06],[b,hi(b)+T+.06],[b,hi(b)+T+.1],[a,hi(a)+T+.1]],'#1a2130',M.paneel);
const pan2=(x,a,b)=>poly(x,x+1.7,[[a,hi(a)+T+.06],[b,hi(b)+T+.06],[b,hi(b)+T+.1],[a,hi(a)+T+.1]],'#1a2130',M.paneel);
for(let i=0;i<5;i++)pan(.02+i*1.05,-.05,1.3); for(let i=0;i<3;i++)pan2(.75,1.38+i*.83,2.17+i*.83);
cil(-.05,2.9,hi(2.9)+.15,hi(2.9)+1.05,.09,.09,'#a9adaf');cil(-.05,2.9,hi(2.9)+1.0,hi(2.9)+1.15,.13,.06,'#55585a');

// =================== TUIN ===================
g=G.tuin; const TL=-.16,TR=5.3,V=-.08;
box(TL,TR,DI+W,12.26,-.2,V,'#6f7072',M.tegel); box(2.07,TR,18.3,22.6,-.2,V,'#6f7072',M.tegel); box(3.2,4.4,12.26,18.3,-.2,V,'#857d77',M.klinker);
box(.52,3.2,12.26,17.4,-.2,V+.02,'#75835a',M.gras,{cel:.5}); box(.52,3.2,17.4,18.3,-.2,.1,'#5b4c3f'); box(TL,.52,10.7,18.3,-.2,.1,'#5b4c3f'); box(4.4,TR,12.26,18.3,-.2,.1,'#5b4c3f');
box(.48,.54,10.7,17.4,-.2,.14,'#77787a');box(.52,3.2,17.38,17.44,-.2,.14,'#77787a');box(4.38,4.44,12.26,18.3,-.2,.14,'#77787a');box(4.4,TR,12.2,12.26,-.2,.14,'#77787a');box(TL,.52,10.64,10.7,-.2,.14,'#77787a');
// schuttingen
const HK='#9a8f80'; box(TL-.06,TL,11.6,18.3,-.2,1.75,HK,M.schutting); box(TR,TR+.06,DI+W,22.6,-.2,1.8,HK,M.schutting); box(3.2,TR+.06,22.6,22.66,-.2,1.85,HK,M.schutting); box(2.07,2.2,22.55,22.66,-.2,1.9,HK); box(2.2,3.1,22.6,22.64,-.15,1.8,'#8b7f70',M.schutting); box(3.1,3.2,22.55,22.66,-.2,1.9,HK);
box(-.3,-.16,DI+W,11.6,-.2,2.74,STEEN,M.steen); // muur van de aanbouw van nummer 2
// berging
{const s=[STEEN,M.steen|WAND]; const [a,b,c,e]=[TL,2.07,18.36,22.6];
 box(a,b,c,c+.1,-.2,2.28,'#d8d2ca',WAND,{v:s});box(a,b,e-.1,e,-.2,2.28,'#d8d2ca',WAND,{a:s});box(a,a+.1,c+.1,e-.1,-.2,2.28,'#d8d2ca',WAND,{l:s});
 wandD(b-.1,b,c+.1,e-.1,-.2,2.28,[[20.75,21.6,.15,2.25]],'#d8d2ca',WAND,{r:s}); 
 box(a+.1,b-.1,c+.1,e-.1,-.2,-.04,'#b9b8b5'); box(a-.08,b+.08,c-.08,e+.08,2.28,2.44,KOZ); box(a+.02,b-.02,c+.02,e-.02,2.44,2.5,'#8c8a52',M.blad);
 box(a+.15,a+.55,c+.2,c+1.5,0,1.8,'#a89478');}
// beplanting
for(let i=0;i<9;i++) struik(.12+rnd()*.1,11.1+i*.85,.85+rnd()*.35,.38,.85+rnd()*.25,.55,['#4f6f39','#5d7c42','#46653a'][i%3]);
struik(.9,17.85,.6,.45,.6,.4,'#55753d');struik(1.8,17.9,.35,.4,.35,.35,'#6d8a48');struik(2.7,17.85,.8,.42,.8,.4,'#4c6d38');
[['#7e8f4a',.55],['#b07a3c',.45],['#5a783d',.5],['#a8693a',.42],['#87964c',.6],['#5f7f43',.45],['#b98a4c',.4],['#8b9a4e',.8]].forEach(([k,r],i)=>struik(4.85,12.65+i*.74,r*.9,.4,r,.42,k));
// tuinmeubelen
box(.75,1.6,9.35,11.15,.64,.68,'#a39c90',M.plank);[[.77,9.37],[1.52,9.37],[.77,11.07],[1.52,11.07]].forEach(([x,d])=>box(x,x+.07,d,d+.07,V,.64,'#4d5358'));
[[1.95,9.8,1],[1.95,10.7,1],[.4,9.8,-1],[.4,10.5,-1]].forEach(([x,d,r])=>{box(x-.22,x+.22,d-.24,d+.24,.34,.38,'#6d6a64');const q=r>0?x+.2:x-.24;box(q,q+.04,d-.24,d+.24,.38,1.0,'#6d6a64');box(x-.2,x-.17,d-.22,d-.19,V,.34,'#3d4043');box(x+.17,x+.2,d-.22,d-.19,V,.34,'#3d4043');box(x-.2,x-.17,d+.19,d+.22,V,.34,'#3d4043');box(x+.17,x+.2,d+.19,d+.22,V,.34,'#3d4043');});
[9.7,10.9].forEach(d=>{box(4.25,5.0,d-.36,d+.36,.18,.42,'#dedbd4',M.tapijt);box(4.9,5.06,d-.36,d+.36,.3,.85,'#dedbd4',M.tapijt);box(4.2,5.08,d-.42,d-.36,V,.6,'#3e4246');box(4.2,5.08,d+.36,d+.42,V,.6,'#3e4246');});
cil(4.95,11.65,V,2.5,.025,.025,'#6a6d70',0,8,false);cil(4.95,11.65,1.2,2.45,.16,.05,'#c8b59c',0,10);
cil(2.75,12.0,V,.95,.17,.3,'#bfb6a8',0,18);struik(2.75,12.0,1.1,.28,.3,.28,'#7b8558');
// voortuin
box(TL,TR,-3.1,-W,-.2,V,'#85807b',M.tegel); 
box(2.0,5.15,-3.1,-2.3,-.2,.32,'#85837f',M.klinker);box(2.12,5.03,-2.98,-2.42,.32,.35,'#5b4c3f');struik(2.75,-2.7,.72,.62,.62,.5,'#5f7440');struik(3.7,-2.7,.45,.55,.3,.35,'#6d8b45');struik(4.6,-2.7,.5,.55,.35,.35,'#58743c');
box(TL,.36,-3.1,-1.4,-.2,.25,'#85837f',M.klinker);struik(.1,-2.3,.45,.3,.35,.75,'#7a9148');
cil(.55,-.75,V,.37,.24,.31,'#34373a',0,24);cil(.55,-.75,.37,.82,.31,.25,'#34373a',0,24);
box(2.75,4.6,-1.0,-.4,.2,.42,'#d9d5cd',M.tapijt);box(2.75,4.6,-.5,-.36,.42,.78,'#d9d5cd',M.tapijt);box(2.68,2.75,-1.02,-.36,V,.6,'#3e4246');box(4.6,4.67,-1.02,-.36,V,.6,'#3e4246');
cil(4.98,-.7,V,.75,.2,.27,'#2b2d2f',0,18);struik(4.98,-.7,.95,.25,.25,.25,'#7d8a4c');

// =================== OMGEVING (naar luchtfoto en Street View) ===================
g=G.terrein;
const TK={cel:2.5,geenOcc:true}, XL=-28, XR=38.5, GRAS='#77855c', PAD='#837f7a';
box(XL,XR,-5.2,-3.1,-.5,-.1,PAD,M.klinker,TK); // pad langs het water
box(XL,XR,-7.6,-5.2,-.6,-.12,GRAS,M.gras,TK);
poly(XL,XR,[[-7.6,-.12],[-10.6,-.75],[-10.6,-1.2],[-7.6,-1.2]],GRAS,M.gras);
box(XL,XR,-17.2,-10.4,-1.3,-.72,'#566a74',M.water,TK);
poly(XL,XR,[[-17,-.75],[-20,-.12],[-20,-1.2],[-17,-1.2]],GRAS,M.gras); box(XL,XR,-25,-20,-.6,-.12,GRAS,M.gras,TK); box(XL,XR,-27.5,-25,-.6,-.1,PAD,M.klinker,TK);
// plattegrond van de buren, alleen zichtbaar als een verdieping is opengeklapt
box(-6.07,-.3,-W,DI+W,-.13,-.1,'#a9b0b0',0,TK);box(5.47,34.4,-W,DI+W,-.13,-.1,'#a9b0b0',0,TK);
// steeg naast nummer 2, brandgang en parkeerplein achter
const HK2=-6.07; // buitenkant kopgevel nummer 2
box(-9.3,HK2-.5,-3.1,24.6,-.5,-.1,PAD,M.klinker,TK); box(HK2-.5,HK2,-3.1,22.66,-.5,-.12,GRAS,M.gras,TK);
box(XL,-9.3,-3.1,24.6,-.5,-.14,'#8f8d88',M.tegel,TK); box(HK2,-.3,-3.1,22.66,-.5,-.12,'#8f8d88',M.tegel,TK);
box(-9.3,XR,22.66,24.6,-.5,-.1,PAD,M.klinker,TK); box(XL,XR,24.6,40,-.5,-.1,'#7f7a75',M.klinker,TK);
box(5.47,34.4,-3.1,22.66,-.5,-.12,'#8b8781',M.tegel,TK);box(34.4,XR,-3.1,22.66,-.5,-.12,GRAS,M.gras,TK);box(-.3,5.47,-3.1,22.66,-.5,-.2,'#77736d',0,TK);
// riet: dichte winterkraag aan de huiskant, dun aan de overkant
for(let i=0;i<8200;i++){const over=i>7400,x=XL+1+rnd()*(XR-XL-2),d=over?-17-rnd()*.8:-8.3-rnd()*2.6;
  if(!over&&rnd()<.25+.3*Math.sin(x*.8+1.3)*Math.sin(x*.31))continue;
  const gr=over?-.75:-.12-(-7.6-d)*.21,h=gr+(over?.5+rnd()*.5:.85+rnd()*1.0)*(1-.3*Math.max(0,Math.sin(x*.9))),b=.014+rnd()*.016,a=rnd()*3.14,dx=Math.cos(a)*b,dz=Math.sin(a)*b,t=(rnd()-.35)*.35,u=(rnd()-.5)*.3;
  const k=tint(['#cdb585','#b99d6b','#d8c596','#a88e60','#c2ab7e'][i%5],.8+rnd()*.35);
  drie([x-dx,gr-.1,-d-dz],[x+dx,gr-.1,-d+dz],[x+t,h,-d+u],[0,.75,.66],k,0,[.3,.3,1]);
  if(i%3===0)drie([x+t-.03,h-.05,-d+u],[x+t+.03,h-.05,-d+u],[x+t+.06,h+.17,-d+u],[0,.75,.66],tint('#a58763',.8+rnd()*.4),0,[.8,.8,1]);}
// gras- en bladsprieten
for(let i=0;i<2600;i++){const x=XL+1+rnd()*(XR-XL-2),d=rnd()<.7?-5.25-rnd()*2.6:-20.2-rnd()*4.5,h=.05+rnd()*.1,b=.012,a=rnd()*3;drie([x-Math.cos(a)*b,-.13,-d-Math.sin(a)*b],[x+Math.cos(a)*b,-.13,-d+Math.sin(a)*b],[x+(rnd()-.5)*.08,-.12+h,-d+(rnd()-.5)*.08],[0,1,0],tint(i%9?'#7f9158':'#a5733f',.8+rnd()*.4),0,[.55,.55,1]);}
// takken en bomen
function tak(p,q,r0,r1,k){const v=[0,1,2].map(i=>q[i]-p[i]),l=Math.hypot(...v)||1,n=v.map(u=>u/l),up=Math.abs(n[1])>.9?[1,0,0]:[0,1,0];let a=[n[1]*up[2]-n[2]*up[1],n[2]*up[0]-n[0]*up[2],n[0]*up[1]-n[1]*up[0]];const L=Math.hypot(...a);a=a.map(u=>u/L);const b=[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]];
  const m=r0>.05?6:3,R=(c,r,i)=>[0,1,2].map(u=>c[u]+(a[u]*Math.cos(i/m*6.28319)+b[u]*Math.sin(i/m*6.28319))*r);
  for(let i=0;i<m;i++){const h=(i+.5)/m*6.28319,N=[0,1,2].map(u=>a[u]*Math.cos(h)+b[u]*Math.sin(h));drie(R(p,r0,i),R(p,r0,i+1),R(q,r1,i),N,k,0,[.8,.8,.9]);if(r1>.008)drie(R(q,r1,i),R(p,r0,i+1),R(q,r1,i+1),N,k,0,[.9,.8,.9]);}}
function blaadje(c,l,k){const n=[rnd()-.5,rnd()*.8+.2,rnd()-.5],L=Math.hypot(...n),a=rnd()*6;const P=t=>[c[0]+Math.cos(a+t)*l,c[1]+Math.sin(a*1.7+t)*l*.7,c[2]+Math.sin(a+t)*l];drie(P(0),P(2.1),P(4.2),n.map(u=>u/L),k,0,[.9,.9,.9]);}
function boom(x,d,h,kroon,bladKl,dicht=1){const st='#6a5d50';const top=[x+(rnd()-.5)*.4,h*.38,-d];tak([x,-.2,-d],top,.05*h*.55,.036*h*.5,st);
  const groei=(p,dir,l,r,n)=>{const q=[0,1,2].map(i=>p[i]+dir[i]*l);tak(p,q,r,r*.62,st);if(n===0||r<.012){for(let i=0;i<3*dicht;i++)blaadje([0,1,2].map(u=>q[u]+(rnd()-.5)*.8),.07+rnd()*.06,tint(bladKl[Math.floor(rnd()*bladKl.length)],.8+rnd()*.4));return;}
    const m=n>3?3:2+(rnd()<.4);for(let i=0;i<m;i++){let v=dir.map(u=>u+(rnd()-.5)*1.25);v[1]+=.22;const L=Math.hypot(...v);groei(q,v.map(u=>u/L),l*(.68+rnd()*.16),r*.62,n-1);}};
  for(let i=0;i<4;i++){const a=i*1.6+rnd();const v=[Math.cos(a)*kroon,.75,Math.sin(a)*kroon],L=Math.hypot(...v);groei(top,v.map(u=>u/L),h*.2,.02*h*.55,4);}
  occ.push({g,b:[x-.2,x+.2,0,h*.38,-d-.2,-d+.2]});}
function knotwilg(x,d){const st='#5b4f45';cil(x,d,-.3,2.0,.42,.36,st,M.blad,14);cil(x,d,1.8,2.35,.46,.62,st,M.blad,14);struik(x,d,2.35,.62,.35,.62,'#5b4f45',.3);
  for(let i=0;i<300;i++){const a=rnd()*6.283,o=.1+Math.pow(rnd(),.7)*1.35,l=2.6+rnd()*2.0,p=[x+Math.cos(a)*.42*rnd(),2.35+rnd()*.25,-d+Math.sin(a)*.42*rnd()],m=[p[0]+Math.cos(a)*o*l*.33,p[1]+l*.55,p[2]+Math.sin(a)*o*l*.33],q=[m[0]+Math.cos(a)*o*l*.2,m[1]+l*.45,m[2]+Math.sin(a)*o*l*.2];
    const k=tint(['#8d7a4f','#7c6d4a','#9b8b55'][i%3],.85+rnd()*.3);tak(p,m,.013,.008,k);tak(m,q,.008,.002,k);for(let j=0;j<3;j++){const t=rnd();blaadje([0,1,2].map(u=>m[u]+(q[u]-m[u])*t+(rnd()-.5)*.12),.045+rnd()*.03,tint('#a3a266',.8+rnd()*.4));}}}
knotwilg(11.3,-7.0);
boom(-15.5,-6.6,6.2,.7,['#c99a4a','#b98a3f'],.7);
[[-13,-21.6,10.5],[-3.5,-21.2,11.5],[17,-21.4,11],[28,-21.8,10]].forEach(([x,d,h])=>boom(x,d,h,.95,['#b5793f','#a8693a','#c2934d','#9a7a44'],1.3));
boom(9.5,33,11,1,['#c2934d','#b5793f'],1); boom(-13,31,8,.9,['#b5793f','#c99a4a'],1);
// lantaarnpalen
[[-9.9,-5.5],[15.8,-6.2]].forEach(([x,d])=>{cil(x,d,-.1,3.9,.06,.045,'#2f6b66',0,10);cil(x,d,3.9,4.0,.1,.34,'#8f9694',0,18);cil(x,d,4.0,4.1,.34,.3,'#c9cecd',0,18);});
// haag op het parkeerplein
for(let i=0;i<9;i++)struik(2+i*1.5,27.5,.35,.95,.5,1.0,['#6b6a45','#7d6a48','#5f6b41'][i%3]);

// =================== RIJ NR 2 EN NR 6 T/M 14 ===================
g=G.buren; cel=1.1;
const GLASB='#46555f', BR=STEEN, SW=[STEEN,M.steen];
function buurhuis(a,b,sp,o){ // sp: gespiegeld t.o.v. nummer 4
  const rug={b:[PANNEN,M.pan]};
  poly(a,b,[[-W,-.2],[DI+W,-.2],[DI+W,hi(DI+W)],[4.2,hi(4.2)],[-W,hi(-W)]],BR,M.steen,rug);
  poly(a,b,[[-.55,hi(-.55)],[4.2,hi(4.2)],[4.2,hi(4.2)+T],[-.55,hi(-.55)+T]],KOZ,0,{...DZ,b:[PANVOOR,M.pan]});
  poly(a,b,[[4.2,hi(4.2)],[8.95,hi(8.95)],[8.95,hi(8.95)+T],[4.2,hi(4.2)+T]],KOZ,0,DZ);
  box(a,b,4.1,4.3,hi(4.2)+T-.06,hi(4.2)+T+.07,'#6a6258');
  box(a,b,-.62,-.3,5.22,5.5,KOZ);box(a,b,DI+.3,DI+.55,5.22,5.45,KOZ);
  const X=v=>sp?b-(v+.3):a+(v+.3), S=(u,v,f)=>f(Math.min(X(u),X(v)),Math.max(X(u),X(v)));
  const r=(u,v,d,h0,h1,k,kz=KOZ)=>S(u,v,(p,q)=>{const n=d<0?-1:1;const D=(x0,x1,t0,t1,y0,y1,c)=>box(x0,x1,d+(n<0?-t1:t0),d+(n<0?-t0:t1),y0,y1,c);
    D(p,q,0,.03,h0,h1,k);D(p,q,.0,.07,h0,h0+.07,kz);D(p,q,0,.07,h1-.07,h1,kz);D(p,p+.07,0,.07,h0,h1,kz);D(q-.07,q,0,.07,h0,h1,kz);});
  // oranje metselwerk rond de voordeur
  S(-.3,1.05,(p,q)=>{box(p,q,-.305,-.3,0,5.22,ORANJE,M.steen);});
  const v=-.306,ac=DI+W;
  r(1.05,2.25,v,0,2.3,o.deur);S(1.98,2.2,(p,q)=>box(p,q,-.36,-.33,.75,2.2,GLASB));S(1.9,2.0,(p,q)=>box(p,q,-.38,-.31,0,2.3,KOZ));S(1.3,1.55,(p,q)=>box(p,q,-.35,-.335,1.0,1.05,'#c8c8c4'));
  r(3.11,4.3,v,.95,2.25,GLASB);S(3.06,4.35,(p,q)=>{box(p,q,-.42,-.3,2.25,2.42,KOZ);box(p,q,-.37,-.3,.88,.95,PLINT);});
  r(.5,1.01,v,4.2,4.95,GLASB);r(2.66,3.78,v,3.65,5.1,GLASB);S(2.62,3.82,(p,q)=>box(p,q,-.37,-.3,3.58,3.65,PLINT));
  if(o.lamellen)for(let h=1.05;h<2.15;h+=.09)S(3.2,4.2,(p,q)=>box(p,q,-.35,-.335,h,h+.06,'#e9e7e2'));
  if(o.portiek){S(.2,3.0,(p,q)=>{poly(p,q,[[-2.2,2.45],[-W,3.15],[-W,3.35],[-2.2,2.65]],'#8b7a6c',0,{b:['#8d7f70',M.pan],o:[KOZ,0]});});S(.2,.45,(p,q)=>box(p,q,-2.0,-W,-.1,2.55,STEEN,M.steen));S(2.75,3.0,(p,q)=>box(p,q,-2.0,-W,-.1,2.55,STEEN,M.steen));}
  else S(.72,2.4,(p,q)=>box(p,q,-1.02,-.3,2.42,2.62,KOZ));
  r(.62,1.78,ac,3.6,5.05,GLASB);r(2.83,4.05,ac,3.6,5.05,GLASB);
  if(!o.aanbouw){r(.62,2.85,ac,.5,2.3,GLASB);r(3.3,4.2,ac,0,2.3,GLASB);}
  if(o.dakkapel)S(.25,4.88,(p,q)=>{box(p,q,4.5,7.72,hi(7.72),8.25,'#dfe0dd');if(o.dakkapel==='pan')poly(p-.1,q+.1,[[4.5,8.55],[7.95,8.25],[7.95,8.4],[4.5,8.7]],KOZ,0,{b:[PANNEN,M.pan]});else box(p-.1,q+.1,4.4,7.95,8.25,8.5,KOZ,0,{b:['#6d7073',0]});
    const w=(q-p-.3)/4;for(let i=0;i<4;i++){const u=p+.15+i*w;box(u,u+w,7.72,7.75,6.35,8.12,KOZ);box(u+.07,u+w-.07,7.75,7.76,6.42,8.05,GLASB);}});
  const dr=(u,d0,d1,k='#5d6c77')=>S(u,u+.95,(p,q)=>{poly(p,q,[[d0,hi(d0)+T],[d1,hi(d1)+T],[d1,hi(d1)+T+.08],[d0,hi(d0)+T+.08]],'#8a8c8e',0,{b:[k,0]});});
  (o.dakraam||[]).forEach(q=>dr(...q));
  const pn=(x,d0,d1,w=1.02)=>poly(x,x+w,[[d0,hi(d0)+T+.06],[d1,hi(d1)+T+.06],[d1,hi(d1)+T+.1],[d0,hi(d0)+T+.1]],'#1a2130',M.paneel);
  (o.panelen||[]).forEach(([u,d0,d1,w=1.02])=>pn(sp?b-u-w-.3:a+u+.3,d0,d1,w));
  S(-.05,.05,(p,q)=>cil((p+q)/2+(sp?-.45:.45),2.9,hi(2.9)+.15,hi(2.9)+1.05,.09,.09,'#a9adaf'));
}
const rij=n=>5.48+n*5.78, vijf=(d0,d1,skip=[])=>[0,1,2,3,4].filter(i=>!skip.includes(i)).map(i=>[.02+i*1.05,d0,d1]);
// nummer 2: hoekhuis, dichte kopgevel, aanbouw achter, tien panelen
buurhuis(HK2,-.31,true,{deur:'#26365f',aanbouw:1,dakraam:[[2.6,5.4,6.5]],panelen:[...vijf(.35,1.7),...vijf(1.75,3.1)]});
box(HK2,-.31,DI+W,11.6,-.2,2.75,STEEN,M.steen);box(HK2-.08,-.1,DI+W,11.7,2.75,2.97,KOZ,0,{b:['#54575a',0]});box(-4.9,-2.0,11.6,11.63,.05,2.3,KOZ);box(-4.8,-3.5,11.63,11.64,.12,2.22,GLASB);box(-3.4,-2.1,11.63,11.64,.12,2.22,GLASB);
box(HK2+.03,HK2+.12,-.4,-.31,0,5.2,'#b9bbbb');box(HK2+.03,HK2+.12,DI+.31,DI+.4,2.9,5.2,'#b9bbbb');
// nummer 6 t/m 14
buurhuis(rij(0),rij(1),true,{deur:'#6e7377',lamellen:1,dakkapel:'pan',dakraam:[[2.2,2.0,2.95]],panelen:[...vijf(.0,1.35),...vijf(2.05,3.4,[1,2])]});
buurhuis(rij(1),rij(2),false,{deur:'#26365f',portiek:1,dakkapel:'pan',dakraam:[[3.2,1.9,2.8]]});
buurhuis(rij(2),rij(3),true,{deur:'#5b7a5d',dakraam:[[2.4,1.9,2.8],[2.5,5.6,6.5]]});
buurhuis(rij(3),rij(4),false,{deur:'#26365f',dakkapel:'plat',dakraam:[[3.2,1.9,2.8]]});
buurhuis(rij(4),rij(5),true,{deur:'#34508a',dakkapel:'pan',panelen:[...vijf(.0,1.35),[.02,1.5,2.85],[1.07,1.5,2.85]]});
// haagje langs de kopgevel
for(let i=0;i<9;i++)struik(HK2-.28,.2+i*1.15,.35,.26,.42,.7,['#5f7a42','#6b8248'][i%2]);
// voortuin nummer 2
[[-5.3,.55],[-4.2,.45],[-3.1,.5]].forEach(([x,h],i)=>struik(x,-2.7,h,.55,h*.75,.4,['#7c8e52','#8a7f58','#6b8a45'][i]));box(-6.0,-2.4,-3.1,-2.3,-.2,.22,'#85837f',M.klinker);
struik(-5.6,-1.6,1.25,.6,.75,.6,'#7d8f55');cil(-5.6,-1.6,-.1,.7,.05,.05,'#6a5d50',0,8);
cil(-.95,-.75,-.1,.37,.24,.31,'#34373a',0,24);cil(-.95,-.75,.37,.82,.31,.25,'#34373a',0,24);
cil(-3.6,-.95,.68,.71,.3,.3,'#4a423c',0,16);cil(-3.6,-.95,-.1,.68,.03,.03,'#2d2d2f',0,8);
box(-5.9,-5.35,-.95,-.4,-.1,.95,'#2b2f33');box(-5.92,-5.33,-.98,-.38,.95,1.03,'#2f55a0');
// voortuin nummer 6: sierhek, bankje en boompje
for(let x=5.5;x<11;x+=.14)box(x,x+.018,-3.05,-3.03,-.1,.78+.06*Math.sin(x*9),'#1c1d20',0,{geenOcc:true,cel:2});for(let d=-3.0;d<-.5;d+=.14)box(5.42,5.44,d,d+.018,-.1,.78,'#1c1d20',0,{geenOcc:true,cel:2});
[.08,.62].forEach(h=>{box(5.42,11.05,-3.05,-3.03,h,h+.03,'#1c1d20');box(5.42,5.44,-3.05,-.4,h,h+.03,'#1c1d20');});
for(let i=0;i<4;i++)box(7.2,8.9,-2.75+i*.11,-2.67+i*.11,.38,.41,'#232427');for(let i=0;i<3;i++)box(7.2,8.9,-2.78,-2.75,.48+i*.13,.57+i*.13,'#232427');[7.25,8.8].forEach(x=>box(x,x+.05,-2.78,-2.35,-.1,.38,'#232427'));
cil(6.6,-1.9,-.1,1.2,.035,.03,'#6a5d50',0,8);struik(6.6,-1.9,1.75,.85,.7,.7,'#72843f');struik(9.6,-1.6,1.5,.7,.6,.6,'#72843f');cil(9.6,-1.6,-.1,1.1,.035,.03,'#6a5d50',0,8);
for(let i=0;i<14;i++)struik(17.4+i*1.2+rnd()*.4,-1.7-rnd()*1.0,.3+rnd()*.35,.5,.45+rnd()*.3,.45,['#6b8248','#8b8a4a','#5c7a40','#a98a45'][i%4]);
// achtertuinen: bergingen, schuttingen, groen
const schuur=(a,b,dak)=>{box(a,b,18.36,22.6,-.2,2.28,STEEN,M.steen);box(a-.05,b+.05,18.28,22.68,2.28,2.44,KOZ);box(a+.05,b-.05,18.4,22.55,2.44,2.5,dak,dak==='#8c8a52'?M.blad:0);};
schuur(-2.45,-.24,'#8c8a52');schuur(8.7,10.95,'#5a5d60');schuur(11.0,13.2,'#5a5d60');schuur(20.2,22.4,'#5a5d60');schuur(22.5,24.7,'#5a5d60');schuur(31.8,34,'#5a5d60');
box(5.75,8.65,19.4,22.5,2.3,2.38,'#a8b6bd');[[5.8,19.45],[8.5,19.45]].forEach(([x,d])=>box(x,x+.1,d,d+.1,-.1,2.3,'#e4e4e0'));
box(5.4,8.4,DI+W,10.3,-.2,2.7,STEEN,M.steen);box(5.37,8.5,DI+W,10.4,2.7,2.92,KOZ,0,{b:['#3b3d40',0]});
const sch=(x,d0,d1)=>box(x,x+.06,d0,d1,-.2,1.8,HK,M.schutting);
sch(HK2-.06,11.6,22.6);[1,2,3,4,5].forEach(n=>sch(rij(n),DI+W,22.6));box(HK2,-2.5,22.6,22.66,-.2,1.8,HK,M.schutting);box(5.36,8.7,22.6,22.66,-.2,1.85,HK,M.schutting);box(13.2,20.2,22.6,22.66,-.2,1.8,HK,M.schutting);box(24.7,31.8,22.6,22.66,-.2,1.8,HK,M.schutting);
{const c=[-3.2,-.1,-15.2];for(let i=0;i<28;i++){const a=i/28*6.28319,b=(i+1)/28*6.28319,r=1.7;quad(c,[c[0]+Math.cos(b)*r,c[1],c[2]+Math.sin(b)*r],[c[0]+Math.cos(a)*r,c[1],c[2]+Math.sin(a)*r],[c[0]+Math.cos(a)*r,c[1],c[2]+Math.sin(a)*r],[0,1,0],'#75835a',M.gras,{cel:3});}}
for(let i=0;i<26;i++){const x=6+rnd()*27;struik(x,11.5+rnd()*6,.4+rnd()*.5,.55+rnd()*.3,.5+rnd()*.5,.55,['#5f7a42','#7c8a48','#a88a48','#546f3c'][i%4]);}
[[-5.5,12.6],[-5.5,14],[-1.0,16.9],[-2,17.6]].forEach(([x,d])=>struik(x,d,.5,.4,.6,.5,'#5f7a42'));
// tuin van Buitenweg 208, aan de andere kant van de steeg
box(-9.36,-9.3,2.9,10,-.2,1.8,HK,M.schutting);box(-9.36,-9.3,14.5,22.6,-.2,1.8,HK,M.schutting);box(-22,-12.4,-.1,-.04,-.2,1.8,HK,M.schutting);
for(const [a,b,c,e] of [[-12.4,-9.3,-.1,2.9],[-13.6,-9.3,10,14.5]]){box(a,b,c,e,-.2,2.4,STEEN,M.steen);box(a-.06,b+.06,c-.06,e+.06,2.4,2.62,KOZ,0,{b:['#5a5d60',0]});}
for(let i=0;i<8;i++)struik(-15+rnd()*4,5+rnd()*3.5,.5,.6,.6,.6,['#5f7a42','#7c8a48'][i%2]);


// =================== LOOPKAART ===================
const kaart={};
for(const [n,vl,x0,x1,d0,d1] of [['bg',0,-.2,5.35,-2.3,22.55],['v1',2.75,0,5.17,0,8.39],['v2',5.5,0,5.17,1.58,7.62]]){
  const st=.1,R=.15,nx=Math.round((x1-x0)/st),nd=Math.round((d1-d0)/st);let s='';
  const bk=[...occ.filter(o=>o.b&&o.g>=1&&o.g<=4).map(o=>[o.b[0],o.b[1],-o.b[5],-o.b[4],o.b[2],o.b[3]]),...muren].filter(b=>b[5]>vl+.2&&b[4]<vl+1.05);
  for(let j=0;j<nd;j++)for(let i=0;i<nx;i++){const x=x0+(i+.5)*st,d=d0+(j+.5)*st;
    let v=x>x0+R&&x<x1-R&&d>d0+R&&d<d1-R;
    if(n!=='bg'&&x<.95&&d>1.95&&d<4.1)v=false; // trapgat
    if(n==='bg'&&x<.88&&d>1.27&&d<4.15)v=false; // trap en kast
    if(v)for(const b of bk)if(x>b[0]-R&&x<b[1]+R&&d>b[2]-R&&d<b[3]+R){v=false;break;}
    s+=v?1:0;}
  kaart[n]={h:vl,x0,d0,nx,nd,st,s:s.replace(/(.)\1*/g,m=>m[0]==='1'?'a'+m.length:'b'+m.length)};
}
fs.writeFileSync(path.join(path.dirname(UIT),'kaart.js'),'// Gemaakt door bron/bouw-wereld.mjs: waar je kunt lopen (a = vrij, b = dicht)\nwindow.KAART='+JSON.stringify(kaart)+';\n');
if(process.argv.includes('--kaart'))process.exit();

// =================== LICHTBAK ===================
const RAYS=[];{const n=48;for(let i=0;i<n;i++){const u=(i+.5)/n,p=i*2.399963,r=Math.sqrt(u);RAYS.push([r*Math.cos(p),r*Math.sin(p),Math.sqrt(1-u)]);}}
const boxen=occ.filter(o=>o.b), tris=occ.filter(o=>o.t);
function straal(o,v,bs,ts,maxT){let t=maxT;const ix=1/v[0],iy=1/v[1],iz=1/v[2];
  for(const c of bs){const b=c.b;let a=(b[0]-o[0])*ix,e=(b[1]-o[0])*ix;if(a>e){const q=a;a=e;e=q}let a2=(b[2]-o[1])*iy,e2=(b[3]-o[1])*iy;if(a2>e2){const q=a2;a2=e2;e2=q}if(a2>a)a=a2;if(e2<e)e=e2;if(a>e||e<0||a>=t)continue;a2=(b[4]-o[2])*iz;e2=(b[5]-o[2])*iz;if(a2>e2){const q=a2;a2=e2;e2=q}if(a2>a)a=a2;if(e2<e)e=e2;if(a>e||e<0||a>=t)continue;t=a<0?0:a;}
  for(const c of ts){const [A,Bq,C]=c.t;const e1x=Bq[0]-A[0],e1y=Bq[1]-A[1],e1z=Bq[2]-A[2],e2x=C[0]-A[0],e2y=C[1]-A[1],e2z=C[2]-A[2];const px=v[1]*e2z-v[2]*e2y,py=v[2]*e2x-v[0]*e2z,pz=v[0]*e2y-v[1]*e2x;const det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-9)continue;const f=1/det,sx=o[0]-A[0],sy=o[1]-A[1],sz=o[2]-A[2],u=f*(sx*px+sy*py+sz*pz);if(u<0||u>1)continue;const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,w=f*(v[0]*qx+v[1]*qy+v[2]*qz);if(w<0||u+w>1)continue;const tt=f*(e2x*qx+e2y*qy+e2z*qz);if(tt>1e-4&&tt<t)t=tt;}
  return t;}
const binnen=(o,bs)=>bs.some(c=>{const b=c.b,e=.001;return o[0]>b[0]+e&&o[0]<b[1]-e&&o[1]>b[2]+e&&o[1]<b[3]-e&&o[2]>b[4]+e&&o[2]<b[5]-e});
function ao(p,n,bs,ts){const up=Math.abs(n[1])>.9?[1,0,0]:[0,1,0];let a=[n[1]*up[2]-n[2]*up[1],n[2]*up[0]-n[0]*up[2],n[0]*up[1]-n[1]*up[0]];const l=Math.hypot(...a);a=a.map(v=>v/l);const b=[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]];
  let s=0;for(const r of RAYS){const v=[0,1,2].map(k=>a[k]*r[0]+b[k]*r[1]+n[k]*r[2]+1e-7);const t=straal(p,v,bs,ts,5);s+=t>=5?1:.82*(1-Math.exp(-t*.95));}return s/RAYS.length;}
const verts=[],idx={}; let aantal=0; const start=Date.now();
const nabij=(L,f)=>L; 
for(const f of faces){
  if(!f.ao){
    const doe=(bs,ts)=>{const A=f.P.map(p=>{const q=p.map((v,k)=>v+(f.m[k]-v)*Math.min(.12,.02/Math.max(.02,Math.hypot(p[0]-f.m[0],p[1]-f.m[1],p[2]-f.m[2])))+f.n[k]*.012);return binnen(q,bs)?-1:ao(q,f.n,bs,ts)});
      for(let it=0;it<40&&A.includes(-1);it++){const C=[...A];C.forEach((v,i)=>{if(v>=0)return;const x=i%(f.nu+1),y=(i-x)/(f.nu+1);let s=0,c=0;[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const X=x+dx,Y=y+dy;if(X<0||Y<0||X>f.nu||Y>f.nv)return;const w=C[Y*(f.nu+1)+X];if(w>=0){s+=w;c++}});if(c)A[i]=s/c;});if(it===39||A.every(v=>v===-1)){A.forEach((v,i)=>{if(v<0)A[i]=.15});break;}}
      return A;};
    const lo=f.P.reduce((m,p)=>m.map((v,k)=>Math.min(v,p[k])),[99,99,99]),hiB=f.P.reduce((m,p)=>m.map((v,k)=>Math.max(v,p[k])),[-99,-99,-99]);
    const dichtB=c=>c.b[1]>lo[0]-5&&c.b[0]<hiB[0]+5&&c.b[3]>lo[1]-5&&c.b[2]<hiB[1]+5&&c.b[5]>lo[2]-5&&c.b[4]<hiB[2]+5;
    const bs=boxen.filter(dichtB);
    f.a1=doe(bs,tris); f.a2=(f.g>=2&&f.g<=4)?doe(bs.filter(o=>o.g===f.g),tris.filter(o=>o.g===f.g)):f.a1;
  } else f.a1=f.a2=f.ao;
  const s=aantal; f.P.forEach((p,i)=>{verts.push([p,f.N?f.N[i]:f.n,f.mat,f.kleur,f.a1[i],f.a2[i],f.g]);aantal++;});
  const I=(idx[f.g]??=[]); if(f.tri){I.push(s,s+1,s+2);continue;} for(let j=0;j<f.nv;j++)for(let i=0;i<f.nu;i++){const a=s+j*(f.nu+1)+i,b=a+1,c=b+f.nu+1,e=a+f.nu+1;
    const deg=(p,q)=>p.every((v,k)=>Math.abs(v-q[k])<1e-5),P=k=>f.P[k-s]; 
    const v=(k,l)=>f.a1[k-s]+f.a1[l-s]; const T2=v(a,c)>v(b,e)?[[a,b,c],[a,c,e]]:[[a,b,e],[b,c,e]];
    for(const t of T2) if(!deg(P(t[0]),P(t[1]))&&!deg(P(t[1]),P(t[2]))&&!deg(P(t[0]),P(t[2]))) I.push(...t);}
}
const buf=Buffer.alloc(aantal*16); verts.forEach(([p,n,m,k,a1,a2,gr],i)=>{const o=i*16;p.forEach((v,j)=>buf.writeInt16LE(Math.round(v/40*32767),o+j*2));buf.writeUInt8(Math.round(Math.min(1,a2)*255),o+6);buf.writeUInt8(gr,o+7);n.forEach((v,j)=>buf.writeInt8(Math.round(v*127),o+8+j));buf.writeUInt8(m,o+11);k.forEach((v,j)=>buf.writeUInt8(v,o+12+j));buf.writeUInt8(Math.round(Math.min(1,a1)*255),o+15);});
let all=[];const ber={};for(const k of Object.keys(idx)){ber[k]=[all.length,idx[k].length];for(const v of idx[k])all.push(v);}
const ib=Buffer.alloc(all.length*4);all.forEach((v,i)=>ib.writeUInt32LE(v,i*4));
const gv=[];const gb={};for(let k=0;k<7;k++){const L=glas.filter(q=>q.g===k);gb[k]=[gv.length/6,L.length*6];for(const {q,n} of L)[0,1,2,0,2,3].forEach(i=>gv.push(...q[i],...n));}
fs.mkdirSync(path.dirname(UIT),{recursive:true});
// bestand: 4 bytes lengte van de kop, kop als JSON, punten, indexen, glas (alles samen gecomprimeerd)
const gf=Buffer.from(new Float32Array(gv).buffer), kop=Buffer.from(JSON.stringify({punten:buf.length,index:ib.length,glas:gf.length,ber,gb}).padEnd(1020,' '));
const len=Buffer.alloc(4);len.writeUInt32LE(kop.length);
fs.writeFileSync(UIT,zlib.gzipSync(Buffer.concat([len,kop,buf,ib,gf]),{level:9}));
console.log({vlakken:faces.length,punten:aantal,driehoeken:all.length/3,occ:occ.length,sec:(Date.now()-start)/1000,kb:fs.statSync(UIT).size/1024|0});
