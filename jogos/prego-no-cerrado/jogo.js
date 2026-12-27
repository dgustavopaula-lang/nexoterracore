"use strict";
/* ===================== CONSTANTES ===================== */
const VERSAO="0.3", VH=180, T=16, ROWS=11, OY=VH-ROWS*T, VWMAX=320;
const VEL=95, ROLL=190, PULO=320, GRAV=900;
let VW=320;
const $=id=>document.getElementById(id);
const tela=$("tela"); let ctx=tela.getContext("2d"); ctx.imageSmoothingEnabled=false;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function lerLocal(k){try{return localStorage.getItem(k)}catch{return null}}
function gravarLocal(k,v){try{localStorage.setItem(k,v)}catch{}}
function rnd(s){s=Math.sin(s*127.1+311.7)*43758.5453;return s-Math.floor(s)}

/* ===================== TEMAS (cenários) ===================== */
const TEMAS={
  dia:{ceu:[[0,"#4fa8e0"],[.55,"#9fd6f0"],[.86,"#f3ecc4"],[1,"#f6dca4"]], astro:{tipo:"sol",cor:"#fff6c9",halo:"rgba(255,246,201,.35)",y:34},
       nuvem:["#ffffff","#d9e9f5"], serras:["#86b9d4","#6aa595"], arvores:{tronco:"#6b5440",copa:"#4f8f4a",copa2:"#3f7b3d",ipe:"#f2c537",ipe2:"#d9a520",buriti:"#4d8a47"},
       grama:["#4cbb4a","#86e06c","#2f8f3a"], terra:["#86552a","#6b4120","#a06a37"], agua:["#3a95d6","#8fd0f5"], passaros:"#2b3a4a", araras:true, estrelas:false, vagalumes:false,
       flores:["#f6d33c","#f39ac9","#ffffff","#c084fc"]},
  tarde:{ceu:[[0,"#1b2b4f"],[.5,"#3b5f86"],[.82,"#e0905a"],[1,"#f4c27e"]], astro:{tipo:"sol",cor:"#ffd89b",halo:"rgba(255,190,120,.35)",y:118},
       nuvem:["#f4b48a","#c98a76"], serras:["#3b5a75","#29484a"], arvores:{tronco:"#1d3324",copa:"#1f3d29",copa2:"#18331f",ipe:"#7a4a3a",ipe2:"#5e3a2e",buriti:"#1a3522"},
       grama:["#3fa34d","#7fd36b","#2b7a37"], terra:["#7a4b22","#5e3816","#94612f"], agua:["#2c6f9e","#f4c27e"], passaros:"#1a1f2e", araras:true, estrelas:false, vagalumes:false,
       flores:["#f6d33c","#fb923c","#f9a8d4"]},
  noite:{ceu:[[0,"#070b1e"],[.55,"#16224a"],[.9,"#2c3563"],[1,"#3b3f6b"]], astro:{tipo:"lua",cor:"#eef2ff",halo:"rgba(200,210,255,.18)",y:30},
       nuvem:["#3a4470","#2a3358"], serras:["#1f2a4d","#141d3a"], arvores:{tronco:"#0c1226",copa:"#101a33",copa2:"#0c1428",ipe:"#1b2140",ipe2:"#151a34",buriti:"#0e1730"},
       grama:["#2f7d58","#4fae7a","#1f5a40"], terra:["#4a3424","#3a281b","#5c4230"], agua:null, passaros:"#0a0f1f", araras:false, estrelas:true, vagalumes:true,
       flores:["#a5b4fc","#e0e7ff"]}
};

/* ===================== FASES ===================== */
function criarAjudantes(G){
  const R=ROWS, C=G[0].length;
  const ok=(x,y)=>x>=0&&x<C&&y>=0&&y<R;
  return {
    chao:(a,b,h)=>{for(let x=a;x<=b;x++)for(let y=R-h;y<R;y++)if(ok(x,y))G[y][x]="#"},
    plat:(a,b,y)=>{for(let x=a;x<=b;x++)if(ok(x,y))G[y][x]="="},
    p:(x,y,c)=>{if(ok(x,y))G[y][x]=c},
    fila(a,b,y){for(let x=a;x<=b;x++)this.p(x,y,"o")},
    arco(x0,n,y){for(let i=0;i<n;i++)this.p(x0+i,y-Math.round(Math.sin(i/(n-1)*Math.PI)*2),"o")}
  };
}
const FASES=[
  {nome:"Vereda do Buriti", tema:"dia", cols:122, besouroVel:20, chefe:{x0:103*16,x1:115*16},
   montar(h){
     h.chao(0,24,2); h.fila(4,8,7); h.arco(11,6,6); h.p(17,8,"e"); h.fila(20,23,7);
     h.chao(27,50,2); h.plat(30,33,6); h.fila(30,33,5); h.p(31,4,"N"); h.p(38,8,"e"); h.fila(40,43,7); h.p(45,8,"k"); h.arco(46,5,6);
     h.chao(51,54,3); h.fila(51,54,6);
     h.chao(55,70,2); h.p(58,8,"B"); h.arco(59,7,6); h.plat(63,65,6); h.fila(63,65,5); h.p(64,4,"E"); h.p(68,8,"e");
     h.chao(73,95,2); h.p(77,5,"v"); h.fila(74,79,7); h.plat(82,84,6); h.fila(82,84,5); h.p(83,4,"X"); h.p(89,8,"e"); h.arco(86,6,6); h.p(95,8,"c");
     h.chao(99,121,2); h.p(101,8,"k"); h.p(104,5,"O"); h.fila(106,111,7); h.arco(112,5,6); h.p(117,8,"F");
   }},
  {nome:"Mata do Pequizeiro", tema:"tarde", cols:170, besouroVel:25,
   montar(h){
     h.chao(0,20,2); h.arco(5,5,6); h.p(14,8,"e"); h.fila(17,19,7);
     h.chao(24,40,2); h.plat(28,32,5); h.fila(28,32,4); h.p(30,2,"N"); h.p(36,8,"e"); h.arco(34,5,6);
     h.chao(41,45,3); h.fila(42,44,5);
     h.chao(46,55,2); h.p(49,8,"^"); h.p(50,8,"^"); h.p(52,5,"v"); h.p(55,8,"c");
     h.plat(58,59,6); h.p(58,5,"o"); h.p(59,5,"o");
     h.chao(63,81,2); h.p(64,8,"k"); h.p(68,8,"B"); h.fila(65,67,7); h.plat(72,76,5); h.p(74,3,"E"); h.p(70,8,"e"); h.p(78,8,"e"); h.fila(72,76,4);
     h.chao(85,92,2); h.chao(93,100,4); h.p(88,8,"e"); h.fila(94,99,5); h.p(97,3,"X");
     h.plat(103,104,6); h.plat(107,108,5); h.p(103,5,"o"); h.p(104,5,"o"); h.p(107,4,"o"); h.p(108,4,"o"); h.p(105,3,"v");
     h.chao(111,149,2); h.p(112,8,"k"); h.p(115,8,"^"); h.p(116,8,"^"); h.p(119,8,"e"); h.p(122,8,"e"); h.arco(117,6,6);
     h.plat(126,128,6); h.plat(130,132,4); h.fila(126,128,5); h.p(131,2,"O");
     h.p(138,8,"e"); h.p(143,8,"e"); h.p(141,5,"v"); h.arco(136,8,6); h.p(149,8,"c");
     h.chao(156,169,2); h.fila(158,162,7); h.p(165,8,"F");
   }},
  {nome:"Chapada ao Anoitecer", tema:"noite", cols:190, besouroVel:32,
   montar(h){
     h.chao(0,14,2); h.fila(3,7,7); h.p(11,8,"e");
     h.chao(18,30,2); h.p(21,8,"^"); h.p(25,5,"v"); h.p(28,8,"e"); h.arco(19,5,6);
     h.plat(32,33,6); h.p(32,5,"o"); h.p(33,5,"o");
     h.chao(35,52,3); h.p(38,7,"e"); h.p(42,7,"^"); h.p(43,7,"^"); h.plat(46,48,4); h.fila(46,48,3); h.p(47,2,"N"); h.p(50,7,"k");
     h.chao(53,60,2); h.p(56,8,"e"); h.p(60,8,"c"); h.p(69,6,"d"); h.fila(64,66,3);
     h.chao(78,100,2); h.p(80,8,"B"); h.p(84,5,"v"); h.p(88,8,"e"); h.p(92,8,"e"); h.fila(82,86,7); h.plat(94,96,5); h.fila(94,96,4); h.p(95,3,"E");
     h.plat(102,103,6); h.p(102,5,"o"); h.p(103,5,"o");
     h.chao(105,140,2); h.p(106,8,"k"); h.p(110,8,"^"); h.p(111,8,"^"); h.p(115,4,"v"); h.p(118,8,"e"); h.p(121,8,"e"); h.arco(112,8,6);
     h.plat(126,127,6); h.plat(130,131,4); h.fila(130,131,3); h.p(131,1,"X");
     h.chao(141,150,4); h.p(144,6,"e"); h.p(146,3,"v"); h.fila(142,149,5);
     h.chao(155,189,2); h.p(158,8,"e"); h.p(162,5,"v"); h.plat(165,167,6); h.fila(165,167,5); h.p(166,4,"O"); h.fila(170,176,7); h.p(183,8,"F");
   }}
];

/* ===================== ESTADO DA FASE ===================== */
let faseAtual=0, tema=TEMAS.dia, COLS=0, G=[], itens=[], inimigos=[], canhoes=[], marcos=[], fim=null;
const INICIO={tx:2,ty:8};
let fundo={};
let chefe=null, chefeToastCd=0;
function carregarFase(n){
  const f=FASES[n]; faseAtual=n; tema=TEMAS[f.tema]; COLS=f.cols;
  G=Array.from({length:ROWS},()=>Array(COLS).fill("."));
  f.montar(criarAjudantes(G));
  itens=[]; inimigos=[]; canhoes=[]; marcos=[]; fim=null;
  chefe=f.chefe?{x:f.chefe.x0+(f.chefe.x1-f.chefe.x0)/2,x0:f.chefe.x0,x1:f.chefe.x1,y:(ROWS-2)*T-12,w:16,h:12,dir:-1,vida:3,vivo:true,recuo:0,cool:0}:null; chefeToastCd=0;
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    const c=G[y][x], px=x*T, py=y*T;
    if(c==="o") itens.push({tipo:"pequi",x:px+4,y:py+4,w:8,h:8});
    else if(c==="N"||c==="E"||c==="X"||c==="O") itens.push({tipo:"letra",ch:c,x:px+3,y:py+3,w:10,h:10});
    else if(c==="B") itens.push({tipo:"caixa",x:px+1,y:py+2,w:14,h:14});
    else if(c==="e") inimigos.push({tipo:"besouro",x:px+2,y:py+8,w:12,h:8,vx:-f.besouroVel,vy:0,vivo:true,noChao:false});
    else if(c==="v") inimigos.push({tipo:"vespa",x0:px+3,y0:py+4,x:px+3,y:py+4,w:10,h:8,fase:x,vivo:true});
    else if(c==="c") canhoes.push({x:px+1,y:py+2,w:14,h:14,vx:230,vy:-340,cool:0});
    else if(c==="d") canhoes.push({x:px+1,y:py+2,w:14,h:14,vx:260,vy:-200,cool:0});
    else if(c==="k") marcos.push({x:px+6,y:py-8,w:8,h:24,ativo:false,rx:px+3,ry:(y+1)*T-14});
    else if(c==="F") fim={x:px+2,y:py-24,w:14,h:40};
    else continue;
    G[y][x]=".";
  }
  gerarFundo();
}
const solido=(tx,ty)=>tx<0||tx>=COLS?true:(ty<0||ty>=ROWS?false:G[ty][tx]==="#");
const tile=(tx,ty)=>(tx<0||tx>=COLS||ty<0||ty>=ROWS)?".":G[ty][tx];

/* ===================== FÍSICA ===================== */
function moverX(o,dx){
  o.x+=dx; if(!dx) return false;
  const t0=Math.floor(o.y/T), t1=Math.floor((o.y+o.h-0.01)/T);
  if(dx>0){const tx=Math.floor((o.x+o.w-0.01)/T); for(let ty=t0;ty<=t1;ty++) if(solido(tx,ty)){o.x=tx*T-o.w; o.vx=0; return true}}
  else {const tx=Math.floor(o.x/T); for(let ty=t0;ty<=t1;ty++) if(solido(tx,ty)){o.x=(tx+1)*T; o.vx=0; return true}}
  return false;
}
function moverY(o,dy){
  const baseAntes=o.y+o.h; o.y+=dy; o.noChao=false;
  const l=Math.floor(o.x/T), r=Math.floor((o.x+o.w-0.01)/T);
  if(dy>0){
    const ty=Math.floor((o.y+o.h-0.01)/T);
    for(let tx=l;tx<=r;tx++) if(solido(tx,ty)||(tile(tx,ty)==="="&&baseAntes<=ty*T+0.5)){o.y=ty*T-o.h; o.vy=0; o.noChao=true; return}
  } else if(dy<0){
    const ty=Math.floor(o.y/T);
    for(let tx=l;tx<=r;tx++) if(solido(tx,ty)){o.y=(ty+1)*T; o.vy=0; return}
  }
}
const sobrepoe=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function tocaEspinho(o){
  const l=Math.floor((o.x+2)/T), r=Math.floor((o.x+o.w-2)/T), t0=Math.floor(o.y/T), t1=Math.floor((o.y+o.h-0.01)/T);
  for(let ty=t0;ty<=t1;ty++)for(let tx=l;tx<=r;tx++) if(tile(tx,ty)==="^"&&o.y+o.h>ty*T+8) return true;
  return false;
}

/* ===================== ARTE (pixel art original) ===================== */
function novoCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.imageSmoothingEnabled=false;return [c,x]}
function spr(linhas,pal){
  const [c,x]=novoCanvas(linhas[0].length,linhas.length);
  linhas.forEach((l,j)=>{for(let i=0;i<l.length;i++){const k=l[i]; if(k!=="."&&pal[k]){x.fillStyle=pal[k];x.fillRect(i,j,1,1)}}});
  return c;
}
// Prego, o macaco-prego (personagem original)
const PM={F:"#3b2412",f:"#7a4b2a",c:"#f1d7b0",k:"#111111",n:"#9a5b3a",y:"#facc15",t:"#7a4b2a"};
const corpoM=["......FFFF..",".....FFFFFF.","....ffccccf.","....fckcckf.","....fcccccf.",".....fcnncf.","......yyyy..","....ffyyyff.","t..ffccccff.","t...ffccff..",".t..ffffff..","..ttff..ff.."];
const macacoA=spr([...corpoM,"....ff..ff..","...FF...FF.."],PM);
const macacoB=spr([...corpoM,".....ff.ff..","....FF..FF.."],PM);
const macacoPulo=spr([...corpoM,"...ff....ff.","..FF......FF"],PM);
const coracao=spr([".rr.rr..","rrrrrrr.","rrrrrrr.",".rrrrr..","..rrr...","...r...."],{r:"#ef4444"});
const PBe={k:"#111827",r:"#b91c1c",R:"#fca5a5"};
const besA=spr(["..k......k..","...k....k...","...rrrrrr...","..rRrrrrRr..",".rrrrrrrrrr.",".rRrrrrrrRr.","..rrrrrrrr..",".k.k.k..k.k."],PBe);
const besB=spr(["..k......k..","...k....k...","...rrrrrr...","..rRrrrrRr..",".rrrrrrrrrr.",".rRrrrrrrRr.","..rrrrrrrr..","..k.k..k.k.."],PBe);
const PV={w:"#e0f2fe",y:"#facc15",k:"#111827"};
const vesA=spr(["..ww..ww..","..ww..ww..",".yykyykyy.","kyykyykyyk",".yykyykyy.","...k..k..."],PV);
const vesB=spr(["..........","..ww..ww..",".yykyykyy.","kyykyykyyk",".yykyykyy.","...k..k..."],PV);
const PTT={b:"#5a4330",B:"#9a7650",l:"#d6c39a",s:"#3e2f22",k:"#111111"};
const L16=s=>s.padEnd(16,".");
const tatuImg=spr([
  "......bbbbbb....",
  "....bbBBBBBBbb..",
  "...bBBBbBBbBBBb.",
  "..bBBbBBBBbBBBBb",
  ".bBBBbBBBBBBbBBb",
  ".bbbbbbbbbbbbbbb",
  "..bBBBBBBBBBBBb.",
  "..bkbbbbbbbkbb..",
  ".ll.ll..ll..ll..",
  ".sl.sl..sl..sl..",
].map(L16).concat([L16(""),L16("")]),PTT);
const pequiSpr=spr(["...gg...","..yyyy..",".yYyyyy.",".yYyyyy.",".yyyyyy.","..yyyy.."],{g:"#16a34a",y:"#eab308",Y:"#fde68a"});

function telha(grama){
  const [c,x]=novoCanvas(T,T);
  x.fillStyle=tema.terra[0];x.fillRect(0,0,T,T);
  for(let i=0;i<16;i++){x.fillStyle=i%2?tema.terra[1]:tema.terra[2];x.fillRect(Math.floor(rnd(i+3)*15),Math.floor(rnd(i+9)*15),2,1)}
  if(grama){x.fillStyle=tema.grama[0];x.fillRect(0,0,T,4);x.fillStyle=tema.grama[2];for(let i=0;i<T;i+=2)x.fillRect(i,4,1,(i*7)%3+1);x.fillStyle=tema.grama[1];x.fillRect(0,0,T,1)}
  return c;
}
function disco(x,cx,cy,r,cor,cor2,semente){
  for(let yy=-r;yy<=r;yy++)for(let xx=-r;xx<=r;xx++){
    if(xx*xx+yy*yy>r*r) continue;
    x.fillStyle=cor2&&((xx+yy)&1)&&rnd(semente+xx*13+yy*7)<.5?cor2:cor; x.fillRect(cx+xx,cy+yy,1,1);
  }
}
function buriti(x,px,base,h,a){
  x.fillStyle=a.tronco; for(let i=0;i<h;i++) x.fillRect(px,base-i,2,1);
  const ty=base-h; x.fillStyle=a.buriti;
  for(let k=0;k<11;k++){const ang=-Math.PI+k*Math.PI/10; for(let r=2;r<15;r++) x.fillRect(Math.round(px+1+Math.cos(ang)*r),Math.round(ty+Math.sin(ang)*r*0.8),1,1)}
  for(const d of [-1,1]) for(let r=0;r<8;r++) x.fillRect(px+1+d*(2+Math.floor(r/3)),ty+1+r,1,1);
}
function pequizeiro(x,px,base,h,a,flor,sem){
  x.fillStyle=a.tronco; let tx=px;
  for(let i=0;i<h;i++){tx+=Math.sin(i/4+sem)*0.5; x.fillRect(Math.round(tx),base-i,3,1)}
  const cx=Math.round(tx)+1, cy=base-h;
  x.fillRect(cx-5,cy+3,5,1); x.fillRect(cx+1,cy+2,5,1);
  const c1=flor?a.ipe:a.copa, c2=flor?a.ipe2:a.copa2;
  disco(x,cx-6,cy,7,c1,c2,sem); disco(x,cx+6,cy-1,8,c1,c2,sem+3); disco(x,cx,cy-6,8,c1,c2,sem+7);
}
function gerarFundo(){
  const a=tema.arvores;
  const [ceu,xc]=novoCanvas(VWMAX,VH);
  const g=xc.createLinearGradient(0,0,0,VH); tema.ceu.forEach(([p,c])=>g.addColorStop(p,c)); xc.fillStyle=g; xc.fillRect(0,0,VWMAX,VH);
  const [serras,xs]=novoCanvas(640,VH);
  tema.serras.forEach((cor,k)=>{const base=k?132:112, amp=k?14:22; xs.fillStyle=cor;
    for(let i=0;i<640;i++){const h=base-amp*(Math.sin(i/45+k)*0.6+Math.sin(i/17+k*2)*0.25+Math.sin(i*2*Math.PI/640)*0.4);xs.fillRect(i,Math.round(h),1,VH)}});
  const [mata,xm]=novoCanvas(480,VH);
  const arvores=[[20,"buriti",72],[70,"pequi",34],[120,"ipe",30],[175,"buriti",86],[230,"pequi",28],[290,"buriti",64],[340,"ipe",36],[400,"pequi",32],[450,"buriti",78]];
  for(const [px,tipo,h] of arvores){
    if(tipo==="buriti") buriti(xm,px,VH-14,h,a); else pequizeiro(xm,px,VH-14,h,a,tipo==="ipe",px);
  }
  xm.fillStyle=a.copa2; for(let i=0;i<480;i++){const hh=VH-20-Math.round(5*Math.sin(i/9)+3*Math.sin(i/4));xm.fillRect(i,hh,1,VH-hh)}
  const nuvens=[]; for(let i=0;i<5;i++){
    const w=30+Math.floor(rnd(i+1)*30), [cn,xn]=novoCanvas(w,16);
    for(let k=0;k<5;k++){const cx=6+Math.floor(rnd(i*9+k)*(w-12)), r=4+Math.floor(rnd(i*5+k)*4); disco(xn,cx,10,r,tema.nuvem[0],null,0)}
    xn.fillStyle=tema.nuvem[1]; xn.fillRect(2,14,w-4,2);
    nuvens.push({img:cn,x:i*90+rnd(i)*40,y:10+rnd(i+4)*45,vel:3+rnd(i+7)*4});
  }
  const estrelas=tema.estrelas?Array.from({length:60},(_,i)=>({x:rnd(i)*VWMAX,y:rnd(i+99)*110,f:rnd(i+7)*6})):[];
  fundo={ceu,serras,mata,nuvens,estrelas,telhaGrama:telha(true),telhaTerra:telha(false),
    passaros:Array.from({length:5},(_,i)=>({dx:i*12,y:(i%3)*7,f:i})), bandoX:-60, bandoY:36, bandoVel:22,
    arara:{x:-40,y:50,ativa:false,espera:4},
    vagalumes:tema.vagalumes?Array.from({length:26},(_,i)=>({x:rnd(i)*COLS*T,y:40+rnd(i+3)*110,f:rnd(i+5)*6})):[]};
}
const prancha=(()=>{const [c,x]=novoCanvas(T,6);x.fillStyle="#a16207";x.fillRect(0,0,T,5);x.fillStyle="#d97706";x.fillRect(0,0,T,1);x.fillStyle="#6b4106";x.fillRect(0,5,T,1);x.fillRect(7,1,1,4);return c})();
const espinho=(()=>{const [c,x]=novoCanvas(T,T);for(let k=0;k<3;k++)for(let i=0;i<8;i++){x.fillStyle=i<2?"#a3e635":"#166534";const w=Math.max(1,Math.floor(i/2)+1);x.fillRect(k*5+3-Math.floor(w/2),8+i,w,1)}return c})();

/* ===================== SOM ===================== */
let ac=null, somLigado=lerLocal("pregoCerrado.som")!=="off";
function iniciarAudio(){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==="suspended")ac.resume()}catch{}}
function som(f,d,tipo,f2){
  if(!ac||!somLigado)return;
  try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=tipo||"square";o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
    g.gain.setValueAtTime(0.05,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}catch{}
}

/* ===================== PROGRESSO SALVO ===================== */
function lerProgresso(){
  try{const p=JSON.parse(lerLocal("pregoCerrado.progresso")||"null"); if(p&&typeof p==="object") return {liberada:clamp(p.liberada|0,0,FASES.length-1),recordes:(p.recordes&&typeof p.recordes==="object")?p.recordes:{},totalPequis:p.totalPequis|0}}catch{}
  return {liberada:0,recordes:{},totalPequis:0};
}
let progresso=lerProgresso();
function salvarProgresso(){gravarLocal("pregoCerrado.progresso",JSON.stringify(progresso))}

/* ===================== ESTADO DO JOGO ===================== */
let estado="menu", P, cam=0, pequis=0, letras=new Set(), vidas=5, tempo=0, cp, particulas=[], avisouCanhao=false;
function novoJogador(){return {x:INICIO.tx*T+3,y:(INICIO.ty+1)*T-14,w:10,h:14,vx:0,vy:0,dir:1,noChao:false,rolar:0,rollCd:0,coyote:0,buffer:0,pulando:false,voo:0,invul:0,canhao:null,giro:0}}
function iniciarFase(n){
  carregarFase(n); P=novoJogador();
  cp={x:P.x,y:P.y}; pequis=0; letras=new Set(); vidas=5; tempo=0; particulas=[];
  cam=0; estado="jogando"; esconderMsg(); atualizarHUD();
  toast("Fase "+(n+1)+" · "+FASES[n].nome);
}

/* ===================== ENTRADA ===================== */
const tecla={esq:false,dir:false,pulo:false,rolar:false}; let puloAntes=false, rolarAntes=false;
const MAPA={ArrowLeft:"esq",KeyA:"esq",ArrowRight:"dir",KeyD:"dir",Space:"pulo",ArrowUp:"pulo",KeyW:"pulo",KeyZ:"pulo",KeyX:"rolar",ShiftLeft:"rolar",ShiftRight:"rolar",KeyJ:"rolar"};
addEventListener("keydown",e=>{
  if(e.target&&e.target.tagName==="INPUT")return;
  if(!$("cfg").hidden)return;
  if(e.code==="KeyP"||e.code==="Escape"){alternarPausa();return}
  if((e.code==="Enter"||e.code==="Space")&&estado!=="jogando"&&!$("msg").hidden){e.preventDefault();const b=$("mBotoes").querySelector("button");if(b)b.click();return}
  const k=MAPA[e.code]; if(k){tecla[k]=true;e.preventDefault()}
});
addEventListener("keyup",e=>{if(e.target&&e.target.tagName==="INPUT")return;const k=MAPA[e.code]; if(k) tecla[k]=false});
document.querySelectorAll(".bt").forEach(b=>{
  const k=b.dataset.k;
  const on=e=>{e.preventDefault();iniciarAudio();tecla[k]=true;b.classList.add("on");try{b.setPointerCapture(e.pointerId)}catch{}};
  const off=()=>{tecla[k]=false;b.classList.remove("on")};
  b.addEventListener("pointerdown",on); b.addEventListener("pointerup",off); b.addEventListener("pointercancel",off); b.addEventListener("lostpointercapture",off);
  b.addEventListener("contextmenu",e=>e.preventDefault());
});

/* ===================== LÓGICA ===================== */
function poof(x,y,cor,n){for(let i=0;i<n;i++)particulas.push({x,y,vx:(Math.random()-.5)*120,vy:-Math.random()*120,t:0.5,cor})}
function dano(){ if(P.invul>0||estado!=="jogando")return; morrer(); }
function acertarChefe(){
  const c=chefe; c.vida--; c.cool=0.6; c.recuo=0.9;
  som(180,0.2,"square",90); poof(c.x+8,c.y+4,"#d6c39a",10);
  if(c.vida<=0){c.vivo=false; poof(c.x+8,c.y+4,"#facc15",16); som(523,0.3,"triangle",1046); toast("Tatu-Canastra derrotado! A bandeira está livre.")}
  else toast("Tatu-Canastra: "+c.vida+"/3 · pule de novo!");
}
function atualizarChefe(dt){
  const c=chefe;
  c.recuo=Math.max(0,c.recuo-dt); c.cool=Math.max(0,c.cool-dt);
  if(c.recuo<=0) c.x+=c.dir*40*dt;
  if(c.x<=c.x0){c.x=c.x0;c.dir=1} if(c.x>=c.x1){c.x=c.x1;c.dir=-1}
  if(P.canhao||!sobrepoe(P,c)) return;
  const pisou=P.vy>0&&(P.y+P.h-c.y)<8;
  if(pisou){ if(c.cool<=0) acertarChefe(); P.vy=-300; P.pulando=false; return }
  if(P.rolar>0){ if(c.cool<=0) acertarChefe(); return }
  dano();
}
function morrer(){
  vidas--; som(420,0.6,"square",60); atualizarHUD();
  if(vidas<=0){estado="gameover";enviarPartida(false);
    mostrarMsg("FIM DE JOGO","As pragas venceram desta vez. A fase recomeça com 5 vidas.",[["TENTAR DE NOVO",()=>iniciarFase(faseAtual)],["MENU",abrirMenu,true]]);return}
  Object.assign(P,{x:cp.x,y:cp.y,vx:0,vy:0,rolar:0,voo:0,canhao:null,invul:1.2}); cam=clamp(P.x-VW*0.4,0,COLS*T-VW);
}

function atualizar(dt){
  tempo+=dt;
  const jp=tecla.pulo&&!puloAntes, rp=tecla.rolar&&!rolarAntes; puloAntes=tecla.pulo; rolarAntes=tecla.rolar;
  P.invul=Math.max(0,P.invul-dt); P.rollCd-=dt; canhoes.forEach(c=>c.cool-=dt);

  if(P.canhao){
    const c=P.canhao; P.x=c.x+2; P.y=c.y-1; P.vx=P.vy=0;
    if(jp){P.vx=c.vx;P.vy=c.vy;P.canhao=null;P.voo=0.5;P.pulando=false;c.cool=0.6;som(160,0.3,"sawtooth",620);poof(c.x+7,c.y+2,"#fde68a",10)}
  } else {
    const eixo=(tecla.dir?1:0)-(tecla.esq?1:0);
    if(P.rolar>0){P.rolar-=dt;P.vx=P.dir*ROLL;P.giro+=P.dir*dt*20;if(P.rolar<=0)P.vx=P.dir*VEL}
    else if(P.voo>0){P.voo-=dt;if(eixo)P.vx+=eixo*400*dt;P.vx=clamp(P.vx,-270,270)}
    else{const a=(P.noChao?700:450)*dt;P.vx+=clamp(eixo*VEL-P.vx,-a,a)}
    if(eixo&&P.rolar<=0)P.dir=eixo;
    P.coyote=P.noChao?0.1:P.coyote-dt;
    P.buffer=jp?0.12:P.buffer-dt;
    if(P.buffer>0&&P.coyote>0){
      P.vy=-PULO;P.pulando=true;P.buffer=0;P.coyote=0;
      if(P.rolar>0){P.rolar=0;P.vx=P.dir*ROLL*0.95;P.voo=0.3}
      som(520,0.12,"square",880);
    }
    if(P.pulando&&!tecla.pulo&&P.vy<-110)P.vy=-110;
    if(P.vy>=0)P.pulando=false;
    if(rp&&P.noChao&&P.rolar<=0&&P.rollCd<=0){P.rolar=0.38;P.rollCd=0.55;som(150,0.15,"triangle",90)}
    P.vy=Math.min(P.vy+GRAV*dt,420);
    if(moverX(P,P.vx*dt)&&P.rolar>0)P.rolar=0;
    moverY(P,P.vy*dt);
    if(P.noChao&&P.vy===0)P.voo=0;
    if(tocaEspinho(P))dano();
    if(P.y>ROWS*T+24){morrer();return}
    for(const c of canhoes) if(c.cool<=0&&sobrepoe(P,c)){P.canhao=c;P.rolar=0;P.voo=0;som(240,0.1,"triangle");if(!avisouCanhao){toast("Barril-canhão: aperte PULAR para disparar");avisouCanhao=true}break}
  }

  for(const e of inimigos){
    if(!e.vivo||Math.abs(e.x-P.x)>380)continue;
    if(e.tipo==="besouro"){
      e.vy=Math.min(e.vy+GRAV*dt,420); moverY(e,e.vy*dt);
      if(moverX(e,e.vx*dt))e.vx=-(e.vx||25);
      if(e.noChao){const fx=e.vx>0?e.x+e.w+1:e.x-1; if(!solido(Math.floor(fx/T),Math.floor((e.y+e.h+2)/T)))e.vx*=-1}
    } else {e.fase+=dt; e.x=e.x0+Math.sin(e.fase*0.9)*22; e.y=e.y0+Math.sin(e.fase*2.2)*14}
    if(!P.canhao&&sobrepoe(P,e)){
      const pisou=P.vy>0&&(P.y+P.h-e.y)<7;
      if(P.rolar>0||pisou){
        e.vivo=false;poof(e.x+e.w/2,e.y+e.h/2,"#fde68a",10);som(700,0.12,"square",300);
        if(pisou){P.vy=tecla.pulo?-330:-240;P.pulando=false}
      } else dano();
    }
  }

  for(const i of itens){
    if(i.pego||!sobrepoe(P,i))continue;
    i.pego=true;
    if(i.tipo==="pequi"){pequis++;som(980,0.08,"square",1320);poof(i.x+4,i.y+4,"#fde68a",3);if(pequis%50===0){vidas++;toast("50 pequis: +1 vida!")}}
    else if(i.tipo==="letra"){letras.add(i.ch);som(660,0.25,"triangle",1320);poof(i.x+5,i.y+5,"#facc15",8);if(letras.size===4){vidas++;toast("NEXO completo: +1 vida!")}}
    else if(i.tipo==="caixa"){poof(i.x+7,i.y+7,"#d97706",12);som(330,0.2,"square",660);vidas++;toast("Caixa de vida: +1 vida!")}
    atualizarHUD();
  }
  for(const m of marcos) if(!m.ativo&&sobrepoe(P,m)){m.ativo=true;cp={x:m.rx,y:m.ry};som(523,0.3,"triangle",1046);toast("Ponto de controle salvo")}
  if(chefe&&chefe.vivo) atualizarChefe(dt);
  chefeToastCd=Math.max(0,chefeToastCd-dt);
  if(fim&&sobrepoe(P,fim)){
    if(chefe&&chefe.vivo){ if(chefeToastCd<=0){toast("Derrote o Tatu-Canastra antes da bandeira!");chefeToastCd=2} }
    else {vencer();return}
  }

  cam+=(clamp(P.x+P.w/2-VW*0.42+P.dir*16,0,COLS*T-VW)-cam)*Math.min(1,dt*5);
  particulas=particulas.filter(q=>(q.t-=dt)>0); particulas.forEach(q=>{q.vy+=500*dt;q.x+=q.vx*dt;q.y+=q.vy*dt});
  if(Math.floor(tempo*4)!==Math.floor((tempo-dt)*4))$("hTempo").textContent=fmtTempo(tempo);
}
// cenário vivo: anima até nos menus
function animarCenario(dt){
  for(const n of fundo.nuvens){n.x+=n.vel*dt}
  fundo.bandoX+=fundo.bandoVel*dt; if(fundo.bandoX>VWMAX+120){fundo.bandoX=-80-Math.random()*200; fundo.bandoY=24+Math.random()*40}
  const ar=fundo.arara;
  if(tema.araras){ if(ar.ativa){ar.x-=48*dt; if(ar.x<-40)ar.ativa=false} else if((ar.espera-=dt)<=0){ar.ativa=true;ar.x=VW+30;ar.y=28+Math.random()*50;ar.espera=10+Math.random()*10} }
}

function vencer(){
  estado="fim"; enviarPartida(true); som(523,0.15,"square",784); setTimeout(()=>som(784,0.4,"square",1046),160);
  const k=String(faseAtual+1), r=progresso.recordes[k];
  const recorde=!r||tempo<r.tempo;
  if(recorde) progresso.recordes[k]={tempo:Math.round(tempo*10)/10,pequis,letras:letras.size};
  progresso.totalPequis+=pequis;
  const temProxima=faseAtual<FASES.length-1;
  if(temProxima) progresso.liberada=Math.max(progresso.liberada,faseAtual+1);
  salvarProgresso();
  const texto="Pequis: "+pequis+" · Letras: "+letras.size+"/4 · Tempo: "+fmtTempo(tempo)+(recorde?" · NOVO RECORDE!":" · Recorde: "+fmtTempo(r.tempo));
  if(temProxima) mostrarMsg("FASE "+(faseAtual+1)+" CONCLUÍDA!",texto+" · Próxima: "+FASES[faseAtual+1].nome,[["PRÓXIMA FASE",()=>iniciarFase(faseAtual+1)],["MENU",abrirMenu,true]]);
  else mostrarMsg("CERRADO CONQUISTADO!",texto+" · Você terminou as 3 fases. Pequis colhidos no total: "+progresso.totalPequis+".",[["JOGAR DE NOVO",()=>iniciarFase(faseAtual)],["MENU",abrirMenu,true]]);
}

/* ===================== NEXORA API ===================== */
const AK="pregoCerrado";
function lerSessao(k){try{return sessionStorage.getItem(k)||""}catch{return ""}}
function gravarSessao(k,v){try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k)}catch{}}
const api={
  online:false,
  cfg(){const h=location.hostname, web=/^https?:$/.test(location.protocol);const padrao=web&&h==="api.gustavopaulasantos.com.br"?location.origin+"/api":(web&&h.endsWith("gustavopaulasantos.com.br")?"https://api.gustavopaulasantos.com.br/api":(web&&location.pathname.startsWith("/jogos/")?location.origin+"/api":""));
    return{base:(lerLocal(AK+".base")||padrao).trim(),saude:lerLocal(AK+".saude")||"/health",partidas:lerLocal(AK+".partidas")||"/jogos/partidas",token:lerSessao(AK+".token")}},
  async req(metodo,rota,corpo){
    const c=this.cfg(); if(!c.base) throw new Error("API não configurada");
    const ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),5000);
    try{
      const h={"Accept":"application/json"}; if(corpo)h["Content-Type"]="application/json"; if(c.token)h.Authorization="Bearer "+c.token;
      const r=await fetch(c.base.replace(/\/+$/,"")+rota,{method:metodo,headers:h,body:corpo?JSON.stringify(corpo):undefined,signal:ctl.signal});
      const tx=await r.text(); let d=null; try{d=tx?JSON.parse(tx):null}catch{}
      if(!r.ok) throw new Error("HTTP "+r.status); return d;
    } finally{clearTimeout(t)}
  },
  async verificar(){const c=this.cfg(); if(!c.base)this.online=false; else{try{await this.req("GET",c.saude);this.online=true}catch{this.online=false}} statusApi()}
};
function lerFila(){try{const f=JSON.parse(lerLocal(AK+".fila")||"[]");return Array.isArray(f)?f.map((x,i)=>x&&x.id?x:Object.assign({},x,{id:"L"+i+"-"+String(x&&x.registrado_em)})):[]}catch{return []}}
function gravarFila(f){gravarLocal(AK+".fila",JSON.stringify(f.slice(-50)))}
function statusApi(){
  const n=lerFila().length, el=$("hApi");
  el.textContent=api.online?"API ON":(n?"FILA "+n:"API OFF"); el.className=api.online?"ok":(n?"fila":"");
  $("cStatus").textContent=(api.online?"Conectado à API.":"Sem conexão com a API: as partidas ficam guardadas neste aparelho.")+" Partidas na fila: "+n+".";
}
async function enviarPartida(concluida){
  const f=lerFila();
  f.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),jogo:"prego-no-cerrado",versao:VERSAO,fase:faseAtual+1,concluida,pequis,letras:[...letras],tempo_segundos:Math.round(tempo),vidas_restantes:Math.max(0,vidas),registrado_em:new Date().toISOString()});
  gravarFila(f); await sincronizar(true);
}
let filaSync=Promise.resolve();
function sincronizar(silencioso){
  const executar=()=>sincronizarAgora(silencioso);
  const p=filaSync.then(executar,executar);
  filaSync=p.catch(()=>{});
  return p;
}
async function sincronizarAgora(silencioso){
  await api.verificar();
  if(!api.online){if(!silencioso)toast("API fora de alcance: fila guardada");return}
  const enviados=new Set(); let ok=0;
  for(const pl of lerFila()){try{await api.req("POST",api.cfg().partidas,pl);enviados.add(pl.id);ok++}catch{}}
  if(enviados.size) gravarFila(lerFila().filter(x=>!enviados.has(x.id)));
  statusApi(); if(ok)toast(ok+" partida(s) registrada(s) na API");
}
function abrirCfg(){
  if(estado==="jogando")alternarPausa();
  const c=api.cfg(); $("cBase").value=c.base; $("cSaude").value=c.saude; $("cPartidas").value=c.partidas; $("cToken").value=c.token;
  statusApi(); $("cfg").hidden=false; syncMenu();
}
$("bApi").addEventListener("click",abrirCfg);
$("cFechar").addEventListener("click",()=>{$("cfg").hidden=true;syncMenu()});
$("cSync").addEventListener("click",()=>sincronizar(false));
$("cSalvar").addEventListener("click",async()=>{
  const base=$("cBase").value.trim();
  if(base&&!/^https?:\/\/\S+$/i.test(base)){$("cStatus").textContent="URL inválida: comece com http:// ou https://";return}
  const rota=v=>{v=v.trim()||"/";return v.startsWith("/")?v:"/"+v};
  gravarLocal(AK+".base",base); gravarLocal(AK+".saude",rota($("cSaude").value)); gravarLocal(AK+".partidas",rota($("cPartidas").value));
  gravarSessao(AK+".token",$("cToken").value.trim());
  $("cStatus").textContent="Testando…"; await sincronizar(false);
});

/* ===================== DESENHO ===================== */
function desenhaSpr(img,x,y,flip){
  x=Math.round(x);y=Math.round(y);
  if(flip){ctx.save();ctx.translate(x+img.width,y);ctx.scale(-1,1);ctx.drawImage(img,0,0);ctx.restore()} else ctx.drawImage(img,x,y);
}
function desenharFundo(cx,t){
  ctx.drawImage(fundo.ceu,0,0);
  for(const e of fundo.estrelas){ if(e.x<VW&&Math.sin(t*2+e.f)>-0.3){ctx.fillStyle=Math.sin(t*3+e.f)>0.7?"#ffffff":"#9aa6d8";ctx.fillRect(Math.round(e.x),Math.round(e.y),1,1)} }
  const as=tema.astro, ax=Math.round(VW*0.74);
  ctx.fillStyle=as.halo; ctx.beginPath(); ctx.arc(ax,as.y,20,0,7); ctx.fill();
  ctx.fillStyle=as.cor; ctx.beginPath(); ctx.arc(ax,as.y,as.tipo==="lua"?9:13,0,7); ctx.fill();
  if(as.tipo==="lua"){ctx.fillStyle="#c7cff5";ctx.fillRect(ax-3,as.y-2,2,2);ctx.fillRect(ax+2,as.y+3,3,2)}
  for(const n of fundo.nuvens){ const W2=VWMAX+120; const x=((n.x-cx*0.08)%W2+W2)%W2-60; ctx.drawImage(n.img,Math.round(x),Math.round(n.y)) }
  ctx.fillStyle=tema.passaros;
  for(const b of fundo.passaros){
    const x=Math.round(fundo.bandoX+b.dx), y=Math.round(fundo.bandoY+b.y+Math.sin(t*2+b.f)*2);
    if(x<-6||x>VW+6) continue;
    if(Math.floor(t*6+b.f)%2){ctx.fillRect(x,y,1,1);ctx.fillRect(x+1,y+1,1,1);ctx.fillRect(x+2,y+2,1,1);ctx.fillRect(x+3,y+1,1,1);ctx.fillRect(x+4,y,1,1)}
    else {ctx.fillRect(x,y+2,2,1);ctx.fillRect(x+2,y+2,1,1);ctx.fillRect(x+3,y+2,2,1)}
  }
  const s1=-Math.round(cx*0.15)%640; ctx.drawImage(fundo.serras,s1,0); ctx.drawImage(fundo.serras,s1+640,0);
  const ar=fundo.arara;
  if(ar.ativa&&tema.araras){
    const x=Math.round(ar.x), y=Math.round(ar.y+Math.sin(t*3)*3), asa=Math.floor(t*8)%2;
    ctx.fillStyle="#2563eb"; ctx.fillRect(x+2,y+1,7,2); ctx.fillRect(x+9,y+2,6,1); ctx.fillRect(x+12,y+3,4,1);
    ctx.fillStyle="#facc15"; ctx.fillRect(x+2,y+3,5,1);
    ctx.fillStyle="#111827"; ctx.fillRect(x,y+1,2,1); ctx.fillStyle="#f8fafc"; ctx.fillRect(x+1,y,2,1);
    ctx.fillStyle="#1d4ed8"; if(asa)ctx.fillRect(x+4,y-3,4,3); else ctx.fillRect(x+4,y+3,4,3);
  }
  const s2=-Math.round(cx*0.5)%480; ctx.drawImage(fundo.mata,s2,0); ctx.drawImage(fundo.mata,s2+480,0);
}
function desenhar(){
  const cx=Math.round(cam), t=performance.now()/1000;
  desenharFundo(cx,t);
  const a=Math.max(0,Math.floor(cx/T)), b=Math.min(COLS-1,a+Math.ceil(VW/T)+1);
  if(tema.agua){
    for(let tx=a;tx<=b;tx++) if(G[ROWS-1][tx]!=="#"){
      const x=tx*T-cx; ctx.fillStyle=tema.agua[0]; ctx.fillRect(x,VH-9,T,9);
      ctx.fillStyle=tema.agua[1]; const o=Math.floor(t*4+tx)%4; ctx.fillRect(x+o*4,VH-9,3,1);
    }
  }
  for(let ty=0;ty<ROWS;ty++)for(let tx=a;tx<=b;tx++){
    const c=G[ty][tx], x=tx*T-cx, y=ty*T+OY;
    if(c==="#"){
      const topo=!(ty>0&&G[ty-1][tx]==="#");
      ctx.drawImage(topo?fundo.telhaGrama:fundo.telhaTerra,x,y);
      if(topo&&tile(tx,ty-1)==="."){
        const r=rnd(tx*7.3+ty), fx=x+2+Math.floor(r*11);
        if(r<.3){ctx.fillStyle=tema.grama[2];ctx.fillRect(fx+1,y-2,1,2);ctx.fillStyle=tema.flores[Math.floor(r*97)%tema.flores.length];ctx.fillRect(fx,y-3,3,1);ctx.fillRect(fx+1,y-4,1,1)}
        else if(r<.65){ctx.fillStyle=tema.grama[1];ctx.fillRect(fx,y-2,1,2);ctx.fillRect(fx+2,y-3,1,3);ctx.fillRect(fx+4,y-2,1,2)}
      }
    }
    else if(c==="=")ctx.drawImage(prancha,x,y);
    else if(c==="^")ctx.drawImage(espinho,x,y);
  }
  for(const m of marcos){const x=m.x-cx,y=m.y+OY;ctx.fillStyle="#d1d5db";ctx.fillRect(x,y,1,24);ctx.fillStyle=m.ativo?"#facc15":"#6b7280";ctx.fillRect(x+1,y,6,4)}
  if(fim){const x=fim.x-cx,y=fim.y+OY;ctx.fillStyle="#e5e7eb";ctx.fillRect(x,y,2,40);const w=Math.floor(t*4)%2;ctx.fillStyle="#facc15";ctx.fillRect(x+2,y+1,14,9);ctx.fillStyle="#3b82f6";ctx.fillRect(x+2,y+4,14,3);ctx.fillRect(x+16,y+2+w,1,6);ctx.fillStyle="#5b6b7f";ctx.fillRect(x-3,y+36,8,4)}
  ctx.font="bold 8px monospace";ctx.textAlign="center";ctx.textBaseline="middle";
  for(const i of itens){
    if(i.pego)continue; const x=i.x-cx; if(x<-20||x>VW+20)continue;
    const by=Math.round(Math.sin(t*3+i.x)*1.5), y=i.y+OY+by;
    if(i.tipo==="pequi"){ctx.drawImage(pequiSpr,Math.round(x),y); if(Math.floor(t*2+i.x)%5===0){ctx.fillStyle="#ffffff";ctx.fillRect(Math.round(x)+2,y+2,1,1)}}
    else if(i.tipo==="letra"){ctx.fillStyle="#b45309";ctx.fillRect(x,y,10,10);ctx.fillStyle="#facc15";ctx.fillRect(x+1,y+1,8,8);ctx.fillStyle="#7c2d12";ctx.fillText(i.ch,x+5,y+5.5)}
    else {const y2=i.y+OY;ctx.fillStyle="#7c4a1e";ctx.fillRect(x,y2,14,14);ctx.fillStyle="#a16207";ctx.fillRect(x+1,y2+1,12,12);ctx.fillStyle="#7c4a1e";ctx.fillRect(x+1,y2+6,12,1);ctx.drawImage(coracao,x+3,y2+4)}
  }
  for(const c of canhoes){
    const x=c.x-cx+7,y=c.y+OY+7; if(x<-20||x>VW+20)continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(c.vy,c.vx)+Math.PI/2);
    const pulso=P&&P.canhao===c?Math.round(Math.sin(t*12)):0;
    ctx.fillStyle="#5c3310";ctx.fillRect(-7-pulso,-7,14+pulso*2,14);ctx.fillStyle="#8a5a2b";ctx.fillRect(-6-pulso,-6,12+pulso*2,12);
    ctx.fillStyle="#d4a017";ctx.fillRect(-6-pulso,-3,12+pulso*2,1);ctx.fillRect(-6-pulso,3,12+pulso*2,1);
    ctx.fillStyle="#1f1307";ctx.fillRect(-4,-7,8,2);ctx.restore();
  }
  for(const e of inimigos){
    if(!e.vivo)continue; const x=e.x-cx; if(x<-20||x>VW+20)continue;
    if(e.tipo==="besouro")desenhaSpr(Math.floor(t*6)%2?besA:besB,x,e.y+OY,e.vx>0);
    else desenhaSpr(Math.floor(t*14)%2?vesA:vesB,x,e.y+OY,Math.cos(e.fase*0.9)>0);
  }
  if(chefe&&chefe.vivo){
    const x=Math.round(chefe.x-cx), y=Math.round(chefe.y+OY);
    if(!(chefe.recuo>0&&Math.floor(t*12)%2)) desenhaSpr(tatuImg,x,y,chefe.dir>0);
    for(let i=0;i<3;i++){ctx.fillStyle=i<chefe.vida?"#facc15":"#3b4a60";ctx.fillRect(Math.round(chefe.x-cx)+i*6,y-4,4,2)}
  }
  if(P&&!P.canhao&&!(P.invul>0&&Math.floor(t*20)%2)){
    const x=Math.round(P.x-cx), y=Math.round(P.y+OY);
    ctx.fillStyle="rgba(0,0,0,.25)"; if(P.noChao)ctx.fillRect(x+1,y+13,8,2);
    if(P.rolar>0){ctx.save();ctx.translate(x+5,y+7);ctx.rotate(P.giro);ctx.drawImage(macacoA,-6,-7);ctx.restore()}
    else{const img=!P.noChao?macacoPulo:(Math.abs(P.vx)>10&&Math.floor(t*10)%2?macacoB:macacoA);desenhaSpr(img,x-1,y,P.dir<0)}
  }
  for(const f of fundo.vagalumes){
    const x=Math.round(f.x-cx*0.9+Math.sin(t+f.f)*8), y=Math.round(f.y+Math.sin(t*0.7+f.f)*6);
    if(x<0||x>VW||Math.sin(t*2.5+f.f)<0.2) continue;
    ctx.fillStyle="rgba(250,240,140,.35)"; ctx.fillRect(x-1,y-1,3,3); ctx.fillStyle="#fff7a8"; ctx.fillRect(x,y,1,1);
  }
  for(const q of particulas){ctx.fillStyle=q.cor;ctx.fillRect(Math.round(q.x-cx),Math.round(q.y+OY),2,2)}
}

/* ===================== INTERFACE ===================== */
function fmtTempo(s){s=Math.floor(s);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
function atualizarHUD(){
  $("hFase").textContent="F"+(faseAtual+1);
  $("hPequis").textContent=pequis;
  document.querySelectorAll("#hLetras b").forEach(b=>b.classList.toggle("ok",letras.has(b.dataset.l)));
  $("hVidas").textContent="♥ "+Math.max(0,vidas);
  $("hTempo").textContent=fmtTempo(tempo);
}
let toastT; function toast(m){const el=$("toast");el.textContent=m;el.classList.add("vis");clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove("vis"),2200)}
function syncMenu(){document.body.classList.toggle("menu",!$("msg").hidden||!$("cfg").hidden)}
function mostrarMsg(titulo,texto,botoes,comFases){
  $("mTitulo").textContent=titulo; $("mTexto").textContent=texto;
  const caixa=$("mBotoes"); caixa.textContent="";
  for(const [rotulo,acao,sec] of botoes){const b=document.createElement("button");b.type="button";b.textContent=rotulo;if(sec)b.className="sec";b.addEventListener("click",()=>{iniciarAudio();acao()});caixa.appendChild(b)}
  const lista=$("mFases"); lista.textContent=""; lista.hidden=!comFases;
  if(comFases) FASES.forEach((f,i)=>{
    const b=document.createElement("button"); b.type="button"; b.disabled=i>progresso.liberada;
    const r=progresso.recordes[String(i+1)];
    const nome=document.createElement("span"); nome.textContent=(i+1)+" · "+f.nome;
    const rec=document.createElement("span"); rec.className="rec"; rec.textContent=b.disabled?"BLOQUEADA":(r?"✓ "+fmtTempo(r.tempo):"NOVA");
    b.append(nome,rec); b.addEventListener("click",()=>{iniciarAudio();iniciarFase(i)}); lista.appendChild(b);
  });
  $("msg").hidden=false; syncMenu();
  const primeiro=caixa.querySelector("button"); if(primeiro) primeiro.focus();
}
function esconderMsg(){$("msg").hidden=true;syncMenu()}
function abrirMenu(){
  estado="menu";
  const prox=Math.min(progresso.liberada,FASES.length-1);
  if(faseAtual!==prox||!G.length) carregarFase(prox);
  P=novoJogador(); P.noChao=true; particulas=[]; cam=0;
  mostrarMsg("PREGO NO CERRADO","Ajude o macaco-prego Prego a colher pequis pelo Cerrado, juntar as letras N-E-X-O e chegar à bandeira. O progresso fica salvo neste aparelho e cada partida é registrada na Nexora API. Pequis colhidos até agora: "+progresso.totalPequis+".",
    [["JOGAR FASE "+(prox+1),()=>iniciarFase(prox)]],true);
}
function alternarPausa(){
  if(estado==="jogando"){estado="pausa";mostrarMsg("PAUSA",FASES[faseAtual].nome+": o Prego está esperando na trilha.",[["CONTINUAR",()=>{estado="jogando";esconderMsg()}],["MENU",()=>{if(tempo>=1)enviarPartida(false);abrirMenu()},true]])}
  else if(estado==="pausa"){estado="jogando";esconderMsg()}
}
$("bPausa").addEventListener("click",alternarPausa);
$("bSom").textContent=somLigado?"SOM ON":"SOM OFF";
$("bSom").addEventListener("click",()=>{iniciarAudio();somLigado=!somLigado;gravarLocal("pregoCerrado.som",somLigado?"on":"off");$("bSom").textContent=somLigado?"SOM ON":"SOM OFF"});
function soltarTeclas(){for(const k of Object.keys(tecla))tecla[k]=false}
document.addEventListener("visibilitychange",()=>{if(document.hidden){soltarTeclas();if(estado==="jogando")alternarPausa()}});
addEventListener("blur",soltarTeclas);

function redimensionar(){
  const r=$("area"), cs=getComputedStyle(r), gir=$("girar");
  const extra=gir.offsetHeight?gir.offsetHeight+14:0;
  const w=r.clientWidth, h=r.clientHeight-parseFloat(cs.paddingBottom||0)-parseFloat(cs.paddingTop||0)-extra;
  let novoVW=VWMAX;
  if(w/h<1.2){const s=Math.min(h/VH,w/224); novoVW=clamp(Math.floor(w/s),224,VWMAX)}
  if(novoVW!==VW){VW=novoVW; tela.width=VW; ctx=tela.getContext("2d"); ctx.imageSmoothingEnabled=false}
  let s=Math.min(w/VW,h/VH); if(s>=3)s=Math.floor(s);
  tela.style.width=Math.floor(VW*s)+"px"; tela.style.height=Math.floor(VH*s)+"px";
}
addEventListener("resize",redimensionar);

/* ===================== LAÇO PRINCIPAL ===================== */
const DT=1/60; let acc=0, ultimo=performance.now();
function quadro(agora){
  acc+=Math.min(0.1,(agora-ultimo)/1000); ultimo=agora;
  while(acc>=DT){if(estado==="jogando")atualizar(DT); animarCenario(DT); acc-=DT}
  desenhar(); requestAnimationFrame(quadro);
}
function iniciar(){
  carregarFase(Math.min(progresso.liberada,FASES.length-1)); P=novoJogador(); P.noChao=true;
  redimensionar(); abrirMenu(); atualizarHUD(); requestAnimationFrame(quadro); sincronizar(true);
}
addEventListener("online",()=>sincronizar(true));
window.claude?.hot?.snapshot?.(()=>({fase:faseAtual}));
window.claude?.hot?.ready ? window.claude.hot.ready(iniciar) : iniciar();
