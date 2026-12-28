/* Hand-drawn canvases: what the wearer sees at near, intermediate and far, plus the smart-lens circuit. */
function rng(seed){let s=seed;return()=>{s=(s*16807)%2147483647;return s/2147483647;};}
function cnv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
function rr(g,x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r);}
function room(g,w,h,seed){
  let b=g.createLinearGradient(0,0,0,h);b.addColorStop(0,'#081022');b.addColorStop(.6,'#0d1a35');b.addColorStop(1,'#050a16');g.fillStyle=b;g.fillRect(0,0,w,h);
  const R=rng(seed);for(let i=0;i<16;i++){const x=R()*w,y=R()*h*.75,r=26+R()*70,gold=R()>.55;g.globalAlpha=.10+.22*R();
    const q=g.createRadialGradient(x,y,0,x,y,r);const c=gold?'214,174,112':'120,165,225';q.addColorStop(0,`rgba(${c},.75)`);q.addColorStop(.88,`rgba(${c},.6)`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);}g.globalAlpha=1;}
function drawPhone(g,w,h){
  room(g,w,h,11);
  const x=262,y=196,W=556,H=1150;
  g.save();g.shadowColor='rgba(80,140,230,.55)';g.shadowBlur=110;rr(g,x,y,W,H,84);g.fillStyle='#0a0f1a';g.fill();g.restore();
  let m=g.createLinearGradient(x,0,x+W,0);m.addColorStop(0,'#e9d3a6');m.addColorStop(.08,'#7e6a45');m.addColorStop(.5,'#cdb482');m.addColorStop(.93,'#6d5a38');m.addColorStop(1,'#f3e3c0');
  rr(g,x,y,W,H,84);g.fillStyle=m;g.fill();rr(g,x+7,y+7,W-14,H-14,78);g.fillStyle='#02040a';g.fill();
  const sx=x+20,sy=y+20,sw=W-40,sh=H-40;rr(g,sx,sy,sw,sh,66);g.save();g.clip();
  let s=g.createLinearGradient(0,sy,0,sy+sh);s.addColorStop(0,'#f6f8fc');s.addColorStop(1,'#dfe7f3');g.fillStyle=s;g.fillRect(sx,sy,sw,sh);
  // hero photograph: a coastline at golden hour
  let ph=g.createLinearGradient(0,sy,0,sy+400);ph.addColorStop(0,'#18315f');ph.addColorStop(.5,'#7d86a8');ph.addColorStop(.72,'#e7bd84');ph.addColorStop(.73,'#2a4a78');ph.addColorStop(1,'#0f2446');
  g.fillStyle=ph;g.fillRect(sx,sy,sw,400);g.fillStyle='#fff0cf';g.beginPath();g.arc(sx+sw*.66,sy+262,30,0,7);g.fill();
  g.fillStyle='rgba(255,226,170,.55)';for(let i=0;i<15;i++)g.fillRect(sx+sw*.66-46+Math.sin(i*2.1)*14+i*1.2,sy+300+i*6.4,92-i*4,2);
  g.fillStyle='#0c1b36';g.beginPath();g.moveTo(sx,sy+292);for(let i=0;i<=40;i++)g.lineTo(sx+i*7.4,sy+292-30*Math.sin(i*.09)-9*Math.sin(i*.6)*(i<34));g.lineTo(sx,sy+296);g.fill();
  // article, greeked
  const R=rng(5);g.fillStyle='#101c33';rr(g,sx+34,sy+438,390,24,4);g.fill();rr(g,sx+34,sy+476,300,24,4);g.fill();
  g.fillStyle='#b08d4e';g.fillRect(sx+34,sy+524,64,4);
  g.fillStyle='#5d6b85';let yy=sy+556;for(let p=0;p<3;p++){const n=5-p;for(let i=0;i<n;i++){let xx=sx+34;const end=sx+sw-34-(i==n-1?150+R()*90:R()*26);while(xx<end){const ww=Math.min(16+R()*52,end-xx);rr(g,xx,yy,ww,8.5,3);g.fill();xx+=ww+8;}yy+=24;}yy+=20;}
  // small line chart card
  const cy=yy+6;rr(g,sx+30,cy,sw-60,190,22);g.fillStyle='#fff';g.fill();g.strokeStyle='#cfd8e8';g.lineWidth=1.5;for(let i=1;i<5;i++){g.beginPath();g.moveTo(sx+50,cy+i*36);g.lineTo(sx+sw-50,cy+i*36);g.stroke();}
  g.strokeStyle='#2b63b8';g.lineWidth=4;g.beginPath();for(let i=0;i<=60;i++){const X=sx+50+i*(sw-100)/60,Y=cy+120-i*1.0-22*Math.sin(i*.21)-7*Math.sin(i*.8);i?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();
  g.restore();
  g.fillStyle='#02040a';rr(g,x+W/2-76,y+38,152,40,20);g.fill();
  const gl=g.createLinearGradient(x,y,x+W,y+H);gl.addColorStop(0,'rgba(255,255,255,.20)');gl.addColorStop(.3,'rgba(255,255,255,0)');g.fillStyle=gl;rr(g,x+7,y+7,W-14,H-14,78);g.fill();
}
function drawMonitor(g,w,h){
  room(g,w,h,29);
  let d=g.createLinearGradient(0,1190,0,1500);d.addColorStop(0,'#1c2740');d.addColorStop(1,'#060a14');g.fillStyle=d;g.fillRect(0,1190,w,h-1190);g.fillStyle='rgba(220,190,135,.55)';g.fillRect(0,1189,w,2);
  g.fillStyle='#8f97a6';g.fillRect(492,1040,96,152);const st=g.createLinearGradient(330,0,750,0);st.addColorStop(0,'#59606e');st.addColorStop(.5,'#c9ced8');st.addColorStop(1,'#59606e');g.fillStyle=st;rr(g,350,1184,380,14,7);g.fill();
  const x=52,y=432,W=976,H=616;g.save();g.shadowColor='rgba(70,130,225,.6)';g.shadowBlur=130;g.fillStyle='#0a0f1a';rr(g,x,y,W,H,20);g.fill();g.restore();
  g.strokeStyle='#aab2c0';g.lineWidth=2.5;rr(g,x,y,W,H,20);g.stroke();rr(g,x+12,y+12,W-24,H-24,10);g.save();g.clip();
  g.fillStyle='#0a1530';g.fillRect(x,y,W,H);g.fillStyle='#0f1f43';g.fillRect(x,y,190,H);g.fillRect(x,y,W,54);
  const R=rng(77);g.fillStyle='#41598a';for(let i=0;i<13;i++){rr(g,x+58,y+88+i*37,60+R()*56,9,4);g.fill();g.beginPath();g.arc(x+38,y+92+i*37,7,0,7);g.fill();}
  // lens drawing: optic zones in plan, with section and dimension lines
  g.strokeStyle='rgba(120,165,230,.16)';g.lineWidth=1;for(let i=0;i<26;i++){g.beginPath();g.moveTo(x+214+i*30,y+76);g.lineTo(x+214+i*30,y+420);g.stroke();}for(let i=0;i<12;i++){g.beginPath();g.moveTo(x+206,y+76+i*30);g.lineTo(x+W-22,y+76+i*30);g.stroke();}
  {const cx=x+520,cy=y+240;for(let i=0;i<7;i++){g.strokeStyle=i%2?'#7fb0ee':'#e9f1ff';g.lineWidth=i?2:3.4;g.beginPath();g.arc(cx,cy,132-i*18,0,7);g.stroke();}
   g.strokeStyle='#8fb6ea';g.lineWidth=1.4;for(let i=0;i<36;i++){const a=i/36*6.2832;g.beginPath();g.moveTo(cx+138*Math.cos(a),cy+138*Math.sin(a));g.lineTo(cx+(i%3?144:152)*Math.cos(a),cy+(i%3?144:152)*Math.sin(a));g.stroke();}
   g.strokeStyle='#dcb978';g.lineWidth=2;g.beginPath();g.moveTo(cx-140,cy+170);g.lineTo(cx+140,cy+170);for(let i=0;i<=10;i++){g.moveTo(cx-140+i*28,cy+(i%5?164:158));g.lineTo(cx-140+i*28,cy+176);}g.moveTo(cx-150,cy);g.lineTo(cx+150,cy);g.moveTo(cx,cy-150);g.lineTo(cx,cy+150);g.stroke();}
  g.beginPath();for(let i=0;i<=80;i++){const X=x+214+i*9.2,Y=y+520-34*Math.sin(i*.12)-14*Math.sin(i*.41)-i*.35;i?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();
  g.fillStyle='#4f7fcb';for(let i=0;i<48;i++){const H2=16+R()*70;g.fillRect(x+214+i*15.4,y+592-H2,8,H2);}
  g.restore();
  // keyboard edge and a glass
  g.fillStyle='#222e49';rr(g,250,1262,580,34,10);g.fill();g.fillStyle='#4b5b7e';for(let i=0;i<22;i++){rr(g,262+i*25.6,1268,20,9,3);g.fill();}
}
function drawMiami(g,w,h){
  const hz=930;let s=g.createLinearGradient(0,0,0,hz);s.addColorStop(0,'#040a1c');s.addColorStop(.42,'#12244c');s.addColorStop(.70,'#3c456e');s.addColorStop(.87,'#a37a68');s.addColorStop(1,'#ecb777');g.fillStyle=s;g.fillRect(0,0,w,hz+2);
  const R=rng(2027);
  for(let i=0;i<34;i++){const y=430+R()*430,x=R()*w,L=120+R()*330;const q=g.createRadialGradient(0,0,0,0,0,1);const c=y>690?'255,196,140':'120,140,190';q.addColorStop(0,`rgba(${c},.20)`);q.addColorStop(1,`rgba(${c},0)`);g.save();g.translate(x,y);g.scale(L,9+R()*13);g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore();}
  g.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<70;i++){g.globalAlpha=R()*.6;g.fillRect(R()*w,R()*420,1.6,1.6);}g.globalAlpha=1;
  const tower=(x,W,H,tone,o={})=>{const y=hz-H;const b=g.createLinearGradient(x,0,x+W,0);const T=tone;
    b.addColorStop(0,`rgb(${20*T|0},${32*T|0},${62*T|0})`);b.addColorStop(.62,`rgb(${34*T|0},${50*T|0},${88*T|0})`);b.addColorStop(1,`rgb(${120*T|0},${92*T|0},${84*T|0})`);
    g.save();g.beginPath();
    if(o.top==='slant'){g.moveTo(x,hz);g.lineTo(x,y+o.k);g.lineTo(x+W,y);g.lineTo(x+W,hz);}
    else if(o.top==='curve'){g.moveTo(x,hz);g.lineTo(x,y+W*.5);g.quadraticCurveTo(x+W*.1,y,x+W,y);g.lineTo(x+W,hz);}
    else if(o.top==='step'){g.moveTo(x,hz);g.lineTo(x,y+46);g.lineTo(x+W*.2,y+46);g.lineTo(x+W*.2,y+20);g.lineTo(x+W*.36,y+20);g.lineTo(x+W*.36,y);g.lineTo(x+W*.64,y);g.lineTo(x+W*.64,y+20);g.lineTo(x+W*.8,y+20);g.lineTo(x+W*.8,y+46);g.lineTo(x+W,y+46);g.lineTo(x+W,hz);}
    else g.rect(x,y,W,H);
    g.fillStyle=b;g.fill();g.clip();
    const cw=o.cw||6.5,ch=o.ch||9;for(let yy=y+10;yy<hz-6;yy+=ch){for(let xx=x+4;xx<x+W-4;xx+=cw){const q=R();if(q<(o.d||.34)){g.fillStyle=q<.045?'#fff3d6':q<.22?`rgba(255,${196+R()*36|0},${124+R()*50|0},${.45+R()*.5})`:'rgba(150,190,245,.42)';g.fillRect(xx,yy,cw*.55,ch*.46);}}
      if(o.band&&R()<.9){g.fillStyle='rgba(200,215,245,.13)';g.fillRect(x,yy+ch*.6,W,1.4);}}
    g.fillStyle='rgba(255,206,150,.40)';g.fillRect(x+W-2.4,y,2.4,H);g.restore();
    if(o.crown){g.save();g.shadowColor=o.crown;g.shadowBlur=22;g.fillStyle=o.crown;g.fillRect(x+W*.36,y-1,W*.28,3);g.restore();}
    if(o.mast){g.strokeStyle='#8a90a8';g.lineWidth=2;g.beginPath();g.moveTo(x+W/2,y);g.lineTo(x+W/2,y-o.mast);g.stroke();g.fillStyle='#ff7a5c';g.beginPath();g.arc(x+W/2,y-o.mast,2.6,0,7);g.fill();}};
  // distant haze layer, then downtown and Brickell
  g.globalAlpha=.55;for(let i=0;i<34;i++)tower(i*33-10,24+R()*20,70+R()*150,1.25,{d:.18});g.globalAlpha=1;
  [[-14,62,170],[52,54,262,'step'],[112,70,215],[176,48,330,'slant'],[232,74,286],[300,60,392,'curve'],[366,56,318],[416,78,474,'step'],[500,58,368],[552,66,540,'slant'],[624,54,420],[672,80,498],[758,60,356,'curve'],[812,72,430,'step'],[886,56,300],[938,66,244],[1002,90,196]].forEach((b,i)=>
    tower(b[0],b[1],b[2],.72+.38*R(),{top:b[3],k:30,band:i%3===0,cw:5.5+R()*3,ch:8+R()*3,crown:i%4===3?'#ffe2ae':0,mast:b[3]==='step'?46:0,d:.26+R()*.2}));
  for(let i=0;i<22;i++)tower(i*52-20+R()*16,34+R()*30,46+R()*78,.62,{d:.46});
  g.fillStyle='#0a1328';g.fillRect(0,hz-9,w,12);g.save();g.shadowBlur=12;for(let i=0;i<64;i++){g.fillStyle=g.shadowColor=R()>.25?'#ffd79a':'#cfe2ff';g.beginPath();g.arc(i*17+R()*8,hz-8-R()*5,1.9,0,7);g.fill();}g.restore();
  // bay: mirror image, darkened with depth
  g.save();g.translate(0,hz*2);g.scale(1,-1);g.globalAlpha=1;g.drawImage(g.canvas,0,0,w,hz,0,0,w,hz);g.restore();
  let wt=g.createLinearGradient(0,hz,0,h);wt.addColorStop(0,'rgba(8,16,38,.30)');wt.addColorStop(.35,'rgba(6,13,32,.66)');wt.addColorStop(1,'rgba(3,7,18,.96)');g.fillStyle=wt;g.fillRect(0,hz,w,h-hz);
  // royal palms on the near shore
  const palm=(x,y,H,lean,sc)=>{g.strokeStyle='#040914';g.lineCap='round';const tx=x+lean,ty=y-H;for(let i=0;i<24;i++){const t=i/24,u=(i+1)/24;g.lineWidth=(13-8*t)*sc;g.beginPath();g.moveTo(x+lean*t*t,y-H*t);g.lineTo(x+lean*u*u,y-H*u);g.stroke();}
    for(let f=0;f<15;f++){const a=-Math.PI/2+(f-7)*.36,L=(150+R()*46)*sc;let px=tx,py=ty;const n=26;for(let i=1;i<=n;i++){const t=i/n;const X=tx+Math.cos(a)*L*t,Y=ty+Math.sin(a)*L*t*.72+L*.72*t*t;g.lineWidth=3*sc*(1-t)+1;g.beginPath();g.moveTo(px,py);g.lineTo(X,Y);g.stroke();
      const l=34*sc*Math.sin(Math.PI*Math.min(t*1.02+.06,1));const d=Math.atan2(Y-py,X-px);g.lineWidth=1.7*sc;for(const k of[-1,1]){g.beginPath();g.moveTo(X,Y);g.lineTo(X+Math.cos(d+k*1.05)*l,Y+Math.sin(d+k*1.05)*l+l*.25);g.stroke();}px=X;py=Y;}}};
  palm(120,1420,760,-46,1.15);palm(18,1420,560,30,.9);palm(1000,1420,640,52,1.0);
  g.fillStyle='#030713';g.beginPath();g.moveTo(0,1392);g.quadraticCurveTo(280,1360,540,1412);g.quadraticCurveTo(820,1452,1080,1386);g.lineTo(1080,1920);g.lineTo(0,1920);g.fill();
}
/* R = metal trace, G = sensor glow */
function drawCircuit(g,w){
  g.fillStyle='#000';g.fillRect(0,0,w,w);const c=w/2;g.strokeStyle='#f00';g.fillStyle='#f00';g.lineCap='butt';
  const arc=(r,a,b,l)=>{g.lineWidth=l;g.beginPath();g.arc(c,c,r*c,a,b);g.stroke();};
  // loop antenna: fine concentric turns with a feed gap
  for(let i=0;i<7;i++)arc(.905-i*.0135,-1.32,4.46,2.6);
  for(const a of[-1.32,4.46]){g.lineWidth=3;g.beginPath();g.moveTo(c+Math.cos(a)*c*.905,c+Math.sin(a)*c*.905);g.lineTo(c+Math.cos(a)*c*.76,c+Math.sin(a)*c*.76);g.stroke();}
  // chip at the bottom
  const at=(a,r,f)=>{g.save();g.translate(c+Math.cos(a)*r*c,c+Math.sin(a)*r*c);g.rotate(a+Math.PI/2);f();g.restore();};
  at(Math.PI/2,.70,()=>{g.fillRect(-74,-40,148,80);g.fillStyle='#000';g.fillRect(-68,-34,136,68);g.fillStyle='#700';g.fillRect(-60,-27,120,54);g.fillStyle='#f00';for(let i=0;i<9;i++){g.fillRect(-60+i*14,-54,6,14);g.fillRect(-60+i*14,40,6,14);}
    g.strokeStyle='#f00';g.lineWidth=2;for(let i=0;i<5;i++)g.strokeRect(-50+i*21,-16,14,32);});
  // interdigitated electrochemical sensors, strain gauges and routed traces
  const S=[.15,.62,2.52,3.0,3.72,5.62];S.forEach((a,i)=>{at(a,.73,()=>{if(i%2){for(let k=0;k<9;k++){g.fillRect(-40+k*9.5,-24+(k%2)*8,4,40);}g.fillRect(-42,-28,86,4);g.fillRect(-42,24,86,4);}
      else{g.lineWidth=3;g.strokeStyle='#f00';for(let k=1;k<5;k++){g.beginPath();g.arc(0,0,k*8,.4,6);g.stroke();}}
      g.fillStyle='#0f0';g.beginPath();g.arc(0,0,i%2?4:7,0,7);g.fill();g.fillStyle='#f00';});
    const r=.625-.013*i;let e=a>Math.PI?a:a;const tgt=Math.PI/2+(a<Math.PI/2||a>4.71?-.10-.02*i:.10+.02*i);g.strokeStyle='#f00';let A=a,B=tgt;if(a>4.71)A=a-2*Math.PI;g.lineWidth=2.2;g.beginPath();g.moveTo(c+Math.cos(a)*c*.69,c+Math.sin(a)*c*.69);g.lineTo(c+Math.cos(a)*c*r,c+Math.sin(a)*c*r);g.stroke();arc(r,Math.min(A,B),Math.max(A,B),2.2);
    g.beginPath();g.moveTo(c+Math.cos(B)*c*r,c+Math.sin(B)*c*r);g.lineTo(c+Math.cos(B)*c*.66,c+Math.sin(B)*c*.66);g.stroke();});
  for(let i=0;i<40;i++){const a=-1.2+i*.142;if(Math.abs(a-Math.PI/2)<.2)continue;g.beginPath();g.arc(c+Math.cos(a)*c*.795,c+Math.sin(a)*c*.795,2.6,0,7);g.fill();}
}
