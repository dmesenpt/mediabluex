/* GLSL building blocks. Everything works in linear HDR; tone mapping happens once, in FINAL. */
const COMMON = /* glsl */ `
#define PI 3.14159265
const vec3 NAVY = vec3(.034,.021,.010);
const vec3 DEEP = vec3(.090,.050,.016);
const vec3 ICE  = vec3(1.0,.82,.56);
const vec3 GOLD = vec3(1.0,.52,.13);
const vec3 CRYSTAL = vec3(1.0,.965,.90);
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}

/* Virtual photo studio: softboxes that every glass and wet surface reflects. */
uniform float uEnvRot;
float softbox(vec3 d,vec3 n,vec3 up,vec2 half_,float soft){
  float k=dot(d,n);if(k<=0.)return 0.;
  vec3 x=normalize(cross(up,n)),y=cross(n,x);
  vec2 p=abs(vec2(dot(d,x),dot(d,y))/k)-half_;
  float g=mix(.18,1.,smoothstep(-half_.y,half_.y,dot(d,y)/k))*mix(.7,1.,smoothstep(half_.x,-half_.x,dot(d,x)/k));
  return (1.-smoothstep(-soft,soft,p.x))*(1.-smoothstep(-soft,soft,p.y))*g;
}
vec3 studio(vec3 d){
  d.xz=rot(uEnvRot)*d.xz;
  vec3 c=mix(vec3(.014,.009,.005),vec3(.105,.066,.028),smoothstep(-.6,1.,d.y));
  c+=CRYSTAL*5.2*softbox(d,normalize(vec3(-.75,.62,.55)),vec3(0,1,0),vec2(.34,.50),.05);
  c+=ICE*4.2*softbox(d,normalize(vec3(1.,.12,.18)),vec3(0,1,0),vec2(.09,1.2),.04);
  c+=GOLD*3.6*softbox(d,normalize(vec3(.35,-.75,.55)),vec3(0,0,1),vec2(.75,.10),.06);
  c+=CRYSTAL*2.2*softbox(d,normalize(vec3(.1,1.,-.35)),vec3(0,0,1),vec2(1.1,.16),.08);
  c+=ICE*1.6*softbox(d,normalize(vec3(-.6,.0,-1.)),vec3(0,1,0),vec2(.12,1.4),.06);
  return c;
}
`;

const FSQ_VERT = /* glsl */ `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;

/* ---------- Contact lens: one opaque refraction pass + one additive pass per glass interface ---------- */
const LENS_VERT = /* glsl */ `
varying vec3 vO,vW,vN;
void main(){vO=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;
  vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;

const LENS_REFR = /* glsl */ `
uniform sampler2D uBg;uniform vec2 uRes;uniform float uRefr,uAlpha,uLod,uBuild,uMag;uniform vec2 uCtr;uniform float uFilm,uTime,uDisp;
varying vec3 vO,vW,vN;
vec3 bg(vec2 p){
  p=clamp(p,.002,.998);
  if(uLod<.05)return textureLod(uBg,p,0.).rgb;
  vec3 s=vec3(0);float r=pow(2.,uLod)*1.3;
  for(int i=0;i<14;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/14.)*r;
    s+=textureLod(uBg,p+vec2(cos(a),sin(a))*q/uRes,max(uLod-1.2,0.)).rgb;}
  return s/14.;}
void main(){
  float r=length(vO.xy);
  if(r>uBuild*1.02)discard;
  vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float film=uFilm>0.?(1.-smoothstep(uFilm-.08,uFilm,r)):0.;
  N=normalize(N+film*.10*(vec3(n3(vO*9.+uTime*.35),n3(vO*9.+31.-uTime*.3),0.)-.5));
  float ndv=clamp(dot(N,V),0.,1.),e=pow(1.-ndv,1.6);
  vec3 nv=mat3(viewMatrix)*N;
  vec2 uv=gl_FragCoord.xy/uRes,asp=vec2(uRes.y/uRes.x,1.);
  vec2 off=-nv.xy*(.012+.17*e+.012*film)*uRefr*asp-(uv-uCtr)*uMag;
  vec3 c=vec3(bg(uv+off*(1.-uDisp)).r,bg(uv+off).g,bg(uv+off*(1.+uDisp)).b);
  c*=mix(vec3(1),vec3(1.,.86,.62),clamp(e*1.2,0.,1.))*(1.-.45*e);
  c+=ICE*.012*(1.-e);
  vec3 b0=textureLod(uBg,uv,0.).rgb;
  gl_FragColor=vec4(mix(b0,c,uAlpha),uAlpha);
}`;

const LENS_HI = /* glsl */ `
uniform float uAlpha,uGloss,uBuild,uFilm,uRings,uWire,uCirc,uTime,uGoldRim,uDist,uSweep;uniform sampler2D uCircuit;
varying vec3 vO,vW,vN;
vec3 irid(float x){return mix(vec3(1.,.72,.34),vec3(1.,.93,.80),.5+.5*cos(6.283*x));}
void main(){
  float r=length(vO.xy),a=atan(vO.y,vO.x);
  if(r>uBuild*1.02)discard;
  vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float film=uFilm>0.?(1.-smoothstep(uFilm-.08,uFilm,r)):0.;
  vec3 Nf=normalize(N+film*.13*(vec3(n3(vO*7.+uTime*.35),n3(vO*7.+31.-uTime*.3),n3(vO*7.+77.))-.5));
  float ndv=clamp(dot(Nf,V),0.,1.);
  float F=.025+.975*pow(1.-ndv,5.);
  vec3 c=studio(reflect(-V,Nf))*(F*1.25+film*.012)*uGloss;
  c+=ICE*pow(1.-ndv,3.2)*.16;
  // polished edge catches light
  float rim=smoothstep(.955,.995,r);
  c+=mix(ICE*.35,GOLD*.9,uGoldRim)*rim*(.35+.65*pow(.5+.5*sin(a*2.+uTime*.6+1.),3.));
  // junction of optic zone, barely visible, as on a real lens
  c+=ICE*.05*exp(-pow((r-.60)*90.,2.));
  // moisture film with interference tint and an advancing wet front
  c+=film*mix(ICE,irid(ndv*1.8+n3(vO*3.+uTime*.1)*.8),.35)*.045*(1.-ndv*.6);
  c+=(uFilm>0.&&uFilm<1.05?1.:0.)*CRYSTAL*.26*exp(-pow((r-uFilm)*38.,2.));
  // multifocal power zones
  if(uRings>0.){float z=0.;for(int i=1;i<6;i++){float q=float(i)*.125;z+=exp(-pow((r-q)*130.,2.))*(1.-float(i)*.10);}
    float act=exp(-pow((r-uSweep)*6.,2.));c+=mix(GOLD,CRYSTAL,.25)*z*uRings*(.10+.55*act);}
  // design-software wireframe
  if(uWire>0.){float gr=abs(fract(r*12.)-.5)/fwidth(r*12.),ga=abs(fract(a*36./6.2832)-.5)/fwidth(a*36./6.2832);
    float l=max(1.-smoothstep(.4,1.5,gr),(1.-smoothstep(.4,1.5,ga))*smoothstep(.05,.2,r));
    c+=mix(GOLD,ICE,smoothstep(.2,.9,r))*l*uWire*.30;}
  c+=(uBuild<1.)?GOLD*1.3*exp(-pow((r-uBuild)*42.,2.))*smoothstep(.12,.45,uBuild):vec3(0);
  // printed micro-electronics
  if(uCirc>0.){vec4 k=texture2D(uCircuit,vO.xy*.5+.5);
    float spec=pow(clamp(dot(reflect(-V,N),normalize(vec3(-.5,.6,.6))),0.,1.),6.);
    vec3 metal=vec3(1.,.60,.17)*(.50+2.2*spec)+studio(reflect(-V,N))*GOLD*.25;
    float pulse=pow(.5+.5*sin(a*1.-uTime*2.4+r*5.),14.);
    c=mix(c,metal*.62,k.r*uCirc*.8)+GOLD*k.r*pulse*uCirc*.8+ICE*k.g*uCirc*(.35+.65*pow(.5+.5*sin(uTime*2.6+floor(a*3.)*2.),4.));}
  gl_FragColor=vec4(c*uAlpha,1.);
}`;

/* ---------- Iris, baked once into a polar map: u = angle, v = 0 at the pupil, 1 at the limbus ---------- */
const IRIS_BAKE = /* glsl */ `
varying vec2 vUv;
float ang(float a,float k,float s,float z){return n3(vec3(cos(a)*k,sin(a)*k,s+z));}
void main(){
  float a=vUv.x*2.*PI,s=vUv.y;
  float wob=(ang(a,3.,s*2.,0.)-.5)*.10+(ang(a,9.,s*3.,5.)-.5)*.035;
  float aa=a+wob;
  float col0=.27+.10*(ang(a,5.,0.,9.)-.5)+.05*(ang(a,16.,0.,3.)-.5);     // collarette line
  float outer=smoothstep(col0-.02,col0+.05,s);
  // stromal fibres at three calibres, ridged so each reads as a strand
  float f1=1.-abs(ang(aa,15.,s*1.3,1.)*2.-1.);
  float f2=1.-abs(ang(aa+wob*.6,34.,s*1.9,2.)*2.-1.);
  float f3=1.-abs(ang(aa,78.,s*2.6,3.)*2.-1.);
  float f4=ang(aa,150.,s*4.,4.);
  float f5=1.-abs(ang(aa-wob*.5,52.,s*2.2+wob*3.,6.)*2.-1.);
  float fib=pow(f1,2.4)*.36+pow(f2,2.6)*.38+pow(f5,3.)*.34+pow(f3,2.4)*.30+f4*.12;
  // crypts: lozenge openings just outside the collarette
  float cr=smoothstep(.60,.78,ang(aa,7.5,s*3.4,20.))*outer*(1.-smoothstep(.55,.85,s));
  float cr2=smoothstep(.66,.80,ang(aa,13.,s*5.,27.))*outer*(1.-smoothstep(.7,.95,s));
  // contraction furrows
  float fur=0.;for(int i=0;i<3;i++){float q=.60+float(i)*.115+.03*(ang(a,2.5,0.,40.+float(i))-.5);
    fur+=exp(-pow((s-q)*30.,2.))*.6*smoothstep(.35,.6,ang(a,3.,0.,50.+float(i)));}
  float ridge=exp(-pow((s-col0)*20.,2.));
  float h=fib*(.75+.25*outer)+ridge*.42-cr*.55-cr2*.28-fur*.22;
  vec3 deep=vec3(.022,.013,.007),mid=vec3(.130,.082,.044),hi=vec3(.47,.38,.27);
  vec3 c=mix(deep,mid,smoothstep(.05,.6,h));c=mix(c,hi,smoothstep(.52,1.15,h));
  vec3 am=mix(vec3(.050,.022,.008),vec3(.44,.215,.055),smoothstep(.15,.95,h));
  float warm=(1.-smoothstep(col0-.02,col0+.20+.18*ang(a,6.,s,60.),s));
  c=mix(c,am,warm*.88);
  c=mix(c,am*.9,smoothstep(.70,.80,ang(a,11.,s*4.,80.))*.35);
  c*=1.-.52*cr;c*=1.-.35*cr2;c*=1.-.45*fur;
  c*=mix(.42,1.,smoothstep(.0,.07,s));                                     // pupillary ruff
  c*=1.-.86*smoothstep(.76+.05*ang(a,8.,0.,90.),1.,s);                     // limbal ring
  gl_FragColor=vec4(c,h);
}`;

/* ---------- Ray-traced human eye: lids, sclera, refracting cornea, iris with real parallax ---------- */
const EYE = /* glsl */ `
uniform sampler2D uIris;uniform mat4 uInvVP;uniform vec3 uCam,uEyePos;uniform mat3 uEyeRot;
uniform float uPupil,uLight,uOpen,uTime,uPlacido,uScan,uScanY,uFade,uMap;
varying vec2 vUv;
bool sph(vec3 o,vec3 d,vec3 c,float r,out float t){vec3 q=o-c;float b=dot(q,d),k=b*b-dot(q,q)+r*r;if(k<0.)return false;t=-b-sqrt(k);return t>0.;}
float upLid(float u){return (.475*uOpen)*(1.-pow(abs(u-.05)/1.22,2.3));}
float loLid(float u){return -(.500*uOpen)*(1.-pow(abs(u+.03)/1.24,2.6));}
float skinH(vec2 p){
  float up=upLid(p.x),lo=loLid(p.x);
  float fold=up+.17+.05*(1.-p.x*p.x);
  float h=-.055*exp(-pow((p.y-fold)*17.,2.));                      // supratarsal crease
  h+=.045*smoothstep(0.,.10,p.y-up)*(1.-smoothstep(.10,.2,p.y-up));
  h+=.030*exp(-pow((lo-p.y-.07)*16.,2.));                           // lower lid roll
  h-=.022*exp(-pow((lo-p.y-.24+.05*p.x)*13.,2.));
  h+=.0055*fbm2(p*vec2(8.,20.))+.0016*fbm2(p*64.);
  return h;}
vec3 key=vec3(-.50,.62,.60);
void main(){
  vec4 a=uInvVP*vec4(vUv*2.-1.,-1.,1.),b=uInvVP*vec4(vUv*2.-1.,1.,1.);
  vec3 ro=uCam-uEyePos,rd=normalize(b.xyz/b.w-a.xyz/a.w);
  vec3 L=normalize(key),col=vec3(0);
  // lids live on a flatter ellipsoid just in front of the globe
  vec3 R=vec3(2.1,1.9,1.10);float t=-1.;vec3 pl=vec3(0);bool lid=false;
  {float q;if(sph(ro/R,normalize(rd/R),vec3(0),1.,q)){vec3 e=ro/R+normalize(rd/R)*q;pl=e*R;lid=true;}}
  float dl=lid?min(upLid(pl.x)-pl.y,pl.y-loLid(pl.x)):-1.;
  if(dl<0.){
    if(lid){
      vec2 e=vec2(.004,0.);float h0=skinH(pl.xy);
      vec2 g=vec2(skinH(pl.xy+e.xy)-h0,skinH(pl.xy+e.yx)-h0)/e.x;
      vec3 n=normalize(pl/(R*R)-vec3(g*1.0,0.));
      float dif=max(dot(n,L),0.),wrap=max((dot(n,L)+.35)/1.35,0.);
      float rimL=pow(max(dot(n,normalize(vec3(.95,-.1,.25))),0.),2.);
      vec3 alb=vec3(.46,.265,.185)*(.80+.35*fbm2(pl.xy*13.));
      alb=mix(alb,vec3(.42,.17,.13),exp(dl*16.)*.55);
      col=alb*(vec3(1.,.55,.42)*wrap*.28+CRYSTAL*dif*.85+ICE*rimL*.22);
      vec3 hv=normalize(L-rd);col+=CRYSTAL*pow(max(dot(n,hv),0.),38.)*.11*(.5+n2(pl.xy*90.));
      float wet=smoothstep(-.045,-.012,dl);                          // moist lid margin
      col=mix(col,vec3(.44,.19,.155)*(.25+.9*wrap)+studio(reflect(rd,n))*.05,wet*.85);
      col*=mix(.25,1.,smoothstep(1.55,.35,length(pl.xy*vec2(1.,1.15)-vec2(-.15,.1))));
      col*=.50;
    }
  }else{
    vec3 o=uEyeRot*ro,d=uEyeRot*rd;float ts=1e5,tc=1e5;bool hs=sph(o,d,vec3(0),1.,ts),hc=sph(o,d,vec3(0,0,.445),.65,tc);
    vec3 ps=o+d*ts,pc=o+d*tc;float rc=length(pc.xy);
    vec3 Le=uEyeRot*L;
    float ao=smoothstep(-.02,.30,dl)*.85+.15;
    float shU=smoothstep(.0,.20,upLid(pl.x)-pl.y);                   // shadow the upper lid throws on the globe
    vec3 scl=vec3(0);
    if(hs){vec3 n=normalize(ps);
      float v=1.-abs(n2(ps.xy*vec2(5.,9.)+3.*n2(ps.xy*4.))*2.-1.);v=pow(v,22.);
      float v2=1.-abs(n2(ps.xy*vec2(13.,19.)+2.5*n2(ps.xy*8.+4.))*2.-1.);v2=pow(v2,26.);
      float per=smoothstep(.5,1.,length(ps.xy));
      vec3 alb=mix(vec3(.70,.69,.68),vec3(.66,.50,.46),per*.65);
      alb=mix(alb,vec3(.50,.09,.07),(v*.55+v2*.35)*per);
      scl=alb*(max((dot(n,Le)+.45)/1.45,0.)*.50+.03)*mix(vec3(1.),vec3(.8,.5,.45),(1.-ao)*.6);
      vec3 nw=normalize(n+.05*(vec3(n3(ps*26.),n3(ps*26.+9.),0.)-.5));
      scl+=studio(transpose(uEyeRot)*reflect(d,nw))*(.02+.5*pow(1.-max(dot(nw,-d),0.),5.))*.8;}
    col=scl;
    if(hc&&rc<.56){
      vec3 n=(pc-vec3(0,0,.445))/.65,rf=refract(d,n,1./1.336);
      vec3 q=pc+rf*((.815-pc.z)/rf.z);
      float r=length(q.xy)/.485,an=atan(q.y,q.x)/(2.*PI)+.5;
      float s=(r-uPupil)/(1.-uPupil);
      vec4 ir=textureLod(uIris,vec2(an,clamp(s,.002,.998)),0.);
      float e=.0016;float ha=textureLod(uIris,vec2(an+e,clamp(s,.002,.998)),0.).a-ir.a,hs2=textureLod(uIris,vec2(an,clamp(s+.012,.002,.998)),0.).a-ir.a;
      vec2 er=normalize(q.xy+1e-5),et=vec2(-er.y,er.x);
      vec3 ni=normalize(vec3(-(et*ha*1.5+er*hs2*.8),1.));
      float dif=max(dot(ni,normalize(vec3(Le.xy*1.15,.75))),0.);
      float caust=1.+1.25*smoothstep(-.35,.95,dot(q.xy/.485,-normalize(Le.xy)));   // light pooled by the cornea
      vec3 ic=ir.rgb*(dif*1.45+.10)*caust;
      ic*=smoothstep(-.012,.020,s);
      ic*=.55+.45*smoothstep(.0,.16,s);
      // projected Placido rings, the pattern used by real corneal topographers
      if(uPlacido>0.){float rr=length(pc.xy);float pr=smoothstep(.62,.80,.5+.5*cos(rr*92.));
        float vis=smoothstep(uPlacido*.56,uPlacido*.56-.05,rr)*smoothstep(.02,.05,rr);
        ic+=mix(CRYSTAL,ICE,.5)*pr*vis*.42;}
      float lim=smoothstep(.548,.455,rc);
      vec3 cor=ic*mix(.55,1.,shU);
      col=mix(scl*mix(vec3(1),vec3(.52,.43,.34),smoothstep(.60,.47,rc)),cor,lim);
      float F=.026+.97*pow(1.-max(dot(n,-d),0.),5.);
      vec3 rfl=studio(transpose(uEyeRot)*reflect(d,n));
      col+=rfl*F*2.6*smoothstep(.56,.50,rc)*mix(.15,1.,shU);
    }
    col*=mix(vec3(1),vec3(ao),.9)*mix(.45,1.,shU);
    // tear meniscus along the lower lid
    float tm=exp(-pow((pl.y-loLid(pl.x)-.014)*120.,2.));col+=CRYSTAL*tm*.35*pow(n2(vec2(pl.x*9.,1.)),2.);
  }
  // scanning light plane
  if(uScan>0.&&lid){float dy=pl.y-uScanY;col+=(ICE*exp(-pow(dy*95.,2.))*1.6+ICE*exp(-abs(dy)*9.)*.12*step(0.,dy))*uScan*smoothstep(1.05,.45,abs(pl.x));
    float grid=max(smoothstep(.94,1.,cos(pl.x*70.)),smoothstep(.94,1.,cos(pl.y*70.)));
    col+=ICE*grid*.12*uScan*smoothstep(0.,.05,dy)*exp(-dy*3.5)*smoothstep(.9,.4,abs(pl.x));}
  gl_FragColor=vec4(col*uLight+NAVY*.35,1.);
}`;

/* ---------- Dark studio void with one pool of light and deep out-of-focus water ---------- */
const VOID = /* glsl */ `
uniform float uTime,uGlow,uDust;uniform vec2 uGlowPos;uniform vec3 uGlowCol;varying vec2 vUv;
void main(){
  vec2 p=(vUv-.5)*vec2(.5625,1.);
  vec3 c=mix(vec3(.0024,.0014,.0007),NAVY*.42,smoothstep(-.6,.6,p.y+.12*sin(p.x*3.)));
  float g=length((p-uGlowPos)*vec2(1.,.82));
  c+=uGlowCol*uGlow*(.24*exp(-g*g*15.)+.055*exp(-g*3.6));
  c+=DEEP*.13*fbm2(p*3.+vec2(uTime*.03,-uTime*.02))*uGlow;
  for(int k=0;k<3;k++){float sc=3.+float(k)*2.6;vec2 q=p*sc+vec2(float(k)*7.3+uTime*.04*float(k+1),-uTime*.07);
    vec2 id=floor(q),f=fract(q)-.5;float h=h21(id+float(k)*17.);
    vec2 o=(vec2(h21(id+3.1),h21(id+9.7))-.5)*.5;float r=.05+.16*h21(id+5.5);
    float b=smoothstep(r,r*.82,length(f-o));float ring=smoothstep(r*.68,r*.98,length(f-o));
    c+=mix(ICE,GOLD,step(.80,h21(id+2.2)))*b*(.35+.65*ring)*step(.70,h)*.028*uDust*(.6+.4*sin(uTime*.7+h*40.));}
  c+=(h21(gl_FragCoord.xy)-.5)*.0012;
  gl_FragColor=vec4(max(c,0.),1.);
}`;

/* Disc blur used as the photographic lens blur of any background plate. */
const BLUR = /* glsl */ `
uniform sampler2D uTex;uniform float uR;uniform vec2 uRes;varying vec2 vUv;
void main(){
  if(uR<.5){gl_FragColor=vec4(textureLod(uTex,vUv,0.).rgb,1.);return;}
  vec3 s=vec3(0);float w=0.,lod=max(log2(uR/3.2),0.);
  for(int i=0;i<40;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/40.);
    vec3 c=textureLod(uTex,vUv+vec2(cos(a),sin(a))*q*uR/uRes,lod).rgb;
    float k=1.+3.*max(max(c.r,c.g),c.b);s+=c*k;w+=k;}
  gl_FragColor=vec4(s/w,1.);
}`;

/* Scene 3 plates: phone, monitor, skyline */
const PLATES = /* glsl */ `
uniform sampler2D uP0,uP1,uP2;uniform vec3 uMix;uniform vec3 uScale;uniform float uTime;varying vec2 vUv;
vec2 z(float s,vec2 c){return (vUv-c)/s+c;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
void main(){
  vec2 c=vec2(.5,.60);
  vec3 o=vec3(0);
  if(uMix.x>0.)o+=lin(texture2D(uP0,z(uScale.x,c)).rgb)*uMix.x;
  if(uMix.y>0.)o+=lin(texture2D(uP1,z(uScale.y,c)).rgb)*uMix.y;
  if(uMix.z>0.){vec2 u=z(uScale.z,c);float hz=.5156;
    if(u.y<hz){float d=(hz-u.y);u.x+=sin(u.y*520.+uTime*2.3)*.0045*smoothstep(0.,.12,d)+(n2(vec2(u.x*30.,u.y*240.-uTime*1.4))-.5)*.02*smoothstep(0.,.2,d);}
    o+=lin(texture2D(uP2,clamp(u,0.,1.)).rgb)*uMix.z;}
  // brand grade: every blue in the plates becomes black, bronze, gold or ivory; warm tones stay
  float l=dot(o,vec3(.24,.62,.14)),bl=smoothstep(-.10,.22,(o.b-o.r)/max(max(o.b,o.r),1e-4));
  o=mix(o*vec3(1.05,.93,.72),l*mix(vec3(1.62,.88,.30),vec3(1.04,1.,.90),smoothstep(.12,.62,l)),bl);
  o*=mix(.10,1.,smoothstep(.37,.50,vUv.y+.09*step(.5,uMix.z)));
  gl_FragColor=vec4(o*1.35,1.);
}`;

/* ---------- Water: molecules and droplets ---------- */
const DROP_VERT = /* glsl */ `
attribute vec3 tint;varying vec3 vN,vW,vT;
void main(){vT=tint;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;
  vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const DROP_FRAG = /* glsl */ `
uniform sampler2D uBg;uniform vec2 uRes;uniform float uAlpha,uGain;varying vec3 vN,vW,vT;
void main(){
  vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float ndv=clamp(dot(N,V),0.,1.);
  vec3 nv=mat3(viewMatrix)*N;vec2 uv=gl_FragCoord.xy/uRes;
  vec3 c=textureLod(uBg,clamp(uv-nv.xy*vec2(.10,.056),.01,.99),1.).rgb*(.55+.75*ndv)*mix(vec3(1),vT,.45);
  float F=.03+.97*pow(1.-ndv,4.);
  c+=studio(reflect(-V,N))*F*1.05*uGain;
  c+=vT*(.05*pow(1.-ndv,2.)+.012)*uGain;
  c+=CRYSTAL*pow(clamp(dot(reflect(-V,N),normalize(vec3(-.5,.65,.6))),0.,1.),90.)*2.4*uGain;
  c+=vT*pow(clamp(-nv.y*.6-nv.x*-.4,0.,1.),3.)*.16*uGain;
  gl_FragColor=vec4(c,uAlpha);
}`;

/* Generic soft light points */
const PT_VERT = /* glsl */ `
attribute vec4 aData;attribute vec3 aCol;uniform float uSize,uPix;varying vec3 vC;varying float vA;
void main(){vC=aCol;vA=aData.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
  gl_PointSize=clamp(uSize*aData.x*uPix/-m.z,1.,90.);}`;
const PT_FRAG = /* glsl */ `
uniform float uAlpha,uSoft;varying vec3 vC;varying float vA;
void main(){float d=length(gl_PointCoord-.5)*2.;float k=mix(smoothstep(1.,.75,d)*(.55+.45*smoothstep(.4,.9,d)),exp(-d*d*4.5),uSoft);
  gl_FragColor=vec4(vC*k*vA*uAlpha*step(d,1.),1.);}`;

/* ---------- Corneal topography ---------- */
const TOPO_VERT = /* glsl */ `varying vec3 vO,vW,vN;attribute float aK;varying float vK;
void main(){vK=aK;vO=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const TOPO_FRAG = /* glsl */ `
uniform float uAlpha,uGrow,uTime,uDim;varying vec3 vO,vW,vN;varying float vK;
vec3 ramp(float k){
  vec3 c=mix(vec3(.030,.016,.006),vec3(.21,.105,.026),smoothstep(0.,.28,k));
  c=mix(c,vec3(.80,.47,.12),smoothstep(.25,.48,k));c=mix(c,vec3(.97,.90,.76),smoothstep(.45,.64,k));
  c=mix(c,vec3(.95,.44,.09),smoothstep(.62,.82,k));return mix(c,vec3(.46,.10,.02),smoothstep(.84,1.02,k));}
void main(){
  float r=length(vO.xy),a=atan(vO.y,vO.x);if(r>uGrow)discard;
  vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float ndv=clamp(dot(N,V),0.,1.);
  float ks=vK*14.,f=fract(ks),q=(floor(ks)+.5)/14.;
  float line=1.-smoothstep(.6,1.7,min(f,1.-f)/fwidth(ks));
  float gr=abs(fract(r*16.)-.5)/fwidth(r*16.),ga=abs(fract(a*48./6.2832)-.5)/fwidth(a*48./6.2832);
  float grid=max(1.-smoothstep(.3,1.3,gr),(1.-smoothstep(.3,1.3,ga))*smoothstep(.06,.2,r));
  vec3 L=normalize(vec3(-.5,.6,.6));
  vec3 c=ramp(mix(q,vK,.45))*(.22+.72*max(dot(N,L),0.));
  c+=CRYSTAL*line*.16+ICE*grid*.07;
  c+=studio(reflect(-V,N))*(.03+.9*pow(1.-ndv,5.))*.8;
  c+=GOLD*2.*exp(-pow((r-uGrow)*50.,2.));
  c*=uDim*smoothstep(1.0,.90,r/.98);
  gl_FragColor=vec4(c,uAlpha*smoothstep(1.0,.90,r/.98));
}`;

/* ---------- Scene 5: sagittal section of a growing eye, with traced rays ---------- */
const SECTION = /* glsl */ `
uniform float uTime,uE,uGhost,uGhostA,uLensX,uLensA,uFocus,uPeri,uRays,uIn,uS;varying vec2 vUv;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float globe(vec2 p,float e){p.x=p.x>0.?p.x/(1.+e):p.x;return length(p)-1.;}
float globeD(vec2 p,float e){float d=globe(p,e);vec2 h=vec2(.002,0.);vec2 g=vec2(globe(p+h.xy,e)-d,globe(p+h.yx,e)-d)/h.x;return d/max(length(g),.3);}
float corneaX(float y,float off){float r=.65+off;return -.445-sqrt(max(r*r-y*y,0.));}
void main(){
  vec2 p=(vUv-vec2(.5,.632))*vec2(3.10,5.511);
  float persp=1.+p.y*.035+p.x*.03;p*=persp;p=rot(.05*sin(uTime*.35)+.03)*p;p/=uS;
  vec2 pb=(vUv-.5)*vec2(.5625,1.);
  vec3 c=mix(vec3(.0042,.0025,.0012),NAVY*.40,vUv.y)+DEEP*.22*exp(-dot(p,p)*.42);
  float px=fwidth(p.x)*1.2;
  float d=globeD(p,uE);
  vec2 cp=p-vec2(-.445,0.);float dc=length(cp)-.65;
  float inCor=smoothstep(.49,.47,abs(p.y))*step(p.x,-.70);
  float inside=smoothstep(px,-px,d);
  // vitreous bowl: we look into the far half of the globe, retina and vessels lit from the left
  vec2 q=vec2(p.x>0.?p.x/(1.+uE):p.x,p.y);float rr=length(q),z=sqrt(max(1.-rr*rr,0.));
  vec3 n=normalize(vec3(-q,.55*z+.12));
  float lit=max(dot(n,normalize(vec3(-.45,.35,.75))),0.);
  vec3 bowl=mix(vec3(.030,.018,.009),vec3(.13,.075,.050),smoothstep(-.35,1.,q.x))*(.22+1.05*lit);
  // retinal vessels branching from the optic disc
  vec2 od=vec2(.80,-.16);vec2 w=q-od;float wa=atan(w.y,-w.x),wr=length(w);float ves=0.;
  for(int i=0;i<6;i++){float fi=float(i);float ba=(fi-2.5)*.50;float bend=ba+sign(ba)*.45*wr+.16*sin(wr*7.+fi*2.3)+.06*sin(wr*19.+fi);
    ves=max(ves,exp(-pow((wa-bend)*wr/(.0085*(1.-.55*min(wr,1.))),2.)));
    float b2=bend+.32*smoothstep(.35,1.1,wr)*(mod(fi,2.)*2.-1.);ves=max(ves,.7*exp(-pow((wa-b2)*wr/.0052,2.))*step(.35,wr));}
  bowl=mix(bowl,vec3(.30,.080,.040)*(.3+lit),ves*.50*smoothstep(1.5,.2,wr)*smoothstep(1.,.86,rr)*smoothstep(.05,.10,wr)*smoothstep(-.6,.1,q.x));
  bowl+=GOLD*.16*exp(-wr*wr*150.);
  float body=max(inside*step(-.88,p.x),smoothstep(px,-px,dc)*step(p.x,-.80)*step(abs(p.y),.49));
  c=mix(c,bowl,body*uIn);
  c+=ICE*.05*smoothstep(px,-px,dc)*step(p.x,-.78)*uIn;
  // coats of the eye: retina, choroid, sclera
  float open_=1.-inCor*step(p.x,-.6)*step(abs(p.y),.478);
  float th=.055*(1.+.25*smoothstep(-.2,1.,p.x));
  float nx=dot(normalize(p),normalize(vec2(-.5,.85)));
  float scl=smoothstep(-px,px,d)*smoothstep(th+px,th-px,d)*open_;
  float bev=(d/th);vec3 sc=mix(vec3(.55,.51,.45),vec3(.92,.89,.83),.5+.5*nx)*(.42+.55*sin(clamp(bev,0.,1.)*PI));
  c=mix(c,sc*.80,scl*uIn);
  float cho=smoothstep(-.030-px,-.030+px,d)*smoothstep(px,-px,d)*open_;c=mix(c,vec3(.15,.045,.022),cho*uIn);
  float ret=exp(-pow((d+.036)/.0095,2.))*open_*smoothstep(-.62,-.45,p.x);c+=GOLD*ret*.52*uIn;
  // optic nerve
  {vec2 a=vec2(.93*(1.+uE),-.30),b=vec2(1.45+uE,-.56);float dn=seg(p,a,b)-.105;float m=smoothstep(px,-px,dn)*smoothstep(th*.5,th,d);
   vec2 dir=normalize(b-a);float v=dot(p-a,vec2(-dir.y,dir.x))/.105;vec3 nc=vec3(.62,.50,.34)*(.30+.7*sqrt(max(1.-v*v,0.)))*(.8+.2*sin(v*22.));
   c=mix(c,nc*.72,m*uIn*smoothstep(1.50+uE,1.25+uE,p.x));}
  // cornea
  {float t=.035;float m=smoothstep(t+px,t-px,abs(dc+t*.4))*step(p.x,-.795)*smoothstep(.50,.485,abs(p.y));
   float hl=pow(max(dot(normalize(cp),normalize(vec2(-.75,.66))),0.),26.);
   c=mix(c,vec3(.30,.20,.09),m*.55*uIn);c+=(ICE*.55+CRYSTAL*2.2*hl)*exp(-pow((dc)/.011,2.))*step(p.x,-.79)*step(abs(p.y),.495)*uIn;}
  // iris (cut edges) and ciliary body
  {float y=abs(p.y);float di=seg(vec2(p.x,y),vec2(-.775,.17),vec2(-.80,.44))-.022;c=mix(c,vec3(.34,.20,.08)*(.7+.6*n2(p*60.)),smoothstep(px,-px,di)*uIn);
   float cb=length((vec2(p.x,y)-vec2(-.70,.50))*vec2(1.,1.25))-.075;c=mix(c,vec3(.20,.085,.045),smoothstep(px,-px,cb)*inside*uIn);
   // zonules
   float zo=0.;for(int i=0;i<4;i++){zo+=exp(-pow(seg(vec2(p.x,y),vec2(-.70+float(i)*.018,.45),vec2(-.68+float(i)*.035,.345))/.0035,2.));}c+=ICE*zo*.16*uIn;}
  // crystalline lens
  {vec2 l=(p-vec2(-.615,0.))/vec2(p.x<-.615?.125:.165,.355);float dl=(length(l)-1.)*.14;float m=smoothstep(px,-px,dl);
   vec3 nl=normalize(vec3(l,sqrt(max(1.-dot(l,l),0.))));float f=pow(1.-nl.z,2.2);
   c=mix(c,c*.70+vec3(.17,.115,.050)+ICE*f*.36,m*uIn);
   c+=CRYSTAL*pow(max(dot(nl,normalize(vec3(-.55,.62,.56))),0.),60.)*.9*m*uIn;
   c+=ICE*exp(-pow((length(l)-.72)*26.,2.))*.07*m*uIn;}
  // rays: parallel light bent at the cornea, then at the lens, then to a focus
  {float acc=0.;vec3 rc=vec3(0);
   for(int i=0;i<7;i++){float k=float(i)-3.;float h=k*.108;
     float outerZ=step(1.5,abs(k));float F=mix(uFocus,uFocus-uPeri,outerZ);
     float x1=corneaX(h,.0),x2=-.615,y2=h*.80;float y;
     if(p.x<x1)y=h;else if(p.x<x2)y=mix(h,y2,(p.x-x1)/(x2-x1));else y=y2*(1.-(p.x-x2)/(F-x2));
     float sl=p.x<x2?0.:y2/(F-x2);float dy=abs(p.y-y)/sqrt(1.+sl*sl);
     float past=smoothstep(F-.01,F+.02,p.x);float stop=smoothstep(.985+uE,.955+uE,p.x);
     float I=(exp(-pow(dy/.0060,2.))+.16*exp(-dy/.030))*mix(1.,.30,past)*stop;
     float front=smoothstep(uRays,uRays-.25,p.x);
     float flow=.70+.50*pow(.5+.5*sin(p.x*9.-uTime*5.5),5.);
     vec3 col=mix(CRYSTAL,mix(CRYSTAL,GOLD,.75),outerZ*smoothstep(.02,.15,uPeri));
     rc+=col*I*front*flow*smoothstep(-1.75,-1.35,p.x*uS);}
   c+=rc*.62;
   float on=smoothstep(uFocus,uFocus+.2,uRays);
   vec2 f=p-vec2(uFocus,0.);c+=CRYSTAL*(.9*exp(-dot(f,f)*2600.)+.20*exp(-dot(f,f)*160.))*on;
   vec2 f2=p-vec2(uFocus-uPeri,0.);c+=GOLD*(.8*exp(-dot(f2,f2)*2600.)+.20*exp(-dot(f2,f2)*200.))*on*smoothstep(.03,.15,uPeri);}
  // how far the eye might have grown: a dashed champagne outline
  {float g=globeD(p,uGhost);float an=atan(p.y,p.x);float dash=smoothstep(.40,.46,abs(fract(an*13.)-.5)*2.);
   c+=GOLD*(exp(-pow((g-th)/.0075,2.))*dash*1.1+smoothstep(px,-px,g-th)*smoothstep(-px,px,d-th)*.055)*uGhostA*smoothstep(-.05,.35,p.x);}
  // the contact lens settling on the cornea
  {vec2 lp=p-vec2(uLensX,0.);float dd=length(lp-vec2(-.445,0.))-.655;float e=smoothstep(.62,.585,abs(lp.y));float t=mix(.030,.010,smoothstep(.2,.6,abs(lp.y)));
   float m=smoothstep(t+px,t-px,abs(dd-.030))*e*step(lp.x,-.55);
   float hl=pow(max(dot(normalize(lp-vec2(-.445,0.)),normalize(vec2(-.72,.70))),0.),40.);
   c=mix(c,c*.5+ICE*.26,m*uLensA);
   c+=(ICE*1.15+CRYSTAL*3.*hl)*exp(-pow((dd-.030-t)/.0065,2.))*e*step(lp.x,-.55)*uLensA;
   c+=GOLD*.9*m*uLensA*smoothstep(.02,.05,abs(lp.y)-.15)*smoothstep(.02,.0,abs(lp.y)-.37)*.45;}
  gl_FragColor=vec4(max(c,0.),1.);
}`;

/* ---------- Scene 8: the lens becomes a ring of champagne light ---------- */
const RING = /* glsl */ `
uniform float uTime,uR,uDraw,uAmp,uSpin;uniform vec2 uC;varying vec2 vUv;
void main(){
  vec2 p=(vUv-uC)*vec2(.5625,1.);float r=length(p),a=atan(p.y,p.x);
  vec3 c=mix(vec3(.0040,.0024,.0011),vec3(.0190,.0110,.0045),smoothstep(-.7,.5,p.y))+DEEP*.17*exp(-r*r*7.);
  float d=(r-uR);
  float ang=mod(a-uSpin,2.*PI)/(2.*PI);
  float drawn=smoothstep(uDraw,uDraw-.10,abs(fract(a/(2.*PI)+.25)-.5)*2.);
  float cs=.5+.5*cos(a-uSpin);float sweep=.95*pow(cs,9.)+.55*pow(1.-cs,14.);
  float core=exp(-pow(d/.00165,2.)),halo=exp(-abs(d)/.010),wide=exp(-abs(d)/.052);
  vec3 g=vec3(1.,.54,.17);
  c+=(g*core*(.55+2.6*sweep)+g*halo*(.08+.62*sweep)+GOLD*wide*(.022+.13*sweep))*drawn*uAmp;
  c+=ICE*exp(-pow((d+.012)/.0022,2.))*.10*drawn*uAmp;
  c+=ICE*.035*smoothstep(0.,-.12,d)*uAmp*(.5+.5*p.y/uR);
  // anamorphic glint riding the sweep
  vec2 gp=p-uR*vec2(cos(uSpin),sin(uSpin));
  c+=vec3(1.,.76,.44)*(exp(-abs(gp.y)*420.)*exp(-abs(gp.x)*13.)*.9+exp(-dot(gp,gp)*2600.)*2.)*drawn*uAmp;
  gl_FragColor=vec4(c,1.);
}`;

/* ---------- Compositing ---------- */
const COMP = /* glsl */ `
uniform sampler2D uA,uB;uniform float uK;uniform int uType;uniform vec2 uRes;varying vec2 vUv;
void main(){
  if(uK<=0.){gl_FragColor=texture2D(uA,vUv);return;}
  if(uK>=1.){gl_FragColor=texture2D(uB,vUv);return;}
  vec2 p=(vUv-vec2(.5,.58))*vec2(.5625,1.);vec3 c;
  if(uType==0){            // a lens opens onto the next scene, bending both at its rim
    float k=uK*uK*(3.-2.*uK);float R=k*.92+.0001,r=length(p);vec2 n=p/max(r,1e-4);
    float in_=smoothstep(R+.0015,R-.0015,r),e=smoothstep(R*.70,R,r);
    vec2 ob=n*e*e*e*.16*vec2(1.78,1.);
    vec3 b=vec3(texture2D(uB,vUv-ob*.9).r,texture2D(uB,vUv-ob).g,texture2D(uB,vUv-ob*1.1).b);
    vec2 oa=n*exp(-max(r-R,0.)*22.)*.028*vec2(1.78,1.);
    vec3 a=texture2D(uA,vUv-oa).rgb*(1.-.55*k);
    c=mix(a,b,in_);
    float an=atan(p.y,p.x);float hl=.25+1.3*pow(.5+.5*cos(an-2.2),6.)+.7*pow(.5+.5*cos(an+.9),10.);
    c+=(mix(CRYSTAL,ICE,.4)*exp(-pow((r-R)/.0022,2.))*hl+ICE*exp(-abs(r-R)/.012)*.10*hl)*(1.-k*.6);
  }else{                   // focus pull through a passing bar of light
    float bl=sin(uK*PI)*34.;vec3 a=vec3(0),b=vec3(0);
    for(int i=0;i<64;i++){float q=sqrt((float(i)+.5)/64.),t=float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*q*bl/uRes;
      a+=texture2D(uA,(vUv-.5)*(1.-.10*uK)+.5+o).rgb;b+=texture2D(uB,(vUv-.5)*(1.06-.06*uK)+.5+o).rgb;}
    float x=p.x+.32*p.y;float w=mix(-.75,.75,uK);
    c=mix(a,b,smoothstep(.16,-.16,x-w))/64.;
    c+=mix(CRYSTAL,GOLD,.45)*(exp(-pow((x-w)*7.,2.))*.10+exp(-pow((x-w)*60.,2.))*.12)*sin(uK*PI);
  }
  gl_FragColor=vec4(c,1.);
}`;
const BRIGHT = /* glsl */ `uniform sampler2D uTex;varying vec2 vUv;void main(){vec2 o=vec2(1.)/vec2(textureSize(uTex,0));vec3 s=vec3(0);
  for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){vec3 c=min(texture2D(uTex,vUv+vec2(x,y)*o).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(.45,1.4,l);}
  gl_FragColor=vec4(s*.25,1.);}`;
const DOWN = /* glsl */ `uniform sampler2D uTex;varying vec2 vUv;void main(){vec2 o=vec2(1.)/vec2(textureSize(uTex,0));
  vec3 s=texture2D(uTex,vUv).rgb*4.;s+=texture2D(uTex,vUv+o).rgb+texture2D(uTex,vUv-o).rgb+texture2D(uTex,vUv+vec2(o.x,-o.y)).rgb+texture2D(uTex,vUv+vec2(-o.x,o.y)).rgb;gl_FragColor=vec4(s/8.,1.);}`;
const UP = /* glsl */ `uniform sampler2D uTex,uAdd;varying vec2 vUv;void main(){vec2 o=vec2(1.)/vec2(textureSize(uTex,0));vec3 s=vec3(0);
  s+=texture2D(uTex,vUv+vec2(-2.*o.x,0.)).rgb+texture2D(uTex,vUv+vec2(2.*o.x,0.)).rgb+texture2D(uTex,vUv+vec2(0.,2.*o.y)).rgb+texture2D(uTex,vUv+vec2(0.,-2.*o.y)).rgb;
  s+=2.*(texture2D(uTex,vUv+o).rgb+texture2D(uTex,vUv-o).rgb+texture2D(uTex,vUv+vec2(o.x,-o.y)).rgb+texture2D(uTex,vUv+vec2(-o.x,o.y)).rgb);
  gl_FragColor=vec4(s/12.*.92+texture2D(uAdd,vUv).rgb,1.);}`;
const FINAL = /* glsl */ `
uniform sampler2D uTex,uBloom;uniform float uTime,uFade,uScrimLo,uScrimHi;varying vec2 vUv;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 q=vUv-.5;vec2 ca=q*dot(q,q)*.006;
  vec3 c=vec3(texture2D(uTex,vUv+ca).r,texture2D(uTex,vUv).g,texture2D(uTex,vUv-ca).b);
  c+=texture2D(uBloom,vUv).rgb*.105;
  c*=1.-.55*smoothstep(.35,.85,length(q*vec2(.72,1.)));
  c*=1.-uScrimLo*smoothstep(.46,.24,vUv.y);
  c*=1.-uScrimHi*smoothstep(.66,.84,vUv.y);
  c=mix(vec3(dot(c,vec3(.25,.60,.15))),c,1.02);
  c=aces(c*1.12*vec3(1.02,1.,.93));
  c=pow(c*vec3(1.,.985,.94),vec3(1./2.2));
  c+=(h21(gl_FragCoord.xy+fract(uTime*7.13)*371.)-.5)*.018*(1.-.5*c);
  gl_FragColor=vec4(c*uFade,1.);
}`;
