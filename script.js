(function(){
"use strict";
document.documentElement.classList.add("js");
document.getElementById("year").textContent=new Date().getFullYear();
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var journey=document.querySelector(".journey"), canvas=document.getElementById("scene"),
    ctx=canvas.getContext("2d"), chapters=[].slice.call(document.querySelectorAll(".chapter")),
    railFill=document.getElementById("railFill"), cue=document.getElementById("scrollCue");
var W=0,H=0,DPR=1;
function resize(){
  DPR=Math.min(window.devicePixelRatio||1,2);
  W=canvas.clientWidth; H=canvas.clientHeight;
  canvas.width=Math.round(W*DPR); canvas.height=Math.round(H*DPR);
}
window.addEventListener("resize",resize);

/* Sprite stacks: transparent SVG slice strips, ground slice left.
   Rendered bottom to top, each slice rotated, squashed for camera pitch, lifted. */
var META={
 hero0:{w:24,d:24,s:38},hero1:{w:24,d:24,s:38},hero2:{w:24,d:24,s:38},hero3:{w:24,d:24,s:38},
 laptop:{w:30,d:24,s:20},shield:{w:26,d:14,s:34},book:{w:28,d:22,s:14},
 orb:{w:22,d:22,s:24},orbGold:{w:22,d:22,s:24},orbPurple:{w:22,d:22,s:24},
 tower:{w:26,d:26,s:46},tree:{w:26,d:26,s:36},cap:{w:30,d:30,s:16},pillar:{w:24,d:24,s:40}
};
var imgs={};
Object.keys(META).forEach(function(name){
  var im=new Image(); im.src="assets/sprites/"+name+".svg"; imgs[name]=im;
});
function drawStack(name,x,y,scale,turn,squash){
  var m=META[name],im=imgs[name];
  if(!im||!im.complete||!im.naturalWidth)return;
  ctx.save();
  ctx.fillStyle="rgba(10,14,26,.28)";
  ctx.beginPath();ctx.ellipse(x,y+4,m.w*scale*.42,m.w*scale*.13,0,0,Math.PI*2);ctx.fill();
  ctx.imageSmoothingEnabled=false;
  for(var z=0;z<m.s;z++){
    ctx.save();
    ctx.translate(x,y-z*scale);
    ctx.rotate(turn);
    ctx.scale(1,squash==null?0.75:squash);
    ctx.drawImage(im,z*m.w,0,m.w,m.d,-m.w*scale/2,-m.d*scale/2,m.w*scale,m.d*scale);
    ctx.restore();
  }
  ctx.restore();
}

/* Chapter palettes: sky top, sky bottom, far, near, ground */
var KEYS=[
 ["#2b3a63","#f2a65a","#4a4468","#2e2a4a","#3d3350"],  /* Dhaka dawn */
 ["#7ec8e3","#fdf0d0","#8fb8a8","#4a7a68","#5c8a5e"],  /* builder day */
 ["#0b1226","#24365e","#1a2748","#101a33","#16223e"],  /* defender night */
 ["#3a5a8c","#f2c14e","#5a6a9c","#33436e","#2e3d5e"],  /* product city dusk */
 ["#6b4a7a","#e8a87c","#7a5a72","#4a3550","#54384a"],  /* archive evening */
 ["#f2a65a","#fde8c0","#d98a6a","#a85a4a","#8a5a44"],  /* honours sunrise */
 ["#8fd0e8","#fff3d6","#a8c8a0","#6a9a72","#7aa86e"]   /* horizon morning */
];
function hex(c){return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];}
function mix(a,b,t){var A=hex(a),B=hex(b);return "rgb("+A.map(function(v,i){return Math.round(v+(B[i]-v)*t);}).join(",")+")";}
function palette(p){
  var f=Math.min(p,0.9999)*6,i=Math.floor(f),t=f-i;
  t=t*t*(3-2*t);
  return KEYS[i].map(function(c,j){return mix(c,KEYS[i+1][j],t);});
}
function seed(n){var x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x);}

var PROPS=[
 {n:"tree",cp:0,dx:.30,sc:1.15,turn:.2},{n:"tower",cp:0,dx:.62,sc:1.5,turn:.5},
 {n:"tree",cp:0,dx:.86,sc:.9,turn:-.3},{n:"cap",cp:0,dx:-.34,sc:1.0,turn:.4,bob:1},
 {n:"laptop",cp:1,dx:.34,sc:1.7,turn:-.45},{n:"book",cp:1,dx:-.36,sc:1.5,turn:.5},
 {n:"orb",cp:1,dx:.66,sc:1.0,turn:1,bob:1,spin:1},
 {n:"shield",cp:2,dx:.36,sc:1.8,turn:0},{n:"tower",cp:2,dx:-.42,sc:1.6,turn:.8},
 {n:"orbPurple",cp:2,dx:.68,sc:.9,turn:1,bob:1,spin:1},
 {n:"pillar",cp:3,dx:-.40,sc:1.5,turn:.3},{n:"tower",cp:3,dx:.58,sc:1.9,turn:.15},
 {n:"shield",cp:3,dx:.30,sc:1.15,turn:.6,bob:1},
 {n:"book",cp:4,dx:.34,sc:1.9,turn:-.4},{n:"cap",cp:4,dx:-.34,sc:1.3,turn:.7,bob:1},
 {n:"tree",cp:4,dx:.66,sc:1.1,turn:.1},
 {n:"orbGold",cp:5,dx:.36,sc:1.5,turn:1,bob:1,spin:1},{n:"pillar",cp:5,dx:-.38,sc:1.4,turn:-.3},
 {n:"tree",cp:6,dx:-.36,sc:1.25,turn:.4},{n:"tree",cp:6,dx:.62,sc:1.0,turn:-.2},
 {n:"orb",cp:6,dx:.34,sc:1.1,turn:1,bob:1,spin:1}
];

function skyline(baseY,height,color,offset,seedBase,winAlpha){
  ctx.fillStyle=color;
  var bw=Math.max(46,W/16),start=-((offset%bw)+bw)%bw-bw;
  for(var x=start,i=Math.floor(offset/bw)-1;x<W+bw;x+=bw,i++){
    var h=height*(0.45+seed(i+seedBase)*0.75),w=bw*(0.72+seed(i*3+seedBase)*0.24);
    ctx.fillRect(x,baseY-h,w,h);
    if(seed(i*7+seedBase)>0.6)ctx.fillRect(x+w*0.3,baseY-h-10,w*0.36,10);
    if(winAlpha>0.02){
      ctx.fillStyle="rgba(255,205,110,"+winAlpha+")";
      for(var wy=baseY-h+12;wy<baseY-14;wy+=17)
        for(var wx=x+7;wx<x+w-8;wx+=13)
          if(seed(wx*1.7+wy+seedBase)>0.55)ctx.fillRect(wx,wy,5,7);
      ctx.fillStyle=color;
    }
  }
}
function hills(baseY,amp,color,offset){
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,baseY);
  for(var x=0;x<=W;x+=24){
    var y=baseY-amp*(0.5+0.5*Math.sin((x+offset)*0.006))+amp*0.3*Math.sin((x+offset)*0.017);
    ctx.lineTo(x,y);
  }
  ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
}

var target=0,prog=0,walkPhase=0,lastY=window.scrollY,time=0,running=true;
function readProgress(){
  var r=journey.getBoundingClientRect(),total=journey.offsetHeight-window.innerHeight;
  target=total>0?Math.min(1,Math.max(0,-r.top/total)):0;
  document.body.classList.toggle("story-on",r.bottom<window.innerHeight*0.55);
}
window.addEventListener("scroll",readProgress,{passive:true});

function draw(){
  if(!W)resize();
  ctx.setTransform(DPR,0,0,DPR,0,0);
  var p=prog,pal=palette(p),horizon=H*0.80,u=Math.max(2.5,Math.min(4.7,Math.min(W,H)/190));
  var g=ctx.createLinearGradient(0,0,0,horizon);
  g.addColorStop(0,pal[0]);g.addColorStop(1,pal[1]);
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  /* stars, strongest in defender night */
  var night=Math.max(0,1-Math.abs(p-2/6)*6);
  if(night>0.03){
    for(var i=0;i<130;i++){
      var sx=seed(i*3)*W,sy=seed(i*7)*horizon*0.75,tw=reduced?1:(0.6+0.4*Math.sin(time*2+i));
      ctx.fillStyle="rgba(255,248,234,"+(night*tw*0.9)+")";
      ctx.fillRect(sx,sy,2,2);
    }
  }
  /* sun arcs across the whole journey, moon crosses the night */
  var sunX=W*(0.20+p*0.70),sunY=horizon-Math.sin(Math.min(1,p*1.15)*Math.PI)*H*0.52-H*0.06;
  var sg=ctx.createRadialGradient(sunX,sunY,4,sunX,sunY,H*0.34);
  sg.addColorStop(0,"rgba(255,214,120,.95)");sg.addColorStop(0.18,"rgba(242,166,90,.55)");sg.addColorStop(1,"rgba(242,166,90,0)");
  ctx.fillStyle=sg;ctx.fillRect(0,0,W,horizon);
  ctx.fillStyle="#ffd678";ctx.beginPath();ctx.arc(sunX,sunY,Math.max(20,H*0.045),0,Math.PI*2);ctx.fill();
  if(night>0.03){
    var mx=W*0.78,my=H*0.16;
    ctx.fillStyle="rgba(246,236,215,"+night+")";
    ctx.beginPath();ctx.arc(mx,my,22,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=pal[0];ctx.beginPath();ctx.arc(mx+11,my-6,19,0,Math.PI*2);ctx.fill();
  }
  /* clouds drifting at their own speed */
  ctx.fillStyle="rgba(255,248,234,.26)";
  for(var c=0;c<7;c++){
    var cx=((seed(c*11)*1.4-p*0.55+c*0.23)%1.3)*W-W*0.15,cy=H*(0.08+seed(c*5)*0.2),cw=34+seed(c*3)*52;
    ctx.beginPath();ctx.ellipse(cx,cy,cw,cw*0.24,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(cx+cw*0.4,cy+8,cw*0.6,cw*0.18,0,0,Math.PI*2);ctx.fill();
  }
  /* parallax layers: far skyline, hills, near skyline */
  skyline(horizon,H*0.34,pal[2],p*W*1.6,100,0.25+night*0.6);
  hills(horizon+6,H*0.10,pal[2],p*W*2.6);
  skyline(horizon+10,H*0.22,pal[3],p*W*3.4,400,0.15+night*0.75);
  /* ground and the path he walks */
  ctx.fillStyle=pal[4];ctx.fillRect(0,horizon+8,W,H-horizon);
  ctx.fillStyle="rgba(246,236,215,.20)";
  ctx.beginPath();
  var pathShift=Math.sin(p*Math.PI*4)*W*0.05;
  ctx.moveTo(W*0.30+pathShift,H);ctx.lineTo(W*0.47,horizon+10);ctx.lineTo(W*0.56,horizon+10);ctx.lineTo(W*0.78+pathShift,H);
  ctx.closePath();ctx.fill();
  ctx.fillStyle="rgba(246,236,215,.35)";
  for(var s=0;s<9;s++){
    var t=((s/9+p*2.2)%1),sy2=horizon+14+t*t*(H-horizon-20),sw=4+t*46;
    ctx.fillRect(W*0.515+pathShift*t-sw/2,sy2,sw,2+t*4);
  }
  /* props enter and leave with their chapter, turning in 3D */
  var sorted=PROPS.slice().sort(function(a,b){return Math.abs(b.cp/6-p)-Math.abs(a.cp/6-p);});
  sorted.forEach(function(pr){
    var cp=pr.cp/6,dist=cp-p;
    if(Math.abs(dist)>0.175)return;
    var x=W*0.63+pr.dx*W*0.82+dist*W*2.7;
    if(x<-220||x>W+220)return;
    var bob=pr.bob&&!reduced?Math.sin(time*1.8+pr.cp*2)*10:0;
    var y=horizon+16-(pr.bob?H*0.16:0)+bob;
    var turn=pr.turn+(pr.spin?time*0.7+p*9:Math.sin(p*14+pr.cp)*0.35);
    drawStack(pr.n,x,y,u*pr.sc*0.78,turn,0.75);
  });
  /* shield rings pulse in defender chapter */
  if(night>0.05){
    for(var rI=0;rI<3;rI++){
      var rr=((time*0.25+rI/3)%1);
      ctx.strokeStyle="rgba(95,227,210,"+(night*(1-rr)*0.55)+")";
      ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(W*0.56+0.36*W,horizon-H*0.17,30+rr*130,(30+rr*130)*0.42,0,0,Math.PI*2);ctx.stroke();
    }
  }
  /* agent orbs orbit him in product city */
  var city=Math.max(0,1-Math.abs(p-0.5)*9);
  var heroX=W*(W<820?0.62:0.60)+Math.sin(p*Math.PI*6)*W*0.03;
  var heroY=horizon+26;
  if(city>0.05){
    ["orb","orbGold","orbPurple"].forEach(function(n,i){
      var a=(reduced?i*2.1:time*1.1)+i*2.09;
      var ox=heroX+Math.cos(a)*Math.min(190,W*0.24),oy=heroY-H*0.30+Math.sin(a)*44;
      drawStack(n,ox,oy,u*0.85,a,0.75);
    });
  }
  /* particle trail at his feet */
  if(!reduced){
    for(var q=0;q<26;q++){
      var life=(time*0.7+seed(q*13))%1;
      ctx.fillStyle="rgba(255,214,120,"+(0.5*(1-life))+")";
      ctx.beginPath();
      ctx.arc(heroX-20-life*90+Math.sin(q*7+time*3)*8,heroY-4-life*36,2.4*(1-life)+0.6,0,Math.PI*2);
      ctx.fill();
    }
  }
  /* the traveller: walk frames, squash and stretch, turning with the road */
  var frame=Math.floor(walkPhase)%4;
  var bobY=reduced?0:Math.abs(Math.sin(walkPhase*Math.PI/2))*-7;
  var squash=0.75+(reduced?0:Math.sin(walkPhase*Math.PI)*0.05);
  drawStack("hero"+frame,heroX,heroY+bobY,u*1.42,Math.sin(p*Math.PI*5)*0.55+0.25,squash);
  /* foreground grass blades rushing past, fastest layer */
  ctx.strokeStyle="rgba(16,24,42,.5)";ctx.lineWidth=3;
  for(var b=0;b<40;b++){
    var bx=((seed(b*17)*1.2-p*3.2)%1.2)*W-W*0.1,bh=16+seed(b*3)*30;
    ctx.beginPath();ctx.moveTo(bx,H);ctx.quadraticCurveTo(bx+6,H-bh*0.6,bx+13,H-bh);ctx.stroke();
  }
  /* vignette */
  var vg=ctx.createRadialGradient(W/2,H/2,H*0.42,W/2,H/2,H*0.95);
  vg.addColorStop(0,"rgba(10,14,26,0)");vg.addColorStop(1,"rgba(10,14,26,.38)");
  ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
}

function frame(now){
  time=now/1000;
  var prev=prog;
  prog+=(target-prog)*(reduced?1:0.075);
  if(Math.abs(target-prog)<0.0004)prog=target;
  walkPhase+=Math.abs(prog-prev)*160+(reduced?0:0.012);
  draw();
  chapters.forEach(function(el,i){
    var d=Math.abs(prog-i/6)*6;
    var o=Math.max(0,1-Math.max(0,d-0.16)/0.30);
    el.style.opacity=o.toFixed(3);
    el.style.transform="translateY("+((prog-i/6)*260)+"px)";
    el.classList.toggle("live",o>0.55);
  });
  railFill.style.width=(prog*100)+"%";
  cue.style.opacity=prog>0.02?"0":"1";
  if(running)requestAnimationFrame(frame);
}
resize();readProgress();prog=target;
requestAnimationFrame(frame);
document.addEventListener("visibilitychange",function(){
  running=!document.hidden;
  if(running)requestAnimationFrame(frame);
});
})();
