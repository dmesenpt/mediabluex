/* The Future of Contact Lenses — 45 s film. Every frame is a pure function of time: seek(t). */
const W=1080,H=1920,DUR=45;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k;
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
const eio=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;},eo=x=>1-Math.pow(1-clamp(x),4),eio2=(a,b,x)=>eio((x-a)/(b-a));
const params=new URLSearchParams(location.search),flag=k=>params.has(k)||location.hash==='#'+k;
const OFFLINE=params.has('offline');

const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.autoClear=false;renderer.setPixelRatio(1);
const HF=THREE.HalfFloatType,LIN=THREE.LinearFilter;
let Q=1,rw=W,rh=H;
const RT=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:HF,minFilter:LIN,magFilter:LIN,depthBuffer:false,...o});
const rtBg=RT(W,H,{depthBuffer:true,samples:4,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
const rtS=[0,1].map(()=>RT(W,H,{depthBuffer:true,samples:4})),rtC=RT(W,H);
const rtB=[2,4,8,16,32,64].map(k=>RT(W/k|0,H/k|0)),rtU=rtB.slice(0,-1).map((r,i)=>RT(r.width,r.height));
const uRes={value:new THREE.Vector2(W,H)},uTime={value:0},uEnvRot={value:0},uBg={value:rtBg.texture};
function setQuality(q){Q=q;rw=Math.round(W*q/2)*2;rh=Math.round(H*q/2)*2;renderer.setSize(rw,rh,false);uRes.value.set(rw,rh);
  rtBg.setSize(rw,rh);rtS.forEach(r=>r.setSize(rw,rh));rtC.setSize(rw,rh);[2,4,8,16,32,64].forEach((k,i)=>{rtB[i].setSize(rw/k|0,rh/k|0);rtU[i]&&rtU[i].setSize(rw/k|0,rh/k|0);});}

const mat=(vs,fs,u={},o={})=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:COMMON+fs,uniforms:{uRes,uTime,uEnvRot,uBg,...u},...o});
const FQ=new THREE.PlaneGeometry(2,2);
const quad=(fs,u={},o={})=>{const m=new THREE.Mesh(FQ,mat(FSQ_VERT,fs,u,{depthTest:false,depthWrite:false,...o}));m.frustumCulled=false;m.renderOrder=-10;return m;};
const passCam=new THREE.Camera();
function pass(q,rt){const s=q.userData.s||(q.userData.s=new THREE.Scene().add(q));renderer.setRenderTarget(rt);renderer.render(s,passCam);}
const ADD={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,transparent:true,depthWrite:false};

/* --- bake the iris --- */
const rtIris=RT(4096,1024);rtIris.texture.wrapS=THREE.RepeatWrapping;
{const q=quad(IRIS_BAKE);pass(q,rtIris);}
const uIris={value:rtIris.texture};
const uCircuit={value:cnv(2048,2048,drawCircuit)};
const tex3=[cnv(W,H,drawPhone),cnv(W,H,drawMonitor),cnv(W,H,drawMiami)].map(t=>{t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return{value:t};});

/* --- lens geometry: a true shell with base curve, thickness profile and a rounded edge. Radius 1 = 7.1 mm --- */
function lensGeo(kind='soft'){
  const back=kind==='soft'?r=>-(1.2-Math.sqrt(1.44-r*r))
    :r=>{const v=-(1.02-Math.sqrt(1.0404-Math.min(r,.74)**2));return r<.74?v:v-(r-.74)*(1.06+.25*(r-.74));};     // scleral: vault, then a landing zone
  const thick=kind==='soft'?r=>.016+.040*Math.exp(-(((r-.74)/.16)**2))-.012*ss(.85,1,r):r=>.045-.022*ss(.8,1,r);
  const p=[],n=110;for(let i=0;i<=n;i++){const r=i/n*.992;p.push(new THREE.Vector2(Math.max(r,1e-4),back(r)+thick(r)));}
  const tE=thick(.992);for(let i=1;i<7;i++){const a=Math.PI/2-i*Math.PI/7;p.push(new THREE.Vector2(.992+.008*Math.cos(a),back(.992)+tE/2+tE/2*Math.sin(a)));}
  for(let i=n;i>=0;i--){const r=i/n*.992;p.push(new THREE.Vector2(Math.max(r,1e-4),back(r)));}
  const g=new THREE.LatheGeometry(p.reverse(),200);g.rotateX(Math.PI/2);g.translate(0,0,.27);return g;}
const GEO_SOFT=lensGeo(),GEO_SCL=lensGeo('scl');
function makeLens(geo=GEO_SOFT){
  const u={uRefr:{value:1},uDisp:{value:.07},uAlpha:{value:1},uLod:{value:0},uBuild:{value:2},uMag:{value:0},uCtr:{value:new THREE.Vector2(.5,.5)},uFilm:{value:0},uGloss:{value:1},uRings:{value:0},uWire:{value:0},uCirc:{value:0},uGoldRim:{value:0},uSweep:{value:-1},uDist:{value:0},uCircuit};
  const g=new THREE.Group(),a=new THREE.Mesh(geo,mat(LENS_VERT,LENS_REFR,u,{side:THREE.DoubleSide})),b=new THREE.Mesh(geo,mat(LENS_VERT,LENS_HI,u,{side:THREE.DoubleSide,depthTest:false,...ADD}));
  a.renderOrder=1;b.renderOrder=2;g.add(a,b);g.u=u;return g;}

/* --- water --- */
function dropGeo(molecule){
  const parts=molecule?[[0,0,0,1,[1,.84,.56]],[.86,.62,0,.60,[1,1,1]],[-.86,.62,0,.60,[1,1,1]]]:[[0,0,0,1,[1,.93,.80]]];
  const pos=[],nor=[],tint=[];for(const[x,y,z,r,c]of parts){const g=new THREE.IcosahedronGeometry(r,molecule?5:8),P=g.attributes.position;for(let i=0;i<P.count;i++){const v=new THREE.Vector3().fromBufferAttribute(P,i),n=v.clone().normalize();pos.push(v.x+x,v.y+y,v.z+z);nor.push(n.x,n.y,n.z);tint.push(...c);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('tint',new THREE.Float32BufferAttribute(tint,3));return g;}
function drops(n,molecule){const u={uAlpha:{value:1},uGain:{value:1}};const m=new THREE.InstancedMesh(dropGeo(molecule),mat(DROP_VERT,DROP_FRAG,u,{transparent:true}),n);m.frustumCulled=false;m.renderOrder=4;m.u=u;return m;}
const M4=new THREE.Matrix4(),QT=new THREE.Quaternion(),V3=new THREE.Vector3(),S3=new THREE.Vector3(),E3=new THREE.Euler(),Z=new THREE.Vector3(0,0,1);

function points(n,fn,soft=1,size=1){const p=new Float32Array(n*3),d=new Float32Array(n*4),c=new Float32Array(n*3);for(let i=0;i<n;i++)fn(i,(x,y,z)=>p.set([x,y,z],i*3),(s,a=1)=>d.set([s,a,0,0],i*4),(r,g,b)=>c.set([r,g,b],i*3));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aData',new THREE.BufferAttribute(d,4));g.setAttribute('aCol',new THREE.BufferAttribute(c,3));
  const u={uSize:{value:size},uPix:{value:1},uAlpha:{value:1},uSoft:{value:soft}};const m=new THREE.Points(g,mat(PT_VERT,PT_FRAG,u,{depthTest:false,...ADD}));m.frustumCulled=false;m.renderOrder=6;m.u=u;return m;}
const ICEc=[1,.83,.57],GOLDc=[1,.56,.15],WHT=[1,.97,.90];

/* --- eye plate with lashes --- */
function makeEye(scene){
  const u={uIris,uInvVP:{value:new THREE.Matrix4()},uCam:{value:new THREE.Vector3()},uEyePos:{value:new THREE.Vector3()},uEyeRot:{value:new THREE.Matrix3()},uPupil:{value:.32},uLight:{value:1},uOpen:{value:1},uPlacido:{value:0},uScan:{value:0},uScanY:{value:0}};
  const q=quad(EYE,u);scene.add(q);
  const R=rng(99),pos=[],nor=[],idx=[];
  const upL=x=>.475*(1-Math.pow(Math.abs(x-.05)/1.22,2.3)),loL=x=>-.5*(1-Math.pow(Math.abs(x+.03)/1.24,2.6));
  const surf=(x,y)=>1.10*Math.sqrt(Math.max(1-(x/2.1)**2-(y/1.9)**2,0));
  // lashes grow in loose clumps whose tips lean together
  const lash=(up,x)=>{const y0=(up?upL(x)+.010:loL(x)-.014)+(R()-.5)*.014,z0=surf(x,y0),cl=up?.105:.15,c0=(Math.floor(x/cl)+.5)*cl,fan=x*.62+(c0-x)*(up?1.45:1.7)+(R()-.5)*.26,L=(up?.30+.13*R()+.05*x:.105+.075*R())*(1-.35*Math.pow(Math.abs(x)/1.1,2)),wd=(up?.0040:.0023)*(.75+.5*R());
    const k=up?1:-1,P=[];for(let i=0;i<=10;i++){const t=i/10;P.push(new THREE.Vector3(x+fan*L*t,y0+k*L*(up?(-.10*t+1.02*t*t):(.10*t+.62*t*t)),z0+L*(up?1.05*t-.35*t*t:.75*t-.2*t*t)));}
    const b=pos.length/3;for(let i=0;i<=10;i++){const T=P[Math.min(i+1,10)].clone().sub(P[Math.max(i-1,0)]).normalize(),A=new THREE.Vector3(1,0,0).addScaledVector(T,-T.x).normalize(),B=T.clone().cross(A),w=wd*(1-Math.pow(i/10,1.7))+.0004;
      for(let j=0;j<4;j++){const a=j*Math.PI/2,n=A.clone().multiplyScalar(Math.cos(a)).addScaledVector(B,Math.sin(a));pos.push(P[i].x+n.x*w,P[i].y+n.y*w,P[i].z+n.z*w);nor.push(n.x,n.y,n.z);}
      if(i<10)for(let j=0;j<4;j++){const p=b+i*4+j,q=b+i*4+(j+1)%4;idx.push(p,q,p+4,q,q+4,p+4);}}};
  for(let i=0;i<190;i++)lash(true,-1.08+2.2*(i+R()*1.6)/190);for(let i=0;i<74;i++)lash(false,-.98+2.0*(i+R()*1.8)/74);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
  const m=new THREE.Mesh(g,mat(LENS_VERT,`uniform float uLight;varying vec3 vO,vW,vN;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float s=pow(max(dot(N,normalize(normalize(vec3(-.5,.62,.6))+V)),0.),24.);gl_FragColor=vec4((vec3(.0035,.003,.004)+CRYSTAL*s*.07+ICE*pow(1.-max(dot(N,V),0.),3.)*.006)*uLight,1.);}`,{uLight:u.uLight},{side:THREE.DoubleSide}));
  scene.add(m);
  return{u,at(p){u.uEyePos.value.copy(p);m.position.copy(p);},look(yaw,pitch){const r=new THREE.Matrix4().makeRotationFromEuler(E3.set(pitch,yaw,0));u.uEyeRot.value.setFromMatrix4(r);},
    cam(c){c.updateMatrixWorld();u.uCam.value.copy(c.position);u.uInvVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).invert();}};}

const newCam=(fov=30)=>{const c=new THREE.PerspectiveCamera(fov,W/H,.02,80);return c;};
const scene=()=>({bg:new THREE.Scene(),fg:new THREE.Scene(),cam:newCam(),blur:0,env:0,scrimLo:0,scrimHi:0});
const voidQ=(s,o={})=>{const u={uGlow:{value:o.g??1},uDust:{value:o.d??1},uGlowPos:{value:new THREE.Vector2(...(o.p||[0,.1]))},uGlowCol:{value:new THREE.Vector3(...(o.c||[.120,.064,.022]))}};const q=quad(VOID,u);s.add(q);return u;};

/* ================= SCENES ================= t is local time in seconds, may run past both ends during transitions */
const S=[];

/* 01 — through the lens, into the iris */
{const s=scene(),v=voidQ(s.bg,{g:1.15,p:[.03,.09]});const eye=makeEye(s.bg);eye.at(new THREE.Vector3(0,0,-7));
 const lens=makeLens();s.fg.add(lens);const R=rng(3),N=90,D=drops(N),P=[...Array(N)].map(()=>{const a=R()*6.28,r=.75+R()*2.1;return[Math.cos(a)*r,Math.sin(a)*r*1.5,-3+R()*10,.012+Math.pow(R(),3)*.075,R()*6.28,R()];});s.fg.add(D);
 const dust=points(420,(i,p,d,c)=>{p((R()-.5)*7,(R()-.5)*11,-4+R()*13);d(.4+R()*1.1,.15+.5*R());c(...(R()>.8?GOLDc:ICEc));},1,.030);s.fg.add(dust);
 s.update=t=>{const k=eio2(.75,3.35,t),push=ss(2.6,5.4,t);
  s.cam.position.set(mix(.0,.0,k),mix(-1.15,-.42,k)*(1-.0*push),mix(10.6,-1.75,k)-push*.45);
  // aim: hold the lens in the upper third, then centre the iris above the title
  const ty=mix(-1.15,-.42,k);s.cam.lookAt(0,ty+.0,s.cam.position.z-10);
  const arrive=ss(1.55,2.9,t);
  eye.look(.14*Math.sin(t*.5)-.10+.05*ss(3.6,3.75,t),-.05+.03*Math.sin(t*.8));eye.cam(s.cam);
  eye.u.uLight.value=1.2*arrive;eye.u.uPupil.value=mix(.44,.29,ss(2.5,4.1,t))+.006*Math.sin(t*5);
  s.bg.children[1].visible=s.bg.children[2].visible=arrive>.001;v.uGlow.value=1.15*(1-arrive);
  lens.rotation.set(-.42+.30*k+.05*Math.sin(t*.9),mix(-1.05,.0,eio2(-.6,2.5,t))+.12*Math.sin(t*.7)*(1-k),t*.35);lens.position.set(0,mix(0,-.42,k),0);
  lens.u.uAlpha.value=1-ss(.65,.05,Math.abs(s.cam.position.z-.2));lens.visible=s.cam.position.z>.25;
  s.blur=mix(0,46,arrive*(1-ss(2.35,3.25,t)));
  for(let i=0;i<N;i++){const q=P[i];V3.set(q[0]+.10*Math.sin(t*.5+q[4]),q[1]+.12*Math.sin(t*.4+q[4]*2)+t*.04,q[2]);const near=clamp((s.cam.position.z-q[2]-.6)/1.2);M4.compose(V3,QT.identity(),S3.setScalar(q[3]*near+1e-5));D.setMatrixAt(i,M4);}D.instanceMatrix.needsUpdate=true;D.u.uGain.value=1-.5*arrive;
  dust.u.uAlpha.value=.55;s.env=-.55+t*.34;s.scrimLo=.86;};
 S.push(s);}

/* 02 — moisture settles on the lens */
{const V2=new THREE.Vector3();const s=scene();voidQ(s.bg,{g:1.6,p:[0,.02],c:[.128,.069,.024],d:.8});
 const lens=makeLens();s.fg.add(lens);const R=rng(21),N=300,D=drops(N,true),B=drops(150);
 const srf=(r,a)=>{const z=-(1.2-Math.sqrt(1.44-r*r))+.27+.016+.040*Math.exp(-(((r-.74)/.16)**2));return[new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,z),new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,Math.sqrt(1.44-r*r)).normalize()];};
 const P=[...Array(N)].map((_,i)=>{const r=.95*Math.sqrt((i+.5)/N),a=i*2.39996,[p,n]=srf(r,a);const o=p.clone().addScaledVector(n,0.55+R()*1.0).add(new THREE.Vector3((R()-.5)*1.6,(R()-.5)*1.6,R()*.6));o.z=Math.min(o.z,.42+.2*R());return{p,n,o,t0:.1+r*2.9+R()*1.0,s:.017+R()*.012,e:[R()*6,R()*6,R()*6],w:R()*6};});
 const BP=[...Array(150)].map((_,i)=>{const r=.96*Math.sqrt(R()),[p,n]=srf(r,R()*6.28);return{p,n,s:.007+Math.pow(R(),2.6)*.034,t0:.6+r*2.8+R()*.6};});
 lens.add(D,B);const dust=points(260,(i,p,d,c)=>{p((R()-.5)*3.4,(R()-.5)*3.4,R()*3);d(.4+R(),.2+.5*R());c(...ICEc);},1,.018);lens.add(dust);
 s.cam.fov=26;s.cam.updateProjectionMatrix();
 s.update=t=>{const k=clamp(t/6);
  lens.rotation.set(-1.02+.16*k,.0,.25+.16*t);
  const a=-.28+.42*k;s.cam.position.set(Math.sin(a)*4.0,.55-.12*k,Math.cos(a)*mix(4.25,3.55,eio(k)));s.cam.lookAt(0,.36,0);
  s.cam.updateMatrixWorld();lens.updateMatrixWorld();const wet=ss(.5,4.3,t);lens.u.uFilm.value=.02+wet*1.12;lens.u.uGloss.value=.42+.16*wet;
  for(let i=0;i<N;i++){const q=P[i],e=clamp((t-q.t0+1.7)/1.7),m=e*e*(3-2*e),land=ss(q.t0-.05,q.t0+.45,t),gone=ss(q.t0+.35,q.t0+1.1,t);
    V3.lerpVectors(q.o,q.p,m);const wob=.10*(1-m);V3.x+=Math.sin(t*1.3+q.w)*wob;V3.y+=Math.cos(t*1.1+q.w*2)*wob;V3.addScaledVector(q.n,.012*(1-gone));
    E3.set(q.e[0]+t*.9*(1-m),q.e[1]+t*.7*(1-m),q.e[2]);QT.setFromEuler(E3);V2.copy(V3).applyMatrix4(lens.matrixWorld).project(s.cam);const sc=q.s*ss(q.t0-1.9,q.t0-1.2,t)*(1-gone*.98)*(1-ss(.12,.32,V2.y)*ss(.98,.72,Math.abs(V2.x)));
    if(land>0){const Qn=new THREE.Quaternion().setFromUnitVectors(Z,q.n);QT.slerp(Qn,land);S3.set(sc*(1+.5*land),sc*(1+.5*land),sc*(1-.55*land));}else S3.setScalar(sc);
    M4.compose(V3,QT,S3.addScalar(1e-6));D.setMatrixAt(i,M4);}D.instanceMatrix.needsUpdate=true;
  for(let i=0;i<150;i++){const q=BP[i],g=eo((t-q.t0)/.9);QT.setFromUnitVectors(Z,q.n);M4.compose(V3.copy(q.p),QT,S3.set(q.s*g+1e-6,q.s*g+1e-6,q.s*g*.42+1e-6));B.setMatrixAt(i,M4);}B.instanceMatrix.needsUpdate=true;
  s.blur=0;s.env=.35+t*.13;s.scrimHi=.55;s.scrimLo=0;};
 S.push(s);}

/* 03 — near, intermediate, far */
{const s=scene(),u={uP0:tex3[0],uP1:tex3[1],uP2:tex3[2],uMix:{value:new THREE.Vector3()},uScale:{value:new THREE.Vector3(1,1,1)}};s.bg.add(quad(PLATES,u));
 const lens=makeLens();s.fg.add(lens);const R=rng(8);
 const dust=points(120,(i,p,d,c)=>{p((R()-.5)*4,(R()*.5+.03)*7,R()*4);d(.4+R(),.15+.4*R());c(...WHT);},1,.022);s.fg.add(dust);
 s.update=t=>{const a=ss(1.75,2.55,t),b=ss(3.55,4.35,t);
  u.uMix.value.set((1-a)*.42,a*(1-b)*.95,b*1.05);
  u.uScale.value.set(mix(1.0,1.06,clamp(t/2))*(1+.55*a*a),mix(.80,1.0,eo((t-1.75)/1.5))*mix(1,1.05,clamp((t-2.4)/1.8))*(1+.5*b*b),mix(1.20,1.0,eo((t-3.5)/2.9)));
  const pull=Math.max(ss(1.5,2.0,t)*(1-ss(2.3,2.95,t)),ss(3.3,3.8,t)*(1-ss(4.1,4.8,t)),1-ss(-.1,.75,t));
  s.blur=mix(mix(46,40,a),mix(26,0,eio2(4.7,5.7,t)),b);lens.u.uLod.value=3.9*pull;
  s.cam.position.set(0,0,9.6);s.cam.lookAt(0,0,0);
  const cx=.10*Math.sin(t*.7),cy=.70+.04*Math.sin(t*.9+1);lens.position.set(cx,cy,0);const sc=.99;lens.scale.setScalar(sc);
  lens.rotation.set(-.10+.10*Math.sin(t*.8),.20*Math.sin(t*.62+.4)+.10*pull,t*.12);
  V3.copy(lens.position).project(s.cam);lens.u.uCtr.value.set(V3.x*.5+.5,V3.y*.5+.5);lens.u.uMag.value=mix(mix(-.06,-.26,a),-.36,b);lens.u.uRefr.value=.36;lens.u.uDisp.value=mix(.05,.02,b);
  lens.u.uRings.value=mix(.5,.26,b);const cyc=t<2?t/2:t<4?(t-2)/2:(t-4)/2;lens.u.uSweep.value=mix(-.2,1.3,clamp(cyc));lens.u.uGloss.value=.85;
  s.env=.1+.42*Math.sin(t*.55);s.scrimLo=mix(.9,.74,b);s.scrimHi=.62*(1-b);};
 S.push(s);}

/* 04 — mapping an eye, then designing for it */
{const s=scene();voidQ(s.bg,{g:.9,p:[0,.10],d:.5});const eye=makeEye(s.bg);eye.at(new THREE.Vector3(0,0,0));
 // corneal surface with an inferior cone, as in keratoconus
 const cone=(x,y)=>Math.exp(-(((x+.10)/.20)**2+((y+.17)/.18)**2)),zc=(x,y)=>{const r2=x*x+y*y;return Math.sqrt(Math.max(1.30-r2,0))-1.14+.085*cone(x,y);};
 const g=new THREE.CircleGeometry(1,8),pos=[],K=[],idx=[],nr=110,na=180;for(let i=0;i<=nr;i++)for(let j=0;j<=na;j++){const r=i/nr*.98,a=j/na*Math.PI*2,x=r*Math.cos(a),y=r*Math.sin(a);pos.push(x,y,zc(x*.72,y*.72)*1.35);
   K.push(clamp(.40-.36*Math.pow(r,1.6)+.62*cone(x*.72,y*.72)+.09*Math.cos(2*a)*r*(1-r*.4)));if(i<nr&&j<na){const p=i*(na+1)+j;idx.push(p,p+na+1,p+1,p+1,p+na+1,p+na+2);}}
 const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));tg.setAttribute('aK',new THREE.Float32BufferAttribute(K,1));tg.setIndex(idx);tg.computeVertexNormals();
 const tu={uAlpha:{value:1},uGrow:{value:0},uDim:{value:1}};const topo=new THREE.Mesh(tg,mat(TOPO_VERT,TOPO_FRAG,tu,{side:THREE.DoubleSide,transparent:true}));
 const rig=new THREE.Group();rig.add(topo);s.bg.add(rig);const lens=makeLens(GEO_SCL);s.fg.add(lens);
 const R=rng(31),dust=points(240,(i,p,d,c)=>{const a=R()*6.28,r=.9+R()*1.6;p(Math.cos(a)*r,Math.sin(a)*r,(R()-.3)*2);d(.4+R(),.2+.4*R());c(...(R()>.6?GOLDc:ICEc));},1,.022);s.fg.add(dust);
 s.update=t=>{const go=ss(1.95,2.75,t),orb=eio2(2.0,4.6,t);
  const d=mix(5.15,mix(7.9,8.4,ss(3.3,5.2,t)),orb);
  s.cam.position.set(0,0,d);const cy=mix(-.40,-.66,orb);s.cam.position.y=cy;s.cam.lookAt(0,cy,0);
  eye.look(.05*Math.sin(t*.9)-.02,.02*Math.sin(t*1.3));eye.cam(s.cam);eye.u.uPupil.value=.30+.012*Math.sin(t*2.2);
  eye.u.uLight.value=1.1*(1-go)*(1-.35*ss(.3,.8,t));eye.u.uPlacido.value=ss(.25,1.35,t)*(1-ss(1.9,2.3,t));eye.u.uScan.value=ss(.1,.4,t)*(1-ss(1.8,2.2,t));eye.u.uScanY.value=mix(.62,-.62,eio2(.1,1.95,t));
  s.bg.children[1].visible=s.bg.children[2].visible=go<.999;
  rig.visible=t>1.7;tu.uGrow.value=1.04*eio2(1.8,3.0,t);tu.uAlpha.value=ss(1.75,2.2,t);tu.uDim.value=mix(1,.62,ss(4.2,5.2,t));
  const rx=mix(0,-1.02,orb),rz=.25*Math.sin(.4)+t*.10*orb;rig.rotation.set(rx,0,rz*.9);rig.position.set(0,.02,0);
  const drop=eio2(3.45,5.3,t);lens.visible=t>3.2;lens.rotation.copy(rig.rotation);V3.set(0,0,mix(.78,.16,drop)).applyEuler(rig.rotation);lens.position.copy(rig.position).add(V3);lens.scale.setScalar(1.16);
  lens.u.uBuild.value=t>4.7?2:1.05*eio2(3.3,4.6,t);lens.u.uWire.value=1-.88*ss(4.7,5.7,t);lens.u.uGloss.value=mix(.5,1.15,ss(4.4,5.4,t));lens.u.uGoldRim.value=1;
  dust.u.uAlpha.value=.7*go;s.blur=0;s.env=-.3+t*.16;s.scrimLo=.92;};
 S.push(s);}

/* 05 — growth of a young eye and where the light lands */
{const s=scene(),u={};for(const k of['uE','uGhost','uGhostA','uLensX','uLensA','uFocus','uPeri','uRays','uIn','uS'])u[k]={value:0};s.bg.add(quad(SECTION,u));const R=rng(55);
 const dust=points(160,(i,p,d,c)=>{p((R()-.5)*4,(R()-.5)*7,R()*3);d(.4+R(),.1+.35*R());c(...(R()>.7?GOLDc:ICEc));},1,.022);s.fg.add(dust);
 s.update=t=>{s.cam.position.set(0,0,9);s.cam.lookAt(0,0,0);dust.rotation.z=t*.02;dust.u.uAlpha.value=.6;
  const e=mix(-.02,.17,eio2(1.35,2.85,t))+.015*ss(3.6,6,t),on=eio2(2.7,3.75,t);
  u.uE.value=e;u.uS.value=mix(.90,.97,ss(0,3,t));u.uIn.value=1;u.uRays.value=mix(-1.9,1.7,eio2(-.15,1.25,t));
  u.uFocus.value=mix(.945,.975+e,ss(3.3,4.2,t))*1.0;if(t<1.35)u.uFocus.value=.955;u.uPeri.value=.20*ss(3.3,4.3,t);
  u.uLensA.value=on;u.uLensX.value=mix(-.75,-.02,on);
  u.uGhostA.value=ss(3.7,4.3,t);u.uGhost.value=e+.02+.17*eio2(3.8,5.6,t);s.scrimLo=.75;s.blur=0;};
 S.push(s);}

/* 06 — an eye resolved from data; a lens resolved from the eye */
{const s=scene();voidQ(s.bg,{g:.75,p:[0,-.02],d:.35});const R=rng(66),rig=new THREE.Group();s.fg.add(rig);
 const N=15000,home=new Float32Array(N*3),far=new Float32Array(N*3),ph=new Float32Array(N);
 const cloud=points(N,(i,p,d,c)=>{let x,y,z,s0=.5,a0=.5,col=ICEc;
   if(i<6800){const f=i/6800;const th=Math.acos(1-1.62*f),a=i*2.39996;x=Math.sin(th)*Math.cos(a);y=Math.sin(th)*Math.sin(a);z=Math.cos(th);const r=Math.hypot(x,y);if(z>0&&r<.49){x*=1.0;const zz=.445+Math.sqrt(.4225-r*r);z=zz;a0=.22;s0=.45;}else a0=.16+.22*(z>0?1:.4);}
   else{const k=(i-6800)/8200,strand=Math.floor(R()*170),a=strand/170*6.2832+.05*Math.sin(R()*9)+(R()-.5)*.012,q=Math.pow(R(),.85);const r=.150+.325*q;x=Math.cos(a+.10*Math.sin(q*4+strand))*r;y=Math.sin(a+.10*Math.sin(q*4+strand))*r;z=.815+.03*(1-q);
     const warm=q<.26+.1*Math.sin(strand*1.7);col=warm?GOLDc:(R()>.8?WHT:ICEc);a0=.34+.5*R()*(1-q*.4);s0=.42+.4*R();}
   home.set([x,y,z],i*3);const l=1.5+R()*2.2,a=R()*6.28,b=Math.acos(2*R()-1);far.set([x*1.3+Math.sin(b)*Math.cos(a)*l,y*1.3+Math.sin(b)*Math.sin(a)*l,z+Math.cos(b)*l],i*3);ph[i]=R();p(x,y,z);d(s0,a0);c(...col);},1,.0155);rig.add(cloud);
 const lineMat=(c,o=1)=>new THREE.ShaderMaterial({vertexShader:`attribute float aT;varying float vT;varying float vZ;void main(){vT=aT;vec4 m=modelViewMatrix*vec4(position,1.);vZ=normalize(mat3(modelViewMatrix)*normalize(position)).z;gl_Position=projectionMatrix*m;}`,fragmentShader:`uniform vec3 uC;uniform float uA,uD;varying float vT,vZ;void main(){float h=exp(-pow((vT-uD)*14.,2.));gl_FragColor=vec4(uC*uA*(step(vT,uD)+h*1.3)*smoothstep(-.35,.35,vZ),1.);}`,uniforms:{uC:{value:new THREE.Vector3(...c)},uA:{value:o},uD:{value:0}},depthTest:false,...ADD});
 // hairlines as thin camera-facing ribbons would thicken; GL lines stay hair-fine at this scale
 const curves=[];const addLine=(pts,c,o)=>{const g=new THREE.BufferGeometry().setFromPoints(pts);g.setAttribute('aT',new THREE.Float32BufferAttribute(pts.map((_,i)=>i/(pts.length-1)),1));const l=new THREE.Line(g,lineMat(c,o));l.frustumCulled=false;l.renderOrder=5;rig.add(l);curves.push(l);return l;};
 const sphPt=(la,lo,r=1.004)=>{const x=Math.sin(la)*Math.cos(lo)*r,y=Math.sin(la)*Math.sin(lo)*r;return new THREE.Vector3(x,y,Math.cos(la)*r);};
 for(let i=0;i<24;i++){const lo=i/24*6.2832;addLine([...Array(50)].map((_,k)=>sphPt(.52+k/49*1.5,lo+.10*Math.sin(k*.12))),ICEc,.13);}
 for(let i=0;i<8;i++){const la=.56+i*.19;addLine([...Array(161)].map((_,k)=>sphPt(la,k/160*6.2832)),ICEc,i%3?.10:.26);}
 for(let i=0;i<5;i++){const r=.49+(i>2?.05*(i-2):0)-(i<3?i*.15:0);addLine([...Array(161)].map((_,k)=>new THREE.Vector3(Math.cos(k/160*6.2832)*r,Math.sin(k/160*6.2832)*r,.86+(i<3?.03*i:0))),i===0?GOLDc:ICEc,i===0?.9:.30);}
 // measurement graphics floating just ahead of the cornea
 const zm=1.16;const ln=(a,b,c=GOLDc,o=.9)=>addLine([...Array(24)].map((_,k)=>new THREE.Vector3(mix(a[0],b[0],k/23),mix(a[1],b[1],k/23),zm)),c,o);
 ln([-.49,-.66],[.49,-.66]);ln([-.49,-.60],[-.49,-.72]);ln([.49,-.60],[.49,-.72]);for(let i=1;i<20;i++)ln([-.49+i*.049,-.66],[-.49+i*.049,i%5?-.635:-.615],GOLDc,.6);
 ln([-.66,0],[-.54,0],WHT,.8);ln([.54,0],[.66,0],WHT,.8);ln([0,.54],[0,.66],WHT,.8);
 addLine([...Array(60)].map((_,k)=>{const a=.35+k/59*.95;return new THREE.Vector3(Math.cos(a)*.74,Math.sin(a)*.74,zm);}),GOLDc,.9);for(let i=0;i<=12;i++){const a=.35+i/12*.95;ln([Math.cos(a)*.74,Math.sin(a)*.74],[Math.cos(a)*(i%3?.77:.80),Math.sin(a)*(i%3?.77:.80)],GOLDc,.7);}
 const nodes=points(64,(i,p,d,c)=>{const la=.60+R()*.85,lo=R()*6.28,q=sphPt(la,lo,1.01);p(q.x,q.y,q.z);d(1.5+R()*1.4,.75);c(...(i%4?WHT:GOLDc));},1,.030);rig.add(nodes);
 const lens=makeLens();s.fg.add(lens);
 s.update=t=>{const yaw=-.62+.80*eio2(-.3,4.8,t),pit=.20-.13*clamp(t/5);rig.rotation.set(pit,yaw,0);rig.position.set(0,0,0);
  s.cam.position.set(0,.50,mix(8.9,7.7,eio2(-.3,5.5,t)));s.cam.lookAt(0,.50,0);
  const P=cloud.geometry.attributes.position.array;for(let i=0;i<N;i++){const k=eio(clamp((t+.45-ph[i]*1.0)/1.5)),j=i*3,sw=(1-k)*1.4,x=mix(far[j],home[j],k),y=mix(far[j+1],home[j+1],k);P[j]=x*Math.cos(sw)-y*Math.sin(sw);P[j+1]=x*Math.sin(sw)+y*Math.cos(sw);P[j+2]=mix(far[j+2],home[j+2],k);}cloud.geometry.attributes.position.needsUpdate=true;
  curves.forEach((l,i)=>l.material.uniforms.uD.value=1.1*eio2(.55+(i%24)*.035+(i>36?1.1:0),2.1+(i%24)*.035+(i>36?.9:0),t));nodes.u.uAlpha.value=ss(1.2,2.2,t)*(.75+.25*Math.sin(t*3));
  const b=eio2(2.5,4.5,t),dock=eio2(3.6,5.4,t);lens.visible=t>2.4;lens.rotation.copy(rig.rotation);lens.rotation.z+=t*.1;V3.set(0,0,mix(1.42,1.12,dock)).applyEuler(rig.rotation);lens.position.copy(V3);lens.scale.setScalar(.70);
  lens.u.uBuild.value=b>=1?2:1.05*b;lens.u.uWire.value=1.1-.85*ss(4.2,5.4,t);lens.u.uGloss.value=1.15;lens.u.uGoldRim.value=1;s.env=.2+t*.18;s.scrimHi=.5;s.scrimLo=0;s.blur=0;};
 S.push(s);}

/* 07 — electronics suspended in the lens */
{const s=scene(),v=voidQ(s.bg,{g:.95,p:[.02,.08],c:[.112,.060,.021],d:.9});const lens=makeLens();s.fg.add(lens);const R=rng(71);
 const N=520,seed=[...Array(N)].map(()=>{const a=R()*6.283,r=.60+.32*R();return{a,r,t:R(),v:.6+R()*.8,s:R(),k:(R()-.5)};});
 const flow=points(N,(i,p,d,c)=>{p(0,0,0);d(.35+R()*.9,1);c(...(seed[i].s>.62?GOLDc:ICEc));},1,.022);lens.add(flow);
 s.update=t=>{s.cam.position.set(0,-.60,mix(8.3,7.7,eio2(-.3,5.2,t)));s.cam.lookAt(0,-.60,0);
  lens.position.set(0,.10+.03*Math.sin(t),0);lens.rotation.set(mix(-1.05,-.50,eio2(-.4,3.4,t)),mix(-.75,.38,eio2(-.4,5.2,t)),-.25+t*.10);
  lens.u.uCirc.value=ss(.15,1.5,t);lens.u.uGloss.value=1.05;lens.u.uGoldRim.value=.35;
  const P=flow.geometry.attributes.position.array,D=flow.geometry.attributes.aData.array;for(let i=0;i<N;i++){const q=seed[i],l=((t*.22*q.v+q.t)%1),r=q.r*(1+.16*l*q.k),a=q.a+l*.5*q.k;P[i*3]=Math.cos(a)*r;P[i*3+1]=Math.sin(a)*r;P[i*3+2]=.27-(1.2-Math.sqrt(1.44-q.r*q.r))+.03+l*1.25*q.v;D[i*4+1]=Math.sin(l*Math.PI)*.75*(1-l*.5);}
  flow.geometry.attributes.position.needsUpdate=flow.geometry.attributes.aData.needsUpdate=true;flow.u.uAlpha.value=ss(.9,2.2,t);
  s.env=-.6+t*.30;s.scrimLo=.55;s.blur=0;};
 S.push(s);}

/* 08 — the lens turns into light; the name */
{const s=scene(),u={uR:{value:.2},uDraw:{value:0},uAmp:{value:1},uSpin:{value:0},uC:{value:new THREE.Vector2(.5,.605)}};s.bg.add(quad(RING,u));const lens=makeLens();s.fg.add(lens);const R=rng(88);
 const dust=points(320,(i,p,d,c)=>{const a=R()*6.283,r=1.22+Math.pow(R(),2.2)*1.0*(R()>.5?1:-.35);p(Math.cos(a)*r,Math.sin(a)*r,(R()-.5)*.8);d(.4+R()*1.1,.15+.6*R());c(...GOLDc);},1,.020);s.fg.add(dust);
 s.update=t=>{s.cam.position.set(0,0,9.6);s.cam.lookAt(0,0,0);const cy=(.605-.5)*2*9.6*Math.tan(15*Math.PI/180);
  const k=eio2(-.35,1.25,t),fade=ss(.55,1.5,t);lens.position.set(0,cy,0);lens.rotation.set(mix(-.9,0,k),mix(1.25,0,k),t*.3);
  const Rw=1.22;lens.scale.setScalar(mix(.95,Rw,k));lens.u.uAlpha.value=1-fade;lens.visible=fade<.999;lens.u.uGoldRim.value=1;lens.u.uGloss.value=1.2;
  u.uR.value=Rw/(2*9.6*Math.tan(15*Math.PI/180));u.uDraw.value=1.12*eio2(.35,1.65,t);u.uAmp.value=1.+.5*ss(.9,1.5,t)*(1-ss(1.5,2.6,t));u.uSpin.value=2.4-1.15*t-2.2*eo(t/2);
  dust.position.y=cy;dust.rotation.z=t*.05;dust.u.uAlpha.value=.85*ss(.7,1.8,t);const e=eo((t-.6)/2);dust.scale.setScalar(mix(.93,1.04,e)+.01*t);s.env=.3+t*.5;s.blur=0;s.scrimLo=0;};
 S.push(s);}

/* ================= TIMELINE ================= */
const CUT=[0,5,11,17,23,29,35,40,45],TL=.42,TYPE=[0,1,0,1,0,1,0];
const qBlur=quad(BLUR,{uTex:{value:rtBg.texture},uR:{value:0}}),qComp=quad(COMP,{uA:{value:rtS[0].texture},uB:{value:rtS[1].texture},uK:{value:0},uType:{value:0}});
const one=(fs,x={})=>quad(fs,{uTex:{value:null},...x}),qBr=one(BRIGHT),qDn=one(DOWN),qUp=one(UP,{uAdd:{value:null}});
const qFin=one(FINAL,{uBloom:{value:null},uFade:{value:1},uScrimLo:{value:0},uScrimHi:{value:0}});
function drawScene(i,T,rt){const s=S[i],t=T-CUT[i];uTime.value=t;s.update(t);uEnvRot.value=s.env;s.cam.updateMatrixWorld();
  const pix=rh/(2*Math.tan(s.cam.fov*Math.PI/360));s.fg.traverse(o=>{if(o.isPoints)o.u.uPix.value=pix;});
  renderer.setRenderTarget(rtBg);renderer.clear();renderer.render(s.bg,s.cam);
  qBlur.material.uniforms.uR.value=s.blur*Q;renderer.setRenderTarget(rt);renderer.clear();pass(qBlur,rt);renderer.render(s.fg,s.cam);}
function seek(T){T=clamp(T,0,DUR-1e-3);let i=CUT.findIndex((c,k)=>T<CUT[k+1]);let a=i,b=-1,k=0;
  if(i<7&&T>CUT[i+1]-TL){b=i+1;k=(T-CUT[i+1]+TL)/(2*TL);}else if(i>0&&T<CUT[i]+TL){a=i-1;b=i;k=(T-CUT[i]+TL)/(2*TL);}
  drawScene(a,T,rtS[0]);if(b>=0)drawScene(b,T,rtS[1]);
  const c=qComp.material.uniforms;c.uK.value=b>=0?k:0;c.uType.value=b>=0?TYPE[a]:0;pass(qComp,rtC);
  let src=rtC;rtB.forEach((r,n)=>{const q=n?qDn:qBr;q.material.uniforms.uTex.value=src.texture;pass(q,r);src=r;});
  for(let n=rtU.length-1;n>=0;n--){qUp.material.uniforms.uTex.value=(n===rtU.length-1?rtB[n+1]:rtU[n+1]).texture;qUp.material.uniforms.uAdd.value=rtB[n].texture;pass(qUp,rtU[n]);}
  const f=qFin.material.uniforms,sa=S[a],sb=S[b<0?a:b],kk=b<0?0:ss(0,1,k);f.uTex.value=rtC.texture;f.uBloom.value=rtU[0].texture;f.uFade.value=ss(-.05,.35,T);f.uScrimLo.value=mix(sa.scrimLo||0,sb.scrimLo||0,kk);f.uScrimHi.value=mix(sa.scrimHi||0,sb.scrimHi||0,kk);uTime.value=T;pass(qFin,null);
  type(T);}

/* ================= TYPE ================= each [data-in] line: masked rise, letter-spacing settle, soft exit */
const lines=[...document.querySelectorAll('[data-in]')].map(el=>{const[i,o]=el.dataset.in.split(',').map(Number),kind=el.dataset.k||'rise';let parts=[el];
  if(kind==='head'){const txt=el.textContent;el.setAttribute('aria-label',txt);el.textContent='';parts=[];for(const w of txt.split(' ')){const ws=document.createElement('span');ws.className='w';for(const ch of w){const m=document.createElement('span');m.className='c';m.textContent=ch;ws.append(m);parts.push(m);}el.append(ws,' ');}}
  return{el,i,o:o||99,kind,parts};});
function type(T){for(const l of lines){const on=T>l.i-.05&&T<l.o+.6;l.el.style.visibility=on?'visible':'hidden';if(!on)continue;const out=eio((T-l.o)/.5);
  if(l.kind==='head'){const n=l.parts.length,st=Math.min(.030,.50/n);l.parts.forEach((p,j)=>{const k=eo((T-l.i-j*st)/.95);p.style.opacity=(clamp((T-l.i-j*st)/.45)*(1-out)).toFixed(3);p.style.transform=`translate3d(0,${((1-k)*46).toFixed(2)}px,0)`;p.style.filter=k<.98?`blur(${((1-k)*9).toFixed(2)}px)`:'none';});l.el.style.transform=`translate3d(0,${(-out*22).toFixed(2)}px,0) scale(${(1+.012*clamp((T-l.i)/5)).toFixed(5)})`;}
  else if(l.kind==='rule'){const k=eio((T-l.i)/.9);l.el.style.transform=`scaleX(${(k*(1-out)).toFixed(4)})`;}
  else{const k=eo((T-l.i)/1.0);l.el.style.opacity=(ss(0,.7,T-l.i)*(1-out)).toFixed(3);l.el.style.transform=`translate3d(0,${((1-k)*20-out*14).toFixed(2)}px,0)`;}}}

/* ================= PLAYER ================= */
window.REEL={seek,DUR,setQuality};
setQuality(OFFLINE?+(params.get('q')||1):1);
const stage=document.getElementById('stage'),bar=document.getElementById('bar'),audio=document.getElementById('mix');
let clean=flag('record');
function fit(){document.body.classList.toggle('clean',clean);const h=innerHeight-(clean?0:76),k=Math.min(innerWidth/W,h/H);stage.style.transform=`translate(${((innerWidth-W*k)/2).toFixed(2)}px,${((h-H*k)/2).toFixed(2)}px) scale(${k})`;}
addEventListener('resize',fit);fit();
if(!OFFLINE){
  let t0=0,cur=0,playing=false,slow=0,last=0;const btn=id=>document.getElementById(id);
  const audible=()=>!audio.paused&&!audio.muted&&audio.readyState>2;
  const label=()=>{btn('play').textContent=playing?'Pause':'Play';btn('snd').textContent=audio.muted||audio.paused&&playing?'Sound on':'Sound off';};
  const sync=()=>{try{audio.currentTime=Math.min(cur,DUR-.05);}catch{}};
  async function start(at=0){cur=at;t0=performance.now()-cur*1000;playing=true;sync();try{await audio.play();}catch{/* browser wants a tap first: the picture plays, "Sound on" adds the voice */}label();}
  const pause=()=>{playing=false;audio.pause();label();};
  const toggle=()=>playing?pause():start(cur>=DUR-.06?0:cur);
  const sound=async()=>{if(audio.paused&&playing){audio.muted=false;sync();try{await audio.play();}catch{}}else audio.muted=!audio.muted;label();};
  btn('replay').onclick=()=>start(0);btn('play').onclick=toggle;btn('snd').onclick=sound;
  const setClean=v=>{clean=v;fit();};btn('rec').onclick=()=>{setClean(true);document.documentElement.requestFullscreen?.().catch(()=>{});start(0);};
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='r')start(0);else if(k===' '){e.preventDefault();toggle();}else if(k==='m')sound();else if(k==='h')setClean(!clean);else if(k==='escape')setClean(false);});
  stage.addEventListener('click',()=>{if(clean)setClean(false);else toggle();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();resume=true;}else if(resume){resume=false;start(cur);}});let resume=false;
  function frame(now){requestAnimationFrame(frame);if(!playing)return;
    if(audible()){cur=audio.currentTime;t0=now-cur*1000;}else cur=(now-t0)/1000;
    // step resolution down on slower GPUs rather than dropping the pace
    const dt=now-last;last=now;if(dt<400){slow=slow*.92+dt*.08;if(slow>30&&Q>.45&&cur>.6){setQuality(Q>.8?.75:Q>.6?.55:.42);slow=17;}}
    if(cur>=DUR-.03){cur=DUR-.03;seek(cur);playing=false;audio.pause();label();return;}seek(cur);}
  document.fonts.ready.then(()=>{document.body.classList.add('ready');if(matchMedia('(prefers-reduced-motion: reduce)').matches&&!clean){cur=4;seek(4);label();}else start(0);requestAnimationFrame(frame);});
}else document.fonts.ready.then(()=>{document.body.classList.add('ready');window.READY=true;});
