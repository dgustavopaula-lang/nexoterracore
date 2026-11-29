"use strict";
/* ===================== CONSTANTES ===================== */
const VW=320, VH=180, T=16, ROWS=11, COLS=170, OY=VH-ROWS*T;
const VEL=95, ROLL=190, PULO=320, GRAV=900;
const $=id=>document.getElementById(id);
const tela=$("tela"), ctx=tela.getContext("2d"); ctx.imageSmoothingEnabled=false;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function lerLocal(k){try{return localStorage.getItem(k)}catch{return null}}
function gravarLocal(k,v){try{localStorage.setItem(k,v)}catch{}}

/* ===================== FASE (construída em código) ===================== */
const G=Array.from({length:ROWS},()=>Array(COLS).fill("."));
const chao=(a,b,h)=>{for(let x=a;x<=b;x++)for(let y=ROWS-h;y<ROWS;y++)G[y][x]="#"};
const plat=(a,b,y)=>{for(let x=a;x<=b;x++)G[y][x]="="};
const p=(x,y,c)=>{G[y][x]=c};
const fila=(a,b,y)=>{for(let x=a;x<=b;x++)p(x,y,"o")};
const arco=(x0,n,y)=>{for(let i=0;i<n;i++)p(x0+i,y-Math.round(Math.sin(i/(n-1)*Math.PI)*2),"o")};

chao(0,20,2); arco(5,5,6); p(14,8,"e"); fila(17,19,7);
chao(24,40,2); plat(28,32,5); fila(28,32,4); p(30,2,"N"); p(36,8,"e"); arco(34,5,6);
chao(41,45,3); fila(42,44,5);
chao(46,55,2); p(49,8,"^"); p(50,8,"^"); p(52,5,"v"); p(55,8,"c");
plat(58,59,6); p(58,5,"o"); p(59,5,"o");
chao(63,81,2); p(64,8,"k"); p(68,8,"B"); fila(65,67,7); plat(72,76,5); p(74,3,"E"); p(70,8,"e"); p(78,8,"e"); fila(72,76,4);
chao(85,92,2); chao(93,100,4); p(88,8,"e"); fila(94,99,5); p(97,3,"X");
plat(103,104,6); plat(107,108,5); p(103,5,"o"); p(104,5,"o"); p(107,4,"o"); p(108,4,"o"); p(105,3,"v");
chao(111,149,2); p(112,8,"k"); p(115,8,"^"); p(116,8,"^"); p(119,8,"e"); p(122,8,"e"); arco(117,6,6);
plat(126,128,6); plat(130,132,4); fila(126,128,5); p(131,2,"O");
p(138,8,"e"); p(143,8,"e"); p(141,5,"v"); arco(136,8,6); p(149,8,"c");
chao(156,169,2); fila(158,162,7); p(165,8,"F");
const INICIO={tx:2,ty:8};

/* entidades extraídas do mapa */
const itens=[], inimigos=[], canhoes=[], marcos=[]; let fim=null;
for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
  const c=G[y][x], px=x*T, py=y*T;
  if(c==="o") itens.push({tipo:"pequi",x:px+4,y:py+4,w:8,h:8});
  else if("NEXO".includes(c)&&c!==".") itens.push({tipo:"letra",ch:c,x:px+3,y:py+3,w:10,h:10});
  else if(c==="B") itens.push({tipo:"caixa",x:px+1,y:py+2,w:14,h:14});
  else if(c==="e") inimigos.push({tipo:"besouro",x:px+2,y:py+8,w:12,h:8,vx:-25,vy:0,vivo:true,noChao:false});
  else if(c==="v") inimigos.push({tipo:"vespa",x0:px+3,y0:py+4,x:px+3,y:py+4,w:10,h:8,fase:x,vivo:true});
  else if(c==="c") canhoes.push({x:px+1,y:py+2,w:14,h:14,vx:230,vy:-340,cool:0});
  else if(c==="k") marcos.push({x:px+6,y:py-8,w:8,h:24,ativo:false,rx:px+3,ry:(y+1)*T-14});
  else if(c==="F") fim={x:px+2,y:py-24,w:14,h:40};
  else continue;
  G[y][x]=".";
}
const solido=(tx,ty)=>tx<0||tx>=COLS?true:(ty<0||ty>=ROWS?false:G[ty][tx]==="#");
const tile=(tx,ty)=>(tx<0||tx>=COLS||ty<0||ty>=ROWS)?".":G[ty][tx];

/* ===================== FÍSICA DE CAIXAS ===================== */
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
    for(let tx=l;tx<=r;tx++){
      if(solido(tx,ty)||(tile(tx,ty)==="="&&baseAntes<=ty*T+0.5)){o.y=ty*T-o.h; o.vy=0; o.noChao=true; return}
    }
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
function spr(linhas,pal){
  const h=linhas.length,w=linhas[0].length,c=document.createElement("canvas");c.width=w;c.height=h;
  const x=c.getContext("2d");
  linhas.forEach((l,j)=>{for(let i=0;i<w;i++){const k=l[i]; if(k!=="."&&pal[k]){x.fillStyle=pal[k];x.fillRect(i,j,1,1)}}});
  return c;
}
const PM={F:"#3b2412",f:"#7a4b2a",c:"#f1d7b0",k:"#111111",n:"#9a5b3a",y:"#facc15",t:"#7a4b2a"};
const corpoM=["......FFFF..",".....FFFFFF.","....ffccccf.","....fckcckf.","....fcccccf.",".....fcnncf.","......yyyy..","....ffyyyff.","t..ffccccff.","t...ffccff..",".t..ffffff..","..ttff..ff.."];
const macacoA=spr([...corpoM,"....ff..ff..","...FF...FF.."],PM);
const macacoB=spr([...corpoM,".....ff.ff..","....FF..FF.."],PM);
const macacoPulo=spr([...corpoM,"...ff....ff.","..FF......FF"],PM);
const coracao=spr([".rr.rr..","rrrrrrr.","rrrrrrr.",".rrrrr..","..rrr...","...r...."],{r:"#ef4444"});
const PB={p:"#e5e7eb",m:"#a5b4fc",e:"#0e7490",d:"#475569"};
const bitA=spr(["...pp...","..mmmm..",".memmem.",".mmmmmm.","..d..d.."],PB);
const bitB=spr(["..p..p..","..mmmm..",".memmem.",".mmmmmm.","..d..d.."],PB);
const PBe={k:"#111827",r:"#b91c1c",R:"#fca5a5"};
const besA=spr(["..k......k..","...k....k...","...rrrrrr...","..rRrrrrRr..",".rrrrrrrrrr.",".rRrrrrrrRr.","..rrrrrrrr..",".k.k.k..k.k."],PBe);
const besB=spr(["..k......k..","...k....k...","...rrrrrr...","..rRrrrrRr..",".rrrrrrrrrr.",".rRrrrrrrRr.","..rrrrrrrr..","..k.k..k.k.."],PBe);
const PV={w:"#e0f2fe",y:"#facc15",k:"#111827"};
const vesA=spr(["..ww..ww..","..ww..ww..",".yykyykyy.","kyykyykyyk",".yykyykyy.","...k..k...","..........",".........."],PV);
const vesB=spr(["..........","..ww..ww..",".yykyykyy.","kyykyykyyk",".yykyykyy.","...k..k...","..........",".........."],PV);
const pequiSpr=spr(["...gg...","..yyyy..",".yYyyyy.",".yYyyyy.",".yyyyyy.","..yyyy..",".......:"],{g:"#16a34a",y:"#eab308",Y:"#fde68a"});

function rnd(s){s=Math.sin(s*127.1)*43758.5453;return s-Math.floor(s)}
function telha(grama){
  const c=document.createElement("canvas");c.width=T;c.height=T;const x=c.getContext("2d");
  x.fillStyle="#7a4b22";x.fillRect(0,0,T,T);
  for(let i=0;i<14;i++){x.fillStyle=i%2?"#5e3816":"#94612f";x.fillRect(Math.floor(rnd(i+3)*15),Math.floor(rnd(i+9)*15),2,1)}
  if(grama){x.fillStyle="#3fa34d";x.fillRect(0,0,T,4);x.fillStyle="#2b7a37";for(let i=0;i<T;i+=2)x.fillRect(i,4,1,(i*7)%3+1);x.fillStyle="#7fd36b";x.fillRect(0,0,T,1)}
  return c;
}
const telhaGrama=telha(true), telhaTerra=telha(false);
const prancha=(()=>{const c=document.createElement("canvas");c.width=T;c.height=6;const x=c.getContext("2d");x.fillStyle="#a16207";x.fillRect(0,0,T,5);x.fillStyle="#d97706";x.fillRect(0,0,T,1);x.fillStyle="#6b4106";x.fillRect(0,5,T,1);x.fillRect(7,1,1,4);return c})();
const espinho=(()=>{const c=document.createElement("canvas");c.width=T;c.height=T;const x=c.getContext("2d");for(let k=0;k<3;k++){for(let i=0;i<8;i++){x.fillStyle=i<2?"#a3e635":"#166534";const w=Math.max(1,Math.floor(i/2)+1);x.fillRect(k*5+3-Math.floor(w/2),8+i,w,1)}}return c})();

/* fundo com paralaxe */
const ceu=(()=>{const c=document.createElement("canvas");c.width=VW;c.height=VH;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,0,VH);g.addColorStop(0,"#13213d");g.addColorStop(.5,"#2a4f6e");g.addColorStop(.82,"#d98b4f");g.addColorStop(1,"#f2c27b");
  x.fillStyle=g;x.fillRect(0,0,VW,VH);x.fillStyle="rgba(255,216,155,.85)";x.beginPath();x.arc(236,118,16,0,7);x.fill();return c})();
const serras=(()=>{const c=document.createElement("canvas");c.width=640;c.height=VH;const x=c.getContext("2d");
  [["#30506a",110,22],["#22403f",130,16]].forEach(([cor,base,amp],k)=>{x.fillStyle=cor;for(let i=0;i<640;i++){const h=base-amp*(Math.sin(i/45+k)*0.6+Math.sin(i/17+k*2)*0.25+Math.sin(i*2*Math.PI/640)*0.4);x.fillRect(i,Math.round(h),1,VH)}});return c})();
const mata=(()=>{const c=document.createElement("canvas");c.width=320;c.height=VH;const x=c.getContext("2d");const cor="#16301f";x.fillStyle=cor;
  function palmeira(px,base,h){for(let i=0;i<h;i++){px+=Math.sin(i/h*1.5)*0.3;x.fillRect(Math.round(px),base-i,3,1)}const tx=Math.round(px)+1,ty=base-h;
    for(const a of [-2.9,-2.4,-1.8,-1.2,-0.6,-0.2]){for(let r=0;r<20;r++){x.fillRect(Math.round(tx+Math.cos(a)*r),Math.round(ty+Math.sin(a)*r+r*r/36),2,2)}}}
  palmeira(30,VH,70);palmeira(120,VH,55);palmeira(205,VH,80);palmeira(280,VH,60);
  for(let i=0;i<320;i++){const h=VH-22-Math.round(6*Math.sin(i/9)+4*Math.sin(i/4));x.fillRect(i,h,1,VH-h)}return c})();

/* ===================== SOM ===================== */
let ac=null, somLigado=lerLocal("pregoCerrado.som")!=="off";
function iniciarAudio(){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==="suspended")ac.resume()}catch{}}
function som(f,d,tipo,f2){
  if(!ac||!somLigado)return;
  try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=tipo||"square";o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
    g.gain.setValueAtTime(0.05,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}catch{}
}

/* ===================== ESTADO ===================== */
let estado="menu", P, bit, cam=0, pequis=0, letras=new Set(), vidas=5, parceiro=false, tempo=0, cp, particulas=[], avisouCanhao=false;
let melhor=parseFloat(lerLocal("pregoCerrado.melhor")||"0")||0;

function novoJogo(snap){
  P={x:INICIO.tx*T+3,y:(INICIO.ty+1)*T-14,w:10,h:14,vx:0,vy:0,dir:1,noChao:false,rolar:0,rollCd:0,coyote:0,buffer:0,pulando:false,voo:0,invul:0,canhao:null,giro:0};
  cp={x:P.x,y:P.y}; pequis=0; letras=new Set(); vidas=5; parceiro=false; tempo=0; particulas=[];
  itens.forEach(i=>i.pego=false); inimigos.forEach(e=>{e.vivo=true; if(e.tipo==="besouro"){e.vx=-25}}); marcos.forEach(m=>m.ativo=false);
  if(snap){
    Object.assign(P,{x:snap.px,y:snap.py}); cp=snap.cp; pequis=snap.pequis; letras=new Set(snap.letras); vidas=snap.vidas; parceiro=snap.parceiro; tempo=snap.tempo;
    (snap.pegos||[]).forEach((v,i)=>{if(itens[i])itens[i].pego=v}); (snap.mortos||[]).forEach((v,i)=>{if(inimigos[i])inimigos[i].vivo=!v}); (snap.marcos||[]).forEach((v,i)=>{if(marcos[i])marcos[i].ativo=v});
  }
  bit={x:P.x-12,y:P.y-12}; cam=clamp(P.x-VW*0.4,0,COLS*T-VW);
  atualizarHUD();
}

/* ===================== ENTRADA ===================== */
const tecla={esq:false,dir:false,pulo:false,rolar:false}; let puloAntes=false, rolarAntes=false;
const MAPA={ArrowLeft:"esq",KeyA:"esq",ArrowRight:"dir",KeyD:"dir",Space:"pulo",ArrowUp:"pulo",KeyW:"pulo",KeyZ:"pulo",KeyX:"rolar",ShiftLeft:"rolar",ShiftRight:"rolar",KeyJ:"rolar"};
addEventListener("keydown",e=>{
  if(e.target&&e.target.tagName==="INPUT")return;
  if(e.code==="KeyP"||e.code==="Escape"){alternarPausa();return}
  if((e.code==="Enter"||e.code==="Space")&&estado!=="jogando"){e.preventDefault();acaoBotao();return}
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

function dano(){
  if(P.invul>0||estado!=="jogando")return;
  if(parceiro){parceiro=false;P.invul=1.6;P.vy=-200;P.vx=-P.dir*110;P.voo=0.3;P.rolar=0;som(300,0.3,"sawtooth",80);poof(bit.x+4,bit.y+3,"#a5b4fc",12);toast("O Bit protegeu você!");atualizarHUD()}
  else morrer();
}
function morrer(){
  vidas--; som(420,0.6,"square",60); atualizarHUD();
  if(vidas<=0){estado="gameover";enviarPartida(false);mostrarMsg("FIM DE JOGO","Os pequis ficaram para a próxima. Tente de novo a partir do começo.","TENTAR DE NOVO");return}
  Object.assign(P,{x:cp.x,y:cp.y,vx:0,vy:0,rolar:0,voo:0,canhao:null,invul:1.2}); bit={x:P.x-12,y:P.y-12}; cam=clamp(P.x-VW*0.4,0,COLS*T-VW);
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
    else if(P.voo>0){P.voo-=dt;if(eixo)P.vx+=eixo*400*dt;P.vx=clamp(P.vx,-260,260)}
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
    for(const c of canhoes) if(c.cool<=0&&sobrepoe(P,c)){P.canhao=c;P.rolar=0;som(240,0.1,"triangle");if(!avisouCanhao){toast("Barril-canhão: aperte PULAR para disparar");avisouCanhao=true}break}
  }

  // inimigos
  for(const e of inimigos){
    if(!e.vivo||Math.abs(e.x-P.x)>360)continue;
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

  // itens
  for(const i of itens){
    if(i.pego||!sobrepoe(P,i))continue;
    i.pego=true;
    if(i.tipo==="pequi"){pequis++;som(980,0.08,"square",1320);if(pequis%50===0){vidas++;toast("50 pequis: +1 vida!")}}
    else if(i.tipo==="letra"){letras.add(i.ch);som(660,0.25,"triangle",1320);poof(i.x+5,i.y+5,"#facc15",8);if(letras.size===4){vidas++;toast("NEXO completo: +1 vida!")}}
    else if(i.tipo==="caixa"){poof(i.x+7,i.y+7,"#d97706",12);som(330,0.2,"square",660);vidas++;toast("Caixa de vida: +1 vida!")}
    atualizarHUD();
  }
  for(const m of marcos) if(!m.ativo&&sobrepoe(P,m)){m.ativo=true;cp={x:m.rx,y:m.ry};som(523,0.3,"triangle",1046);toast("Ponto de controle salvo")}
  if(fim&&sobrepoe(P,fim)){vencer();return}

  // Bit e câmera
  const k=Math.min(1,dt*6);
  bit.x+=((P.x-P.dir*12)-bit.x)*k; bit.y+=((P.y-14+Math.sin(tempo*4)*2)-bit.y)*k;
  cam+=(clamp(P.x+P.w/2-VW*0.42+P.dir*16,0,COLS*T-VW)-cam)*Math.min(1,dt*5);
  particulas=particulas.filter(q=>(q.t-=dt)>0); particulas.forEach(q=>{q.vy+=500*dt;q.x+=q.vx*dt;q.y+=q.vy*dt});
  if(Math.floor(tempo*4)!==Math.floor((tempo-dt)*4))$("hTempo").textContent=fmtTempo(tempo);
}

function vencer(){
  estado="fim"; enviarPartida(true); som(523,0.15,"square",784); setTimeout(()=>som(784,0.4,"square",1046),160);
  let recorde=false; if(!melhor||tempo<melhor){melhor=tempo;gravarLocal("pregoCerrado.melhor",String(tempo));recorde=true}
  mostrarMsg("FASE CONCLUÍDA!","Pequis: "+pequis+" · Letras: "+letras.size+"/4 · Tempo: "+fmtTempo(tempo)+(recorde?" · NOVO RECORDE!":" · Recorde: "+fmtTempo(melhor)),"JOGAR DE NOVO");
}

/* ===================== NEXOTERRACORE/API ===================== */
const AK="pregoCerrado";
function lerSessao(k){try{return sessionStorage.getItem(k)||""}catch{return ""}}
function gravarSessao(k,v){try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k)}catch{}}
const api={
  online:false,
  cfg(){const padrao=/^https?:$/.test(location.protocol)&&location.pathname.startsWith("/jogos/")?location.origin+"/api":"";return{base:(lerLocal(AK+".base")||padrao).trim(),saude:lerLocal(AK+".saude")||"/health",partidas:lerLocal(AK+".partidas")||"/jogos/partidas",token:lerSessao(AK+".token")}},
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
function lerFila(){try{const f=JSON.parse(lerLocal(AK+".fila")||"[]");return Array.isArray(f)?f:[]}catch{return []}}
function gravarFila(f){gravarLocal(AK+".fila",JSON.stringify(f.slice(-50)))}
function statusApi(){
  const n=lerFila().length, el=$("hApi");
  el.textContent=api.online?"API ON":(n?"FILA "+n:"API OFF"); el.className=api.online?"ok":(n?"fila":"");
  $("cStatus").textContent=(api.online?"Conectado à API.":"Sem conexão com a API: as partidas ficam guardadas neste aparelho.")+" Partidas na fila: "+n+".";
}
async function enviarPartida(concluida){
  const f=lerFila();
  f.push({jogo:"prego-no-cerrado",versao:"0.2",fase:1,concluida,pequis,letras:[...letras],tempo_segundos:Math.round(tempo),vidas_restantes:Math.max(0,vidas),registrado_em:new Date().toISOString()});
  gravarFila(f); await sincronizar(true);
}
async function sincronizar(silencioso){
  await api.verificar();
  if(!api.online){if(!silencioso)toast("API fora de alcance: fila guardada");return}
  const resto=[]; let ok=0;
  for(const pl of lerFila()){try{await api.req("POST",api.cfg().partidas,pl);ok++}catch{resto.push(pl)}}
  gravarFila(resto); statusApi(); if(ok)toast(ok+" partida(s) registrada(s) na API");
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
function desenhar(){
  const cx=Math.round(cam), t=tempo;
  ctx.drawImage(ceu,0,0);
  const s1=-Math.round(cx*0.15)%640; ctx.drawImage(serras,s1,0); ctx.drawImage(serras,s1+640,0);
  const s2=-Math.round(cx*0.5)%320; ctx.drawImage(mata,s2,0); ctx.drawImage(mata,s2+320,0);
  const a=Math.floor(cx/T), b=a+Math.ceil(VW/T)+1;
  for(let ty=0;ty<ROWS;ty++)for(let tx=a;tx<=b&&tx<COLS;tx++){
    const c=G[ty][tx], x=tx*T-cx, y=ty*T+OY;
    if(c==="#")ctx.drawImage(ty>0&&G[ty-1][tx]==="#"?telhaTerra:telhaGrama,x,y);
    else if(c==="=")ctx.drawImage(prancha,x,y);
    else if(c==="^")ctx.drawImage(espinho,x,y);
  }
  // marcos e chegada
  for(const m of marcos){const x=m.x-cx,y=m.y+OY;ctx.fillStyle="#d1d5db";ctx.fillRect(x,y,1,24);ctx.fillStyle=m.ativo?"#facc15":"#6b7280";ctx.fillRect(x+1,y,6,4)}
  if(fim){const x=fim.x-cx,y=fim.y+OY;ctx.fillStyle="#e5e7eb";ctx.fillRect(x,y,2,40);const w=Math.floor(t*4)%2;ctx.fillStyle="#facc15";ctx.fillRect(x+2,y+1,14,9);ctx.fillStyle="#3b82f6";ctx.fillRect(x+2,y+4,14,3);ctx.fillRect(x+16,y+2+w,1,6);ctx.fillStyle="#5b6b7f";ctx.fillRect(x-3,y+36,8,4)}
  // itens
  ctx.font="bold 8px monospace";ctx.textAlign="center";ctx.textBaseline="middle";
  for(const i of itens){
    if(i.pego)continue; const x=i.x-cx; if(x<-20||x>VW+20)continue;
    const by=Math.round(Math.sin(t*3+i.x)*1.5), y=i.y+OY+by;
    if(i.tipo==="pequi")ctx.drawImage(pequiSpr,Math.round(x),y);
    else if(i.tipo==="letra"){ctx.fillStyle="#b45309";ctx.fillRect(x,y,10,10);ctx.fillStyle="#facc15";ctx.fillRect(x+1,y+1,8,8);ctx.fillStyle="#7c2d12";ctx.fillText(i.ch,x+5,y+5.5)}
    else {const y2=i.y+OY;ctx.fillStyle="#7c4a1e";ctx.fillRect(x,y2,14,14);ctx.fillStyle="#a16207";ctx.fillRect(x+1,y2+1,12,12);ctx.fillStyle="#7c4a1e";ctx.fillRect(x+1,y2+6,12,1);ctx.drawImage(coracao,x+3,y2+4)}
  }
  // canhões
  for(const c of canhoes){
    const x=c.x-cx+7,y=c.y+OY+7; if(x<-20||x>VW+20)continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(c.vy,c.vx)+Math.PI/2);
    const pulso=P.canhao===c?Math.round(Math.sin(t*12)):0;
    ctx.fillStyle="#5c3310";ctx.fillRect(-7-pulso,-7,14+pulso*2,14);ctx.fillStyle="#8a5a2b";ctx.fillRect(-6-pulso,-6,12+pulso*2,12);
    ctx.fillStyle="#d4a017";ctx.fillRect(-6-pulso,-3,12+pulso*2,1);ctx.fillRect(-6-pulso,3,12+pulso*2,1);
    ctx.fillStyle="#1f1307";ctx.fillRect(-4,-7,8,2);ctx.restore();
  }
  // inimigos
  for(const e of inimigos){
    if(!e.vivo)continue; const x=e.x-cx; if(x<-20||x>VW+20)continue;
    if(e.tipo==="besouro")desenhaSpr(Math.floor(t*6)%2?besA:besB,x,e.y+OY,e.vx>0);
    else desenhaSpr(Math.floor(t*14)%2?vesA:vesB,x,e.y+OY,Math.cos(e.fase*0.9)>0);
  }
  // Bit
  if(parceiro)desenhaSpr(Math.floor(t*10)%2?bitA:bitB,bit.x-cx,bit.y+OY,P.dir<0);
  // Prego (macaco-prego)
  if(!P.canhao&&!(P.invul>0&&Math.floor(t*20)%2)){
    const x=Math.round(P.x-cx), y=Math.round(P.y+OY);
    ctx.fillStyle="rgba(0,0,0,.25)"; if(P.noChao)ctx.fillRect(x+1,y+13,8,2);
    if(P.rolar>0){ctx.save();ctx.translate(x+5,y+7);ctx.rotate(P.giro);ctx.drawImage(macacoA,-6,-7);ctx.restore()}
    else{const img=!P.noChao?macacoPulo:(Math.abs(P.vx)>10&&Math.floor(t*10)%2?macacoB:macacoA);desenhaSpr(img,x-1,y,P.dir<0)}
  }
  for(const q of particulas){ctx.fillStyle=q.cor;ctx.fillRect(Math.round(q.x-cx),Math.round(q.y+OY),2,2)}
}

/* ===================== INTERFACE ===================== */
function fmtTempo(s){s=Math.floor(s);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
function atualizarHUD(){
  $("hPequis").textContent=pequis;
  document.querySelectorAll("#hLetras b").forEach(b=>b.classList.toggle("ok",letras.has(b.dataset.l)));
  $("hVidas").textContent="♥ "+Math.max(0,vidas);
  $("hTempo").textContent=fmtTempo(tempo);
}
let toastT; function toast(m){const el=$("toast");el.textContent=m;el.classList.add("vis");clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove("vis"),2200)}
function syncMenu(){document.body.classList.toggle("menu",!$("msg").hidden||!$("cfg").hidden)}
function mostrarMsg(titulo,texto,botao){$("mTitulo").textContent=titulo;$("mTexto").textContent=texto;$("mBotao").textContent=botao;$("msg").hidden=false;syncMenu();$("mBotao").focus()}
function acaoBotao(){
  iniciarAudio();
  if(estado==="pausa"){estado="jogando";$("msg").hidden=true;syncMenu();return}
  if(estado!=="jogando"){novoJogo();estado="jogando";$("msg").hidden=true;syncMenu()}
}
function alternarPausa(){
  if(estado==="jogando"){estado="pausa";mostrarMsg("PAUSA","Prego está esperando na trilha.","CONTINUAR")}
  else if(estado==="pausa")acaoBotao();
}
$("mBotao").addEventListener("click",acaoBotao);
$("bPausa").addEventListener("click",alternarPausa);
$("bSom").textContent=somLigado?"SOM ON":"SOM OFF";
$("bSom").addEventListener("click",()=>{iniciarAudio();somLigado=!somLigado;gravarLocal("pregoCerrado.som",somLigado?"on":"off");$("bSom").textContent=somLigado?"SOM ON":"SOM OFF"});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&estado==="jogando")alternarPausa()});

function redimensionar(){
  const r=$("area"), cs=getComputedStyle(r);
  const w=r.clientWidth, h=r.clientHeight-parseFloat(cs.paddingBottom||0)-parseFloat(cs.paddingTop||0);
  let s=Math.min(w/VW,h/VH); if(s>=3)s=Math.floor(s);
  tela.style.width=Math.floor(VW*s)+"px"; tela.style.height=Math.floor(VH*s)+"px";
}
addEventListener("resize",redimensionar);

/* ===================== LAÇO PRINCIPAL ===================== */
const DT=1/60; let acc=0, ultimo=performance.now();
function quadro(agora){
  acc+=Math.min(0.1,(agora-ultimo)/1000); ultimo=agora;
  while(acc>=DT){if(estado==="jogando")atualizar(DT); acc-=DT}
  desenhar(); requestAnimationFrame(quadro);
}
function iniciar(dados){
  const snap=dados&&dados.snap;
  novoJogo(snap&&snap.estado!=="menu"?snap:null);
  if(snap&&(snap.estado==="jogando"||snap.estado==="pausa")){estado="pausa";mostrarMsg("PAUSA","O jogo foi atualizado. Seu progresso continua aqui.","CONTINUAR")}
  redimensionar(); syncMenu(); requestAnimationFrame(quadro); api.verificar();
}
window.claude?.hot?.snapshot?.(()=>({snap:{estado,px:P.x,py:P.y,cp,pequis,letras:[...letras],vidas,parceiro,tempo,pegos:itens.map(i=>!!i.pego),mortos:inimigos.map(e=>!e.vivo),marcos:marcos.map(m=>m.ativo)}}));
window.claude?.hot?.ready ? window.claude.hot.ready(iniciar) : iniciar(window.claude?.hot?.data ?? {});
