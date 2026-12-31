/* Level 3: one CHD1 target. 1 unit = 1 nm, 0.34 nm per base pair.
   A 96 bp stretch is drawn (shortened). Target region = nt 24..71, primers drawn 10 nt long.
   Every strand is {bot, a, b}: bot = false runs 5'->3' toward +x, bot = true runs 5'->3' toward -x; nt a..b exist.
   Copying a top strand [a,b] gives a new bottom strand [a,71]; copying a bottom strand [a,b] gives a new top strand [24,b]. */
(function(){
window.PCR=window.PCR||{scenes:{}};

/* ---------- number of double strands on screen: level 2 = soup (one diploid cell), level 3 = target (one molecule) ----------
   step 9: 2^n per starting molecule after cycle n, up to cycle 8. A molecule counts as two once its two strands have been completed (60% of the cycle). */
PCR.stage9=function(S){const cf=S.step>9?36:Math.max(3,S.cf||S.cycle||3);if(cf>=8)return{n:8,f:0};const n=Math.floor(cf+1e-6);return{n,f:Math.max(0,cf-n)}};
PCR.shown=function(level,S){if(S.step<9){const c=S.step<4?0:Math.max(1,S.cycle||1);return c?1<<(S.pe>.9?c:c-1):S.step>=2?1:0}
  const q=PCR.stage9(S);return(1<<(q.f>=.6?q.n+1:q.n))*(level===2?2:1)};

/* ---------- shared kit for large numbers of strands (used by target and soup) ----------
   One strand of a helix is stored unrolled once; the vertex shader winds it, melts it (fl 0 = helix, 1 = single strand),
   lets it wave, and cuts it to any stretch, so one instance = one strand and nothing is recomputed per nucleotide on the CPU.
   per instance: aR = first and last x that exist, first and last x that are paired; aS = helix seed, roll, single-strand seed, fl;
   aT = backbone colour, 2 * (own primer coloured) + glow */
PCR.strandKit=PCR.strandKit||(function(){
  const RISE=.34,TW=2*Math.PI/10.5,PHASE=146*Math.PI/180,RH=.86,TL=Math.hypot(RISE,RH*TW),TX=RISE/TL,TZ=RH*TW/TL;
  /* o: a,b nt range; mid = nt at x 0; bot; sides (2 = flat ribbon); step = nt per ring; rung = nt per base; box; r; back(i) and base(i) give colours; prim(i) = primer? */
  function geo(o){const pos=[],nor=[],colr=[],av=[],idx=[],r=o.r||.235,x=i=>(i-o.mid)*RISE,rings=[],n=o.b-o.a,m=Math.max(1,Math.round(n/o.step)),k=o.sides;
    const put=(p,q,c,cx,kind)=>{pos.push(...p);nor.push(...q);colr.push(...c);av.push(cx,kind);return pos.length/3-1};
    for(let j=0;j<=m;j++)rings.push([o.a+n*j/m,1]);if(k>2){rings.unshift([o.a,0]);rings.push([o.b,0])}
    let prev=null;rings.forEach(([i,on],j)=>{const ni=Math.round(i),p=o.prim&&o.prim(ni),c=p?o.primC:[1,1,1],ring=[];
      if(k===2)for(const e of[-1,1])ring.push(put([-TZ*e*r*2,0,TX*e*r*2],[0,1,0],c,x(i),p?1:0));
      else for(let q=0;q<k;q++){const a=2*Math.PI*q/k,ca=Math.cos(a),sa=Math.sin(a);ring.push(put([-TZ*sa*r*on,ca*r*on,TX*sa*r*on],on?[-TZ*sa,ca,TX*sa]:[j?TX:-TX,0,j?TZ:-TZ],c,x(i),p?1:0))}
      if(prev)for(let q=0;q<(k===2?1:k);q++){const a=prev[q],b=prev[(q+1)%k],d=ring[q],e=ring[(q+1)%k];idx.push(a,d,b,b,d,e)}prev=ring});
    const sg=o.bot?-1:1,dy=(Math.cos(PHASE)-1)*RH,dz=sg*Math.sin(PHASE)*RH,dl=Math.hypot(dy,dz),wy=dz/dl,wz=-dy/dl;
    for(let i=o.a+Math.floor((o.rung-1)/2);i<=o.b;i+=o.rung){const b=o.base(i),f=b.len,c=b.c,cx=x(i),ey=dy*f,ez=dz*f;
      if(o.box){const h=.085,w=.23,V=[[-h,-w],[h,-w],[h,w],[-h,w]],Ns=[[0,-1],[1,0],[0,1],[-1,0]];
        for(let q=0;q<4;q++){const A=V[q],B=V[(q+1)%4],N=[Ns[q][0],wy*Ns[q][1],wz*Ns[q][1]],v=(P,e)=>put([P[0],wy*P[1]+(e?ey:0),wz*P[1]+(e?ez:0)],N,c,cx,2),a=v(A,0),b2=v(B,0),d=v(A,1),e=v(B,1);idx.push(a,d,b2,b2,d,e)}}
      else{const h=.13*o.rung,N=[0,wy,wz],a=put([-h,0,0],N,c,cx,2),b2=put([h,0,0],N,c,cx,2),d=put([-h,ey,ez],N,c,cx,2),e=put([h,ey,ez],N,c,cx,2);idx.push(a,b2,d,b2,e,d)}}
    // turn every triangle to the side of its normals (measured along the wound strand)
    const at=(v,c)=>pos[v*3+c]+av[v*2]*[1,0,TZ/TX][c],e1=[0,0,0],e2=[0,0,0];for(let t=0;t<idx.length;t+=3){const[A,B,D]=[idx[t],idx[t+1],idx[t+2]];for(let c=0;c<3;c++){e1[c]=at(B,c)-at(A,c);e2[c]=at(D,c)-at(A,c)}
      let d=0;for(let c=0;c<3;c++)d+=(e1[(c+1)%3]*e2[(c+2)%3]-e1[(c+2)%3]*e2[(c+1)%3])*(nor[A*3+c]+nor[B*3+c]+nor[D*3+c]);if(d<0){idx[t+1]=D;idx[t+2]=B}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));g.setAttribute('aV',new THREE.Float32BufferAttribute(av,2));g.setIndex(idx);return g}
  const common=()=>({uT:{value:0},uAmp:{value:1},uThk:{value:1},uFade:{value:0},uTint:{value:0},uFlat:{value:0},uSep:{value:.8},uThin:{value:1},uReg:{value:new THREE.Vector2(-1e4,1e4)},uOrig:{value:0},uBg:{value:new THREE.Color('#212c34').convertSRGBToLinear()}});
  function material(u,bot){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.82,metalness:0,vertexColors:true,side:THREE.DoubleSide});
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,{uPh:{value:bot?PHASE:0},uTo:{value:bot?Math.PI:0}});
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec2 aV;attribute vec4 aR;attribute vec4 aS;attribute vec4 aT;uniform float uT,uAmp,uThk,uFade,uTint,uPh,uTo,uFlat,uSep,uThin,uOrig;uniform vec2 uReg;uniform vec3 uBg;
vec2 wv(float x,float s){return vec2(.62*sin(.42*x+s*2.4+.8*uT)+.75*sin(.17*x+s*1.3-.45*uT),.62*sin(.36*x+s*1.9+1.7-.7*uT)+.8*sin(.2*x+s*3.1+.5*uT));}`)
      .replace('#include <color_vertex>',`float kx=clamp(aV.x,aR.x,aR.y);float kin=1.-step(.0005,abs(aV.x-kx));float kd=max(aR.z-kx,kx-aR.w);
float kfl=max(aS.w,smoothstep(0.,1.36,kd));float kr=mod(aS.y+3.14159265,6.2831853)-3.14159265;float ka=mix(kx*${(TW/RISE).toFixed(6)}+kr+uPh,uTo,uFlat);float kw=ka-uTo;kw=mod(kw+3.14159265,6.2831853)-3.14159265;float kt=uTo+kw*(1.-kfl);
vec2 kc=vec2(cos(kt),sin(kt));float ki=kx/${RISE}+47.5;float kf=mix(1.,smoothstep(-1.5,8.,ki)*(1.-smoothstep(87.,96.5,ki)),uFade*(1.-uFlat));float kg=mod(aT.a,2.);
vec3 kb=aV.y<.5?aT.rgb:(aV.y<1.5?mix(aT.rgb,color,step(1.99,aT.a)*(1.-step(3.9,aT.a))):mix(color,aT.rgb,uTint));vColor=mix(uBg,kb*(1.+kg*.7)+vec3(.10,.09,.06)*kg,smoothstep(0.,.8,kf));`)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal.x,kc.x*normal.y-kc.y*normal.z,kc.y*normal.y+kc.x*normal.z);')
      .replace('#include <begin_vertex>',`vec3 ko=position*kin*kf;float kz=uFlat>0.?kt:ka;if(aV.y<1.5)ko*=uThk*(1.+uOrig*step(3.9,aT.a))*mix(1.,mix(1.,uThin,uFlat),1.-step(uReg.x,kx)*step(kx,uReg.y));else ko*=1.-smoothstep(0.,.7,uFlat);vec2 kv=mix(.3*wv(kx,aS.x),wv(kx,aS.z),kfl)*uAmp*(1.-uFlat)+mix(${RH}*(1.-kfl),uSep,uFlat)*vec2(cos(kz),sin(kz));
vec3 transformed=vec3(kx+ko.x,kv.x+kc.x*ko.y-kc.y*ko.z,kv.y+kc.y*ko.y+kc.x*ko.z);`);
      s.fragmentShader='uniform float uFlat;\n'+s.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,diffuseColor.rgb*.95,uFlat);\n#include <tonemapping_fragment>')};
    m.customProgramCacheKey=()=>'pcrStrand';return m}
  function mesh(g,m,cap,group){const o=new THREE.InstancedMesh(g,m,cap);['aR','aS','aT'].forEach(k=>g.setAttribute(k,o[k]=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage)));
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.frustumCulled=false;o.count=0;o.visible=false;o.tris=g.index.count/3;group.add(o);return o}
  const push=(o,r0,r1,p0,p1,s0,roll,s1,fl,c,flag)=>{const i=o.count*4,R=o.aR.array,Z=o.aS.array,T=o.aT.array;R[i]=r0;R[i+1]=r1;R[i+2]=p0;R[i+3]=p1;Z[i]=s0;Z[i+1]=roll;Z[i+2]=s1;Z[i+3]=fl;T[i]=c[0];T[i+1]=c[1];T[i+2]=c[2];T[i+3]=flag;return o.count++};
  const done=o=>{o.visible=o.count>0;if(o.visible)for(const a of[o.instanceMatrix,o.aR,o.aS,o.aT]){a.updateRange.count=o.count*a.itemSize;a.needsUpdate=true}};
  /* straight round bars, nearly unlit. per instance: aB = first x, last x, radius, round ends (1 = first, 2 = last, 3 = both); colour */
  function bars(cap,group,flat){const R=8,pos=[],nor=[],ae=[],idx=[],prof=[[-1,0,0],[-.75,.66,0],[0,1,0],[0,1,1],[.75,.66,1],[1,0,1]];
    prof.forEach(([x,q,e],j)=>{for(let i=0;i<R;i++){const a=2*Math.PI*(i+.5)/R,c=Math.cos(a),d=Math.sin(a);pos.push(x,c*q,d*q);nor.push(x,c*q,d*q);ae.push(e);if(j<5){const A=j*R+i,B=j*R+(i+1)%R;idx.push(A,A+R,B,B,A+R,B+R)}}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('aE',new THREE.Float32BufferAttribute(ae,1));g.setIndex(idx);
    const m=new THREE.MeshBasicMaterial({color:0xffffff});m.onBeforeCompile=s=>{s.uniforms.uDim={value:flat};
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aE;attribute vec4 aB;uniform float uDim;varying float vSh;')
        .replace('#include <begin_vertex>','float bf=aE<.5?mod(aB.w,2.):step(1.5,aB.w);vec3 transformed=vec3(mix(aB.x,aB.y,aE)+position.x*aB.z*bf,position.yz*aB.z);vec3 bn=normalize(mat3(instanceMatrix)*normal);vSh=mix(uDim,1.04,smoothstep(-.7,.6,dot(bn,vec3(-.2,.75,.63))));');
      s.fragmentShader='varying float vSh;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vSh;')};m.customProgramCacheKey=()=>'pcrBar';
    const o=new THREE.InstancedMesh(g,m,cap);g.setAttribute('aB',o.aB=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage));o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3).setUsage(THREE.DynamicDrawUsage);
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.frustumCulled=false;o.count=0;o.visible=false;group.add(o);return o}
  const bar=(o,a,b,q,ends,c)=>{const i=o.count,B=o.aB.array;B[i*4]=a;B[i*4+1]=b;B[i*4+2]=q;B[i*4+3]=ends;o.instanceColor.array.set(c,i*3);return o.count++};
  const barsDone=o=>{o.visible=o.count>0;if(o.visible)for(const a of[o.instanceMatrix,o.aB,o.instanceColor]){a.updateRange.count=o.count*a.itemSize;a.needsUpdate=true}};
  /* kinds after n cycles of one starting molecule: 0 exact, 1 longer on the left, 2 longer on the right, 3 holds the original top strand, 4 the original bottom strand */
  const NEXT=[[0,0],[0,1],[2,0],[3,1],[2,4]];
  const KIND=[[]];KIND[1]=[3,4];for(let n=2;n<=8;n++)KIND[n]=KIND[n-1].flatMap(k=>NEXT[k]);
  return{geo,common,material,mesh,push,done,bars,bar,barsDone,KIND,RISE,TW,PHASE,RH}})();
const N=96,TA=24,TB=71,PL=10,RISE=.34,TW=2*Math.PI/10.5,PHASE=146*Math.PI/180; // partner strand sits +146 deg across the minor groove
const RH=.86,XM=(N-1)/2,xOf=i=>(i-XM)*RISE,BG='#212c34',TAU=Math.PI*2;
const cl=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const lin=h=>{const c=new THREE.Color(h).convertSRGBToLinear();return[c.r,c.g,c.b]};
const mixc=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];

/* sequence: Z allele of chicken CHD1 around the two primer sites, shortened; primers show their real 3' ends */
const SEQ=('CATTGGAACTTGACTACATTCAGA'+'GTCTACGAGA'+'ACGTGGCAACAGAGTTCTGATTTTCTCT'+'CAAGCACTGG'+'ATCATTTCAATGCAGAACTTGTCA').slice(0,N);
const COMP={A:'T',T:'A',G:'C',C:'G'};
const pal=()=>{const o=lin('#9aabb2');return{bg:lin(BG),old:o,nw:lin('#3faba0'),nw2:lin('#5f8f9c'),F:lin('#e8a13c'),R:lin('#c95277'),gold:lin('#f0cf7a'),white:lin('#fffaf0'),goldM:mixc(lin('#3faba0'),lin('#f0cf7a'),.86),
  A:mixc(lin('#cf493b'),lin('#d8cdb8'),.22),T:mixc(lin('#eaba4a'),lin('#d8cdb8'),.22),G:mixc(lin('#7ba84f'),lin('#d8cdb8'),.22),C:mixc(lin('#4e84bb'),lin('#d8cdb8'),.22)}};
let C;

/* ---------- the exact bookkeeping of cycles 1..3 ---------- */
const CY=[null];
(function(){
  let id=1,mols=[{top:{bot:false,a:0,b:N-1,gen:0,seed:id++},bot:{bot:true,a:0,b:N-1,gen:0,seed:id++},seed:0}];
  for(let c=1;c<=3;c++){const out=[],olds=[],news=[];
    mols.forEach(m=>{[m.top,m.bot].forEach(o=>{
      const n=o.bot?{bot:false,a:TA,b:o.b}:{bot:true,a:o.a,b:TB};n.gen=c;n.seed=id++;
      olds.push(o);news.push(n);
      const mol=o.bot?{top:n,bot:o}:{top:o,bot:n};mol.seed=o.seed;
      mol.exact=[mol.top,mol.bot].every(s=>s.a===TA&&s.b===TB);out.push(mol)})});
    CY.push({inn:mols,olds,news,out});mols=out}
})();

/* ---------- layout ---------- */
function layout(n,asp){const land=asp>=.9,cols=land&&n>=4?2:1,rows=n/cols;
  const rs=n===1?0:land?(n===2?10:n===4?17:10.2):(n===2?17:n===4?13:7.8);
  const cx=cols===2?19.3:0;
  return{n,cols,rows,rs,cx,fitW:cols===2?77:(land?40:38.5),fitH:Math.max(land?22:30,rows*rs+(land?3:4)),
    H:Math.max(11,rows*rs-(n>2?1.2:0)+(n===2?2:0)),
    x:k=>cols===2?(k<rows?-cx:cx):0,y:k=>((rows-1)/2-(k%rows))*rs}}
const LC={};const lay=(n,asp)=>{const k=n+(asp>=.9?'l':'p');return LC[k]||(LC[k]=layout(n,asp))};

/* ---------- instanced drawing ---------- */
const CAP=2100;let segM,ballM,plateM,taqM,taqLo,planes=[],nSeg=0,nBall=0,nPlate=0;
const group=new THREE.Group();
function inst(geo,mat,cap){const m=new THREE.InstancedMesh(geo,mat,cap);m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.instanceColor.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.count=0;group.add(m);return m}
function seg(ax,ay,az,bx,by,bz,r,c){if(nSeg>=CAP)return;const m=segM.instanceMatrix.array,o=nSeg*16;
  let dx=bx-ax,dy=by-ay,dz=bz-az;const L=Math.hypot(dx,dy,dz)||1e-6,ux=dx/L,uy=dy/L,uz=dz/L;
  let px,py,pz;if(Math.abs(uy)<.9){px=-uz;py=0;pz=ux}else{px=0;py=uz;pz=-uy}
  const pl=Math.hypot(px,py,pz);px/=pl;py/=pl;pz/=pl;const qx=py*uz-pz*uy,qy=pz*ux-px*uz,qz=px*uy-py*ux;
  m[o]=px*r;m[o+1]=py*r;m[o+2]=pz*r;m[o+3]=0;m[o+4]=dx;m[o+5]=dy;m[o+6]=dz;m[o+7]=0;m[o+8]=qx*r;m[o+9]=qy*r;m[o+10]=qz*r;m[o+11]=0;
  m[o+12]=(ax+bx)/2;m[o+13]=(ay+by)/2;m[o+14]=(az+bz)/2;m[o+15]=1;segM.instanceColor.array.set(c,nSeg*3);nSeg++}
function ball(x,y,z,r,c){if(nBall>=CAP)return;const m=ballM.instanceMatrix.array,o=nBall*16;m.fill(0,o,o+16);m[o]=m[o+5]=m[o+10]=r;m[o+12]=x;m[o+13]=y;m[o+14]=z;m[o+15]=1;ballM.instanceColor.array.set(c,nBall*3);nBall++}
function plate(x,y,z,dx,dy,dz,w,h,c){if(nPlate>=CAP)return;const m=plateM.instanceMatrix.array,o=nPlate*16; // box from (x,y,z) along d; width w perpendicular to d and to the helix axis
  const L=Math.hypot(dx,dy,dz)||1e-6;let wx=0,wy=dz/L,wz=-dy/L;const wl=Math.hypot(wy,wz)||1;wy/=wl;wz/=wl;
  const hx=(dy*wz-dz*wy)/L,hy=(dz*wx-dx*wz)/L,hz=(dx*wy-dy*wx)/L;
  m[o]=hx*h;m[o+1]=hy*h;m[o+2]=hz*h;m[o+3]=0;m[o+4]=dx;m[o+5]=dy;m[o+6]=dz;m[o+7]=0;m[o+8]=wx*w;m[o+9]=wy*w;m[o+10]=wz*w;m[o+11]=0;m[o+12]=x;m[o+13]=y;m[o+14]=z;m[o+15]=1;
  plateM.instanceColor.array.set(c,nPlate*3);nPlate++}

/* per-strand work buffers */
const P=new Float32Array(N*3),D=new Float32Array(N*3),W=new Float32Array(N),K=Array.from({length:N},()=>[0,0,0]);
let T=0,THK=1;
const wavY=(x,s)=>.62*Math.sin(.42*x+s*2.4+.8*T)+.75*Math.sin(.17*x+s*1.3-.45*T);
const wavZ=(x,s)=>.62*Math.sin(.36*x+s*1.9+1.7-.7*T)+.8*Math.sin(.2*x+s*3.1+.5*T);
const roll=s=>s*1.7+.16*Math.sin(.5*T+s);
/* nt i of a strand on helix axis (cx,cy,cz) with seed sd: fills H = [x,y,z, toward-partner x,y,z] */
const H=[0,0,0,0,0,0];
function helix(i,isBot,cx,cy,cz,sd){const x=xOf(i),t=i*TW+roll(sd),a=isBot?t+PHASE:t,b=isBot?t:t+PHASE;
  const ay=cy+.3*wavY(x,sd),az=cz+.3*wavZ(x,sd),ca=Math.cos(a)*RH,sa=Math.sin(a)*RH;
  H[0]=cx+x;H[1]=ay+ca;H[2]=az+sa;H[3]=0;H[4]=Math.cos(b)*RH-ca;H[5]=Math.sin(b)*RH-sa}
const letter=(i,isBot)=>isBot?COMP[SEQ[i]]:SEQ[i];
const isPur=l=>l==='A'||l==='G';
/* draw nt a..b from the work buffers */
function emit(a,b,isBot){const r=.235*THK;for(let i=a;i<=b;i++){const w=W[i];if(w<.03)continue;const o=i*3,c=K[i];
  ball(P[o],P[o+1],P[o+2],r*w,c);
  if(i<b&&W[i+1]>.03)seg(P[o],P[o+1],P[o+2],P[o+3],P[o+4],P[o+5],r*Math.min(w,W[i+1]),c);
  const l=letter(i,isBot);plate(P[o],P[o+1],P[o+2],D[o]*w,D[o+1]*w,D[o+2]*w,.46*w*THK,.17*w*THK,w>.9?C[l]:mixc(C.bg,C[l],w*1.1))}}
function fade(i){return ss(-1.5,8,i)*ss(N+.5,N-9,i)}                       // drawn ends dissolve: the chromosome goes on
const shade=(f,c)=>f>=.8?c:mixc(C.bg,c,ss(0,.8,f));
function baseColor(s,prevTone){ // colour of the backbone, before primer sites and gold
  return s.gen===0?C.old:mixc(C.nw,C.nw2,prevTone)}
const inPrimer=(s,i)=>s.gen>0&&(s.bot?i>TB-PL:i<TA+PL&&i>=TA);
function tint(s,i,base,gold){let c=inPrimer(s,i)?(s.bot?C.R:C.F):base;if(gold>0&&!inPrimer(s,i))c=mixc(c,C.gold,.86*gold);return c}

/* ---------- state derived from S (shared by update, view, focus, labels) ---------- */
const Q={};
function derive(S){const c=Math.max(1,Math.min(3,S.cycle||1)),late=S.step>=9;
  let d=S.step<4?0:late?1:S.pd,a=S.step<5?0:late?1:S.pa,e=S.step<6?0:late?1:S.pe;
  if(S.step===4)d=cl((S.pd-.4)/.56);                                          // first melting: happens after the camera has arrived
  Q.c=late?3:c;Q.late=late;Q.d=d;Q.a=a;Q.e=e;
  Q.sh=ss(0,.45,d);Q.sep=ss(.5,1,d);                                         // move to new places, then part
  // growth in nucleotides (all enzymes run at the same speed). Cycle 1 starts slowly: the first bases are watched at level 4
  const g=c===1&&!late?.22*cl(e/.62)+.78*ss(0,1,cl((e-.58)/.34)):cl(e/.84);
  Q.g=cl(g)*(N-1-(TA+PL-1));
  Q.gEnd=c===1?.915:.84;
  const n=1<<Q.c;Q.l0=lay(n/2,S.aspect);Q.l1=lay(n,S.aspect);Q.f=late?1:ss(0,.42,d);if(late)derive9(S);return Q}
/* centre of old strand k (0..2n-1) in the current cycle */
const ctr=[0,0,0];
function centre(k){const m=k>>1,A=Q.l0,B=Q.l1,mx=(B.x(2*m)+B.x(2*m+1))/2,my=(B.y(2*m)+B.y(2*m+1))/2;
  ctr[0]=mix(mix(A.x(m),mx,Q.sh),B.x(k),Q.sep);ctr[1]=mix(mix(A.y(m),my,Q.sh),B.y(k),Q.sep);ctr[2]=0;return ctr}
const newLen=n=>n.b-n.a+1-PL;                                                  // nt to be added after the primer
const grown=n=>Math.min(newLen(n),Q.g);
const tipX=(n,g)=>n.bot?xOf(TB-PL+1-g):xOf(TA+PL-1+g);                          // x of the growing 3' end

/* ---------- step 9: every descendant of one molecule, 8 after cycle 3 to 256 after cycle 8, always in a countable grid ---------- */
const X0=xOf(0),X1=xOf(N-1),XA=xOf(TA),XB=xOf(TB);
/* what the two strands of each kind of molecule cover, and the stretch that is paired */
const KTOP=[[TA,TB],[TA,TB],[TA,N-1],[0,N-1],[TA,N-1]],KBOT=[[TA,TB],[0,TB],[TA,TB],[0,TB],[0,N-1]];
/* columns, rows, column pitch and row pitch (0 = worked out from the shape of the screen) for 8, 16 .. 256 molecules */
const GRID={l:[[2,4,38.6,10.2],[2,8,36,7.6],[4,8,28,0],[4,16,28,0],[8,16,28,0],[8,32,28,0]],p:[[1,8,0,7.8],[2,8,35,11],[2,16,35,0],[4,16,28,0],[4,32,28,0],[8,32,28,0]]};
const E9={n:3,f:0,o:'l',asp:1.7},GP={l:[],p:[]};                                                             // column and row of molecule k: each doubling splits columns or rows, so daughters stay neighbours
for(const o of'lp'){GRID[o].forEach(([c,w],q)=>{const m=8<<q,a=[];for(let k=0;k<m;k++){if(!q)a.push(o==='l'?[k>>2,k&3]:[0,k]);else{const P=GP[o][q-1][k>>1],wide=c>GRID[o][q-1][0];a.push(wide?[P[0]*2+(k&1),P[1]]:[P[0],P[1]*2+(k&1)])}}GP[o].push(a)})}
const rowsOf=q=>q+.7*Math.floor(q/8);                                           // a small gap after every eighth row, for counting
/* size of the grid after cycle n: W, H = what must fit on screen, d = bar thickness, sep = distance between the two bars of a molecule */
const DIM={l:[],p:[]};let dimAsp={l:0,p:0};
function dims(o,n){const asp=E9.asp;if(Math.abs(dimAsp[o]-asp)>.001){dimAsp[o]=asp;GRID[o].forEach(([c,w,pitch,rs],q)=>{const W=(c-1)*pitch+36,u=rowsOf(w-1)+1;
      const R=rs||Math.max(3.6,Math.min(11,(W/asp-7)/u)),a={c,r:w,pitch,rs:R,W:q?W-(q===1?.5:0):(o==='l'?77:38.5),H:q?u*R+(q>1?7:4):(o==='l'?43.8:66.4)};
      a.d=Math.min(.245*R,(o==='l'?.0125:.016)*Math.max(a.W,a.H*asp));a.sep=1.62*a.d;DIM[o][q]=a})}return DIM[o][n-3]}
const cellOf=(o,n,k,out)=>{const g=dims(o,n),c=GP[o][n-3][k];out[0]=(c[0]-(g.c-1)/2)*g.pitch;out[1]=(rowsOf(g.r-1)/2-rowsOf(c[1]))*g.rs;return out};
const G9=[];                                                                       // per cycle: seeds and generation of the strands of every molecule
const HERO={l:[],p:[]};                                                            // the gold molecule that focus and label follow: an exact one that ends near the middle
function build9(){const K=PCR.strandKit.KIND;G9[3]=CY[3].out.map(m=>({kind:0,seed:m.seed,st:m.top.seed,sb:m.bot.seed,gt:m.top.gen,gb:m.bot.gen}));
  for(let n=3;n<=8;n++){if(n>3)G9[n]=G9[n-1].flatMap((m,k)=>{const s1=(k*7.31+n*2.7)%23,s2=(k*3.77+n*5.1)%23;return[{seed:m.st,st:m.st,sb:s1,gt:m.gt,gb:n},{seed:m.sb,st:s2,sb:m.sb,gt:n,gb:m.gb}]});G9[n].forEach((m,k)=>m.kind=K[n][k])}
  for(const o of'lp'){E9.asp=o==='l'?1.7:.72;let b=1e9,q=0;const c=[0,0];for(let k=0;k<256;k++)if(K[3][k>>5]===0){cellOf(o,8,k,c);const d=Math.hypot(c[0]+4,(c[1]-2)*1.5);if(d<b){b=d;q=k}}for(let n=3;n<=8;n++)HERO[o][n]=q>>(8-n)}}
let S9=null,halo9,glowTone=0;
function init9(){const kit=PCR.strandKit,u=kit.common();u.uFade.value=1;
  const base=bot=>i=>{const l=letter(i,bot);return{c:C[l],len:isPur(l)?.56:.44}};
  const mk=(bot,a,b,sides,step,rung,box,cap)=>kit.mesh(kit.geo({a,b,mid:XM,bot,sides,step,rung,box,base:base(bot),prim:i=>bot?i>TB-PL&&i<=TB:i<TA+PL&&i>=TA,primC:bot?C.R:C.F}),mats[bot?1:0],cap,group);
  const mats=[kit.material(u,false),kit.material(u,true)];
  const two=(...q)=>[mk(false,...q),mk(true,...q)];
  S9={u,ex:[two(TA,TB,6,1,1,true,66),two(TA,TB,4,1.5,1,false,130),two(TA,TB,3,1.7,2,false,514)],long:[two(0,N-1,6,1,1,true,40),two(0,N-1,3,1.5,2,false,40)]};
  halo9=new THREE.InstancedMesh(halo[0].geometry,halo[0].material.clone(),256);halo9.frustumCulled=false;halo9.count=0;halo9.visible=false;halo9.renderOrder=-1;group.add(halo9);S9.bars=kit.bars(1120,group,.86);build9()}
const c0=[0,0],c1=[0,0],tone9=[0,0,0];
/* centre of daughter k (0..2N-1) at fraction f of the cycle after n; at f = 0 both daughters lie in the parent helix */
function pos9(o,n,k,f,out){if(n>=8||f===0)return cellOf(o,n,k>>1,out);if(n>3)return posBar(o,n,k,f,out);cellOf(o,n,k>>1,c0);cellOf(o,n+1,k,c1);const e=ss(.24,.95,f),off=Math.min(1.7,dims(o,n).rs*.36)*ss(.07,.28,f)*(1-ss(.7,1,e));
  out[0]=mix(c0[0],c1[0],e);out[1]=mix(c0[1],c1[1],e)+(k&1?-off:off);return out}
function strandTone(kind,gen,n){return kind===0?C.goldM:gen===0?C.old:C.nw2}
function lerp3(a,b,t){tone9[0]=mix(a[0],b[0],t);tone9[1]=mix(a[1],b[1],t);tone9[2]=mix(a[2],b[2],t);return tone9}
const pc=[0,0],stat={complete:0,partial:0,open:0};
function derive9(S){const q=PCR.stage9(S);E9.n=q.n;E9.f=q.f;E9.o=S.aspect>=.9?'l':'p';E9.asp=S.aspect;return E9}
const FLAT0=3.72,FLAT1=4.12;                                                       // the helix is wound off into two straight bars between these cycle numbers
/* the three moves of a cycle: strands part (and the grid makes room), new strands grow, daughters settle side by side */
const move1=f=>ss(.12,.37,f),move2=f=>ss(.355,.585,f),move3=f=>ss(.63,.92,f);
const b0=[0,0],b1=[0,0],b2=[0,0];
function posBar(o,n,k,f,out){const B=dims(o,n+1),wide=B.c>dims(o,n).c,m1=move1(f),m3=move3(f);cellOf(o,n,k>>1,b0);cellOf(o,n+1,k,b1);cellOf(o,n+1,k^1,b2);
  const mx=wide?(b1[0]+b2[0])/2:b1[0],my=wide?b1[1]+(k&1?-.26:.26)*B.rs:mix((b1[1]+b2[1])/2,b1[1],.86);
  out[0]=mix(mix(b0[0],mx,m1),b1[0],m3);out[1]=mix(mix(b0[1],my,m1),b1[1],m3);return out}
const settled=(gen,isLong)=>gen===0?C.white:isLong?C.old:C.gold;
function updateBars(S){const{n,f,o}=E9,kit=PCR.strandKit,M=S9.bars,par=G9[n],kids=n<8?G9[n+1]:null,N0=1<<n,A=dims(o,n),B=n<8?dims(o,n+1):A,go=n<8&&f>0;
  const m1=go?move1(f):0,m2=go?move2(f):0,m3=go?move3(f):0,pop=go?ss(.29,.36,f):0,wide=B.c>A.c,d=mix(mix(A.d,wide?Math.min(B.d,.165*B.rs):B.d,m1),B.d,m3),h=.81*d,rad=d/2;
  const L=xOf(TA-.5),R=xOf(TB+.5),over=24*RISE*mix(1,.6,ss(4.15,4.6,n+f)),pr=PL*RISE;M.count=0;stat.complete=stat.partial=stat.open=0;
  const put=(y,a,b,q,ends,c)=>{const i=kit.bar(M,a,b,q,ends,c),m=M.instanceMatrix.array,j=i*16;m.fill(0,j,j+16);m[j]=m[j+5]=m[j+10]=m[j+15]=1;m[j+12]=pc[0];m[j+13]=pc[1]+y};
  /* one strand: thick inside the target, thin line outside it, primer-coloured at its 5' end unless it is an original. g = how much of it exists */
  const strand=(bot,rg,gen,c,g,sc)=>{const y=bot?-h:h,q=rad*(gen===0?1.35:1)*sc,oL=rg[0]<TA?over:0,oR=rg[1]>TB?over:0,thin=q*(gen===0?.5:.34),full=R-L+(bot?oL:oR);
    let a=L,b=R,tl=oL,tr=oR;if(g<1){const len=pr+(full-pr)*g;if(bot){a=Math.max(L,R-len);tl=Math.max(0,len-(R-L));tr=0}else{b=Math.min(R,L+len);tr=Math.max(0,len-(R-L));tl=0}}
    const e=rad*.5;                                                                  // round ends stay inside the true length
    if(gen===0)put(y,a+e,b-e,q,3,c);
    else if(bot){put(y,b-pr,b-e,q,2,C.R);if(b-pr-a>.02)put(y,Math.min(a+e,b-pr),b-pr,q,1,c)}
    else{put(y,a+e,a+pr,q,1,C.F);if(b-a-pr>.02)put(y,a+pr,Math.max(b-e,a+pr),q,2,c)}
    if(tl>.05)put(y,L-tl,L+e,thin,1,c);if(tr>.05)put(y,R-e,R+tr,thin,2,c)};
  for(let k=0;k<2*N0;k++){const bot=(k&1)===1,P=par[k>>1],rg=(bot?KBOT:KTOP)[P.kind],gen=bot?P.gb:P.gt;pos9(o,n,k,go?f:0,pc);
    strand(bot,rg,gen,settled(gen,rg[1]-rg[0]>TB-TA),1,1);
    if(go&&pop>0){const nr=(bot?KTOP:KBOT)[kids[k].kind];strand(!bot,nr,n+1,lerp3(C.nw,settled(n+1,nr[1]-nr[0]>TB-TA),m3),m2,pop);if(m2>=1)stat.complete++;else stat.partial++}
    else if(go&&f>.12)stat.open++;else if(!bot)stat.complete++}
  kit.barsDone(M)}
function update9(S,taq){derive9(S);S9.bars.visible=false;S9.bars.count=0;if(E9.n+E9.f>=FLAT1){[...S9.ex,...S9.long].forEach(p=>p.forEach(m=>{m.visible=false;m.count=0}));halo9.visible=false;updateBars(S);return 0}
  const{n,o}=E9,f=n>3?0:E9.f,flat=ss(FLAT0,FLAT1,n+E9.f),white=ss(3.03,3.4,n+E9.f),D4=dims(o,4),kit=PCR.strandKit,par=G9[n],kids=n<8?G9[n+1]:null,N0=1<<n,run=f>0?2*N0:N0,lod=run<=32?0:run<=64?1:2,ex=S9.ex[lod],lg=S9.long[lod?1:0];
  const far=cl((n+f-3)/5);S9.u.uT.value=T;S9.u.uAmp.value=mix(1,.5,far);S9.u.uThk.value=mix(THK*mix(1,1.4,far),D4.d/2/.235,flat);S9.u.uFlat.value=flat;S9.u.uSep.value=.81*D4.d;S9.u.uThin.value=.34;S9.u.uReg.value.set(xOf(TA-.7),xOf(TB+.7));S9.u.uOrig.value=.35*white;
  [...S9.ex,...S9.long].forEach(p=>p.forEach(m=>m.count=0));stat.complete=stat.partial=stat.open=0;let nh=0,nt=0;
  const cool=n===3?ss(0,.14,f):1,fl0=ss(.06,.26,f);                                 // strands made in the last cycle lose their fresh colour as the next one starts
  const glow=ss(.58,.68,f)*(1-ss(.72,1,f))*.42;                                      // one soft pulse per cycle on finished copies
  const add=(m,k,r0,r1,p0,p1,s0,s1,fl,c,flag)=>{const i=kit.push(m,r0,r1,p0,p1,s0,roll(s0)+XM*TW,s1,fl,c,flag);const a=m.instanceMatrix.array,q=i*16;a.fill(0,q,q+16);a[q]=a[q+5]=a[q+10]=a[q+15]=1;a[q+12]=pc[0];a[q+13]=pc[1]};
  for(let k=0;k<2*N0;k++){const bot=(k&1)===1,P=par[k>>1],ch=kids?kids[k]:null,ot=bot?1:0;pos9(o,n,k,f,pc);
    const rg=(bot?KBOT:KTOP)[P.kind],pr=[Math.max(KTOP[P.kind][0],KBOT[P.kind][0]),Math.min(KTOP[P.kind][1],KBOT[P.kind][1])],gen=bot?P.gb:P.gt;
    const isL=rg[1]-rg[0]>TB-TA,late=(k*.618)%1*.04,g=ch?cl((f-.3-late)/.24):0;
    let c=strandTone(P.kind,gen,n);if(P.kind&&n===3&&gen===3&&cool<1)c=lerp3(C.nw,C.nw2,cool);
    const gold=ch&&ch.kind===0?ss(.58,.78,f):0;if(gold&&P.kind)c=lerp3(c,C.goldM,gold);
    if(gen===0)c=lerp3(C.old,C.white,white);if(flat>0)c=lerp3(c,settled(gen,isL),flat);
    const own=gen>0?2:4,fin=ch&&f>=.55?glow:0;
    if(g<=0){add((isL?lg:ex)[ot],k,xOf(rg[0]),xOf(rg[1]),xOf(pr[0]),xOf(pr[1]),P.seed,bot?P.sb:P.st,fl0,c,own);if(f>0)stat.open++;else if(!bot)stat.complete++}
    else{const nr=(bot?KTOP:KBOT)[ch.kind],len=(xOf(nr[1])-xOf(nr[0]))*g,a=bot?xOf(nr[0]):xOf(nr[1])-len,b=bot?xOf(nr[0])+len:xOf(nr[1]);
      add((isL?lg:ex)[ot],k,xOf(rg[0]),xOf(rg[1]),a,b,ch.seed,ch.seed,0,c,own+fin);
      const nl=nr[1]-nr[0]>TB-TA;let c2=ch.kind===0?lerp3(C.nw,C.goldM,gold):lerp3(C.nw,C.nw2,n===2?0:ss(.8,1,f));if(flat>0)c2=lerp3(c2,settled(n+1,nl),flat);
      add((nl?lg:ex)[1-ot],k,a,b,a,b,ch.seed,ch.seed,0,c2,2+fin);if(g>=1)stat.complete++;else stat.partial++}
    // soft halo behind gold ones
    const hk=ch?Math.max(P.kind===0?1-.0*f:0,gold):(P.kind===0?1:0);
    if(hk>0&&(f>.24||!bot)&&nh<256){const a=halo9.instanceMatrix.array,q=nh*16;a.fill(0,q,q+16);const s=mix(1,.8,far);a[q]=1;a[q+5]=s*hk;a[q+10]=a[q+15]=1;a[q+12]=pc[0];a[q+13]=pc[1];a[q+14]=-1.6;nh++}
    // Taq is still shown while 8 become 16
    if(taq&&n===3&&ch&&f>.2&&f<.74){const inn=ss(.21,.3,f),off=ss(.6,.73,f),nr=(bot?KTOP:KBOT)[ch.kind],len=(xOf(nr[1])-xOf(nr[0]))*g,dir=bot?1:-1,tx=(bot?xOf(nr[0]):xOf(nr[1]))+dir*Math.max(len,PL*RISE);
      VP.set(pc[0]+tx+dir*off*4,pc[1]-dir*((1-inn)*5+off*6),(1-inn)*11+off*7);EU.set((1-inn)*1.2*dir+off*.9,0,(bot?0:Math.PI)+(1-inn)*.8+off*.5);QT.setFromEuler(EU);VS.setScalar(Math.max(.001,ss(0,.25,inn)*(1-ss(.35,1,off))));taqLo.setMatrixAt(nt++,M4.compose(VP,QT,VS))}}
  halo9.count=nh;halo9.visible=nh>0;halo9.instanceMatrix.needsUpdate=true;halo9.material.opacity=mix(.2,.1,far)*(1+1.2*glow)*(1-flat);
  [...S9.ex,...S9.long].forEach(p=>p.forEach(kit.done));return nt}
const U=[0,0,0,0,0,0];
function single(s,i,x,cx,cy,cz){const an=(s.bot?Math.PI/2:-Math.PI/2)+.75*Math.sin(i*.33+s.seed+.3*T);
  U[0]=cx+x;U[1]=cy+wavY(x,s.seed);U[2]=cz+wavZ(x,s.seed);U[3]=.12*Math.sin(i*.8);U[4]=.86*Math.sin(an);U[5]=.86*Math.cos(an)}

/* melting: opens first at the ends and at a few seeds, then spreads */
const SEEDS=[14,43,58,84];
function openAt(i,lo,hi,d){let t=Math.min(.30+(i-lo)*.012,.34+(hi-i)*.012);for(let j=0;j<4;j++){const s=SEEDS[j];if(s>lo+6&&s<hi-6)t=Math.min(t,.12+j*.045+Math.abs(i-s)*.016)}return ss(t,t+.12,d)}

const M4=new THREE.Matrix4(),QT=new THREE.Quaternion(),VP=new THREE.Vector3(),VS=new THREE.Vector3(),EU=new THREE.Euler();
const free=[];let halo;
const scene=PCR.scenes.target={group,bg:BG,stat,
init(){C=pal();
  const std=o=>new THREE.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:.82,metalness:0},o));
  const cyl=new THREE.CylinderGeometry(1,1,1,8,1,true),sph=new THREE.SphereGeometry(1,9,6);
  const box=new THREE.BoxGeometry(1,1,1);box.translate(0,.5,0);
  segM=inst(cyl,std(),CAP);ballM=inst(sph,std(),CAP);plateM=inst(box,std({roughness:.9}),CAP);
  const tm=std({vertexColors:true,roughness:.88});
  const blob=()=>{const g=new THREE.IcosahedronGeometry(3.4,3),n=g.attributes.position.count,c=new Float32Array(n*3),k=lin('#8f7ca8');for(let i=0;i<n;i++)c.set(k,i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g};
  const real=!!PCR.taqGeometry;
  taqM=new THREE.InstancedMesh(real?PCR.taqGeometry(.1):blob(),tm,2);taqLo=new THREE.InstancedMesh(real?PCR.taqGeometry(.1,'low'):blob(),tm,16);
  [taqM,taqLo].forEach(m=>{m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;group.add(m)});
  // target region: a very faint band with two edge lines, one set per column
  const cream=new THREE.Color('#f4ecda').convertSRGBToLinear();
  for(let k=0;k<2;k++){const g=new THREE.Group(),w=(TB-TA+1)*RISE;
    const band=new THREE.Mesh(new THREE.PlaneGeometry(w,1),new THREE.MeshBasicMaterial({color:cream,transparent:true,opacity:.05,depthWrite:false}));band.position.set((xOf(TA)+xOf(TB))/2,0,-1.45);g.add(band);
    [xOf(TA-.5),xOf(TB+.5)].forEach(x=>{const l=new THREE.Mesh(new THREE.PlaneGeometry(.09,1),new THREE.MeshBasicMaterial({color:cream,transparent:true,opacity:.26,depthWrite:false}));l.position.set(x,0,-1.4);g.add(l)});
    planes.push(g);group.add(g)}
  // soft gold halo behind exact molecules
  const cv=document.createElement('canvas');cv.width=128;cv.height=32;const cx=cv.getContext('2d'),im=cx.createImageData(128,32);
  for(let y=0;y<32;y++)for(let x=0;x<128;x++){const dx=Math.max(0,Math.abs(x-63.5)-47)/16,dy=Math.abs(y-15.5)/16,r=Math.min(1,Math.hypot(dx,dy)),o=(y*128+x)*4;im.data[o]=im.data[o+1]=im.data[o+2]=255;im.data[o+3]=255*Math.pow(1-r,1.7)}
  cx.putImageData(im,0,0);halo=[];
  for(let k=0;k<8;k++){const h=new THREE.Mesh(new THREE.PlaneGeometry((TB-TA+1)*RISE*1.32,6),new THREE.MeshBasicMaterial({color:new THREE.Color('#f0cf7a').convertSRGBToLinear(),map:halo.tx||(halo.tx=new THREE.CanvasTexture(cv)),transparent:true,opacity:0,depthWrite:false}));h.visible=false;group.add(h);halo.push(h)}
  group.add(new THREE.HemisphereLight(new THREE.Color('#fff1dc').convertSRGBToLinear(),new THREE.Color('#51606b').convertSRGBToLinear(),.78));
  const k=new THREE.DirectionalLight(new THREE.Color('#fff4e2').convertSRGBToLinear(),.72);k.position.set(-9,16,18);group.add(k);
  // a few unbound primers drifting behind: they are always in large excess
  for(let i=0;i<10;i++)free.push({bot:i%2===1,u:((i*.618)%1)*2-1,v:i%3===0?((i*.755+.2)%1-.5)*.24:(i%3===1?1:-1)*(.78+.3*((i*.755+.2)%1)),z:-15-((i*.41)%1)*14,s:i*1.37});
  init9();
},
update(S){
  T=S.reduced?0:S.t;THK=S.aspect<.9?1.18:1;derive(S);nSeg=nBall=nPlate=0;
  const cy=CY[Q.c],cnt=cy.olds.length;let nt=0;const big=cnt<=2,TM=big?taqM:taqLo;taqM.visible=big;taqLo.visible=!big;
  halo.forEach(h=>h.visible=false);
  if(Q.late)nt=update9(S,true);
  else{[...S9.ex,...S9.long].forEach(p=>p.forEach(m=>m.visible=false));halo9.visible=false;S9.bars.visible=false}
  if(!Q.late)for(let k=0;k<cnt;k++){
    const old=cy.olds[k],nw=cy.news[k],mol=cy.inn[k>>1],par=old.bot?mol.top:mol.bot,lo=Math.max(old.a,par.a),hi=Math.min(old.b,par.b);
    const c=centre(k),cx=c[0],cyy=c[1],cz=0,exact=cy.out[k].exact&&Q.c>=3,gold=exact?ss(.86,1,Q.e):0;
    const delay=((k*5)%8)/8*.12,zipA=.3+delay,g=grown(nw);
    const tone=old.gen===Q.c-1?ss(0,.3,Q.d):1,baseO=baseColor(old,tone);
    // old strand
    for(let i=old.a;i<=old.b;i++){const x=xOf(i),q=i*3;
      let bo=0;if(Q.d<1){if(i>=lo&&i<=hi)bo=1-openAt(i,lo,hi,Q.d);else bo=(1-ss(0,4,i<lo?lo-i:i-hi))*(1-ss(.25,.45,Q.d))}
      let bn=0;const pi=old.bot?i-TA:TB-i;                                       // position counted from the primer's 5' end
      if(pi>=0&&pi<PL)bn=zip(pi,zipA);else if(pi>=PL)bn=Q.e>0?ss(-.5,1.5,g-(pi-PL)):0;
      if(pi<0&&pi>-4)bn=zip(0,zipA)*(1-ss(0,4,-pi))*.9;
      single(old,i,x,cx,cyy,cz);const om=(1-bo)*(1-Q.sep);U[1]=cyy+mix(U[1]-cyy,(U[1]-cyy)*.45+(old.bot?-1.25:1.25),1-Q.sep);
      const b=Math.max(bo,bn),pf=isPur(letter(i,old.bot))?.56:.44;helix(i,old.bot,cx,cyy,cz,bn>bo?old.seed:mol.seed);
      for(let j=0;j<3;j++){P[q+j]=mix(U[j],H[j],b);D[q+j]=mix(U[3+j],H[3+j]*pf,b)}
      const f=fade(i);W[i]=f;K[i]=shade(f,tint(old,i,baseO,gold))}
    emit(old.a,old.b,old.bot);
    // primer: tumbles in, then zips on from its 5' end
    if(Q.a>0){const ap=ss(.0,.34,Q.a-delay*.6),sc=ss(0,.13,Q.a-delay*.5),dir=nw.bot?-1:1,pc=nw.bot?TB-PL/2+.5:TA+PL/2-.5;
      const sy=(k%2?-1:1)*(S.aspect<.9?1:1.25),px=cx+xOf(pc)-dir*(1-ap)*6,py=cyy+sy*(2.1+(1-ap)*5.5),pz=cz+2.2+(1-ap)*9,ta=(1-ap)*2.4*dir*sy;
      freeAt[k][0]=px;freeAt[k][1]=py;freeAt[k][2]=pz;const lim=nw.bot?[TB-PL+1,TB]:[TA,TA+PL-1];
      for(let i=lim[0];i<=lim[1];i++){const pi=nw.bot?TB-i:i-TA,b=zip(pi,zipA),q=i*3,lx=(i-pc)*RISE*1.25,wy=.35*Math.sin(i*.9+k+T*.9),an=(nw.bot?1:-1)*Math.PI/2+.4*Math.sin(i*.6+k);
        const ca=Math.cos(ta),sa=Math.sin(ta);U[0]=px+lx*ca-wy*sa;U[1]=py+lx*sa+wy*ca;U[2]=pz+.35*Math.cos(i*.8+k);
        U[3]=-Math.sin(an)*sa*.86;U[4]=Math.sin(an)*ca*.86;U[5]=Math.cos(an)*.86;
        const pf=isPur(letter(i,nw.bot))?.56:.44;helix(i,nw.bot,cx,cyy,cz,old.seed);
        for(let j=0;j<3;j++){P[q+j]=mix(U[j],H[j],b);D[q+j]=mix(U[3+j],H[3+j]*pf,b)}
        W[i]=sc;K[i]=nw.bot?C.R:C.F}
      // the part made by Taq
      let a0=lim[0],b0=lim[1];
      if(Q.e>0&&g>0){const m=Math.ceil(g);for(let q=1;q<=m;q++){const i=nw.bot?lim[0]-q:lim[1]+q,w=Math.min(1,g-(q-1)),o=i*3;helix(i,nw.bot,cx,cyy,cz,old.seed);
          const pf=isPur(letter(i,nw.bot))?.56:.44,f=fade(i);for(let j=0;j<3;j++){P[o+j]=H[j];D[o+j]=H[3+j]*pf}
          W[i]=f*Math.max(.1,w);K[i]=shade(f,tint(nw,i,C.nw,gold))}
        if(nw.bot)a0=lim[0]-m;else b0=lim[1]+m}
      emit(a0,b0,nw.bot);
      if(gold>0){halo[k].visible=true;halo[k].material.opacity=.2*gold;halo[k].position.set(cx,cyy,-1.6)}
    }
    // Taq sits on the 3' end; template above, new strand below in its own frame; turned 180 deg about z when it runs to -x
    const inn=ss(.72+delay*.6,.98,Q.a),L=newLen(nw),done=Q.e>0?cl((Q.g-L)/Math.max(1,9)):0;
    const t1=Q.gEnd,off=g>=L?ss(0,1,L<60?cl((Q.g-L)/12):cl((Q.e-t1)/(.985-t1))):0;
    taqAt[k][3]=0;if(inn>0&&off<1){const dir=nw.bot?-1:1,run=off*(L>=60?6:4),far=1,sy=nw.bot?1:-1;
      VP.set(cx+tipX(nw,g)+dir*(run+RISE*.5)-dir*(1-inn)*2,cyy+.3*wavY(tipX(nw,g),old.seed)+sy*((1-inn)*5+off*6.5),cz+(1-inn)*11+off*7);
      EU.set((1-inn)*1.4*dir+far*off*.9,0,(nw.bot?Math.PI:0)+(1-inn)*.8+far*off*.5);QT.setFromEuler(EU);VS.setScalar(Math.max(.001,ss(0,.2,inn)*(1-ss(.35,1,off))));
      taqAt[k][0]=VP.x;taqAt[k][1]=VP.y;taqAt[k][2]=VP.z;taqAt[k][3]=VS.x;TM.setMatrixAt(nt++,M4.compose(VP,QT,VS))}
  }
  TM.count=nt;TM.instanceMatrix.needsUpdate=true;
  // unbound primers behind
  const vf=frame(),nf=Q.late?free.length*(1-ss(3.1,3.9,E9.n+E9.f)):free.length;
  for(let j=0;j<nf;j++){const f=free[j],hw=vf.w*.72,hh=vf.h*.72,x0=f.u*hw+1.2*Math.sin(.21*T+f.s),y0=f.v*hh+1.2*Math.cos(.17*T+f.s*2),an=f.s*2+.25*T*(j%2?1:-1),ca=Math.cos(an),sa=Math.sin(an);
    for(let i=0;i<PL;i++){const lx=(i-4.5)*.42,wy=.4*Math.sin(i*.8+f.s+.6*T),q=i*3;P[q]=x0+lx*ca-wy*sa;P[q+1]=y0+lx*sa+wy*ca;P[q+2]=f.z+lx*.5*Math.sin(f.s);D[q]=-sa*.8;D[q+1]=ca*.8;D[q+2]=.2;W[i]=.95;K[i]=mixc(f.bot?C.R:C.F,C.bg,.62+.16*(-15-f.z)/14)}
    emitDim(f.bot,cl(nf-j))}
  // region band
  planes.forEach((g,k)=>{const A=Q.l0,B=Q.l1,sx=k?1:-1,on=B.cols===2;g.visible=k===0||on;g.position.set(on?sx*mix(A.cx,B.cx,Q.sh):0,0,0);const gone=Q.late?1-ss(3.12,3.5,E9.n+E9.f):1;if(gone<=0)g.visible=false;
    const h=mix(A.H,B.H,Q.f);g.children.forEach((c,j)=>{c.scale.y=h;const half=on&&A.cols===1?mix(.5,1,Q.sh):1;c.material.opacity=(j?.3:.05)*half*gone})});
  segM.count=nSeg;ballM.count=nBall;plateM.count=nPlate;[segM,ballM,plateM].forEach(m=>{m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true});
},
view(S){derive(S);const f=frame(S.aspect);const q=Q.late?ss(3,4.1,E9.n+E9.f):0;return{target:[0,0,0],theta:.05*(1-q),phi:mix(1.44,Math.PI/2,q),fitW:f.w,fitH:f.h}},
focus(S){derive(S);if(Q.late)return hero(S).slice()
  const c=centre(0),nw=CY[Q.c].news[0],x=Q.e>0?tipX(nw,Math.min(grown(nw),newLen(nw)-10)):mix(Q.c>1?xOf(10):tipX(nw,0),tipX(nw,0),Q.sh);return[c[0]+x,c[1],0]},
labels(S){derive(S);T=S.reduced?0:S.t;const L=[],add=(id,p,prio)=>L.push({id,pos:p,show:true,prio:prio||1});
  const cy=CY[Q.c],exIdx=cy.out.findIndex(m=>m.exact);
  if(Q.late){const h=hero(S);add('t_exact',[h[0],h[1]+(E9.n+E9.f>=FLAT1?0:.8),.5]);
    pos9(E9.o,E9.n,0,E9.n>3&&E9.n+E9.f<FLAT1?0:E9.f,pc);const fl=E9.n>3?1:ss(FLAT0,FLAT1,3+E9.f),x=xOf(TB+9);add('t_orig',[pc[0]+x,pc[1]+(E9.n+E9.f<FLAT1?mix(.5*wavY(x,CY[3].out[0].top.seed),.81*dims(E9.o,4).d,fl):.7*dims(E9.o,E9.n).d),.3]);return L}
  // a point on the backbone of nt i: helix or single strand, whichever it is now
  const onHelix=(k,i,isBot)=>{const c=centre(k);helix(i,isBot,c[0],c[1],0,cy.olds[k].seed);return[H[0],H[1],H[2]]};
  const onEnd=(k,i)=>{const s=cy.olds[k],c=centre(k);single(s,i,xOf(i),c[0],c[1],0);return[U[0],c[1]+mix((U[1]-c[1])*.45*Q.d+(s.bot?-.9:.9),U[1]-c[1],Q.sep),U[2]]};
  if(Q.c===1){add('t_5a',onEnd(0,2));add('t_3a',onEnd(0,N-3));add('t_5b',onEnd(1,N-3));add('t_3b',onEnd(1,2));
    if(Q.a<.05)add('t_more',onEnd(0,N-6),2)}
  if(Q.a>.2){const at=(k,i)=>{const pi=cy.news[k].bot?TB-i:i-TA,b=zip(pi,.3+((k*5)%8)/8*.12),h=onHelix(k,i,cy.news[k].bot);if(b>.98)return h;const f=freeAt[k];return[mix(f[0],h[0],b),mix(f[1],h[1],b),mix(f[2],h[2],b)]};
    if(Q.e<.97||Q.c<3){add('t_primR',at(0,TB-4));add('t_primF',at(1,TA+4))}
    const kq=Q.c===1?1:cy.olds.length-1;if(taqAt[kq][3]>.95&&Q.a>.95)add('t_taq',[taqAt[kq][0],taqAt[kq][1]+(cy.news[kq].bot?1.5:-1.5),2.5]);
    const g0=grown(cy.news[0]);if(g0>14)add('t_new',onHelix(0,Math.round(TB-PL+1-g0*.5),true));
    if(Q.c===3&&exIdx>=0&&Q.e>.93){const p=centre(exIdx);add('t_exact',[p[0]+xOf((TA+TB)/2),p[1]+.8,.5])}}
  return L}
};
const freeAt=Array.from({length:8},()=>[0,0,0]),taqAt=Array.from({length:8},()=>[0,0,0,0]);
/* zip progress of primer nt pi (0 = 5' end) */
function zip(pi,t0){return ss(t0+pi*.022,t0+pi*.022+.16,Q.a)}
const hp=[0,0,0];function hero(S){const e=derive9(S),h=HERO[e.o];pos9(e.o,e.n,e.n<8?h[e.n+1]:h[8]*2,e.f,hp);hp[2]=0;return hp}
const FR={w:0,h:0};function frame(){if(Q.late){const a=dims(E9.o,E9.n),b=dims(E9.o,Math.min(8,E9.n+1)),t=E9.n===3?ss(.02,.8,E9.f):ss(.04,.34,E9.f);                 // the camera pulls back just before the grid opens, because the core follows it with a small delay
  FR.w=a.W*Math.pow(b.W/a.W,t);FR.h=a.H*Math.pow(b.H/a.H,t);return FR}
  const A=Q.l0,B=Q.l1,f=ss(0,1,Q.f);FR.w=mix(A.fitW,B.fitW,f);FR.h=mix(A.fitH,B.fitH,f);return FR}
function emitDim(isBot,q){const r=.2*q;for(let i=0;i<PL;i++){const o=i*3,c=K[i];ball(P[o],P[o+1],P[o+2],r,c);if(i<PL-1)seg(P[o],P[o+1],P[o+2],P[o+3],P[o+4],P[o+5],r,c);plate(P[o],P[o+1],P[o+2],D[o],D[o+1],D[o+2],.35*q,.15*q,mixc(c,C.bg,.35))}}
})();
