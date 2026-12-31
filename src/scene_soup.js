/* Level 2, steps 1-9: inside the reaction liquid. 1 unit = 1 nm.
   Small species are InstancedMeshes that drift; the long template is a rope of single nucleotides that can open.
   Crowding, copy numbers and lengths are schematic: at real concentrations this box would hold almost only water. */
(function(){
window.PCR=window.PCR||{scenes:{}};
const BG='#212c34',RISE=.34,TW=2*Math.PI/10.5,PHASE=146*Math.PI/180,RH=.86,TAU=Math.PI*2;
const cl=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const col=h=>new THREE.Color(h).convertSRGBToLinear(),lin=h=>{const c=col(h);return[c.r,c.g,c.b]};
const mixc=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};                  // fixed seed: same picture every time
const group=new THREE.Group();let C;
const std=o=>new THREE.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:.85,metalness:0},o));
const flat=o=>new THREE.MeshLambertMaterial(Object.assign({color:0xffffff},o));

/* ---------- small geometry helpers ---------- */
function paint(g,c){const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set(c,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
function round(r,detail){const g=detail<0?new THREE.OctahedronGeometry(r,0):new THREE.IcosahedronGeometry(r,detail),p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++)n.setXYZ(i,p.getX(i)/r,p.getY(i)/r,p.getZ(i)/r);return g}
function merge(list){let n=0;const L=list.map(g=>g.index?g.toNonIndexed():g);L.forEach(g=>n+=g.attributes.position.count);const o=new THREE.BufferGeometry();
  ['position','normal','color'].forEach(k=>{const a=new Float32Array(n*3);let q=0;L.forEach(g=>{a.set(g.attributes[k].array,q);q+=g.attributes[k].array.length});o.setAttribute(k,new THREE.BufferAttribute(a,3))});return o}
function stick(ax,ay,az,bx,by,bz,w,h,c){ // open four-sided bar, 8 triangles; w = across, h = along x
  const a=new THREE.Vector3(ax,ay,az),b=new THREE.Vector3(bx,by,bz),d=b.clone().sub(a),L=d.length();d.normalize();
  const g=new THREE.CylinderGeometry(.707,.707,1,4,1,true);g.rotateY(Math.PI/4);
  const z=new THREE.Vector3(1,0,0).cross(d).normalize(),x=new THREE.Vector3().crossVectors(d,z);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x.multiplyScalar(h),d.clone().multiplyScalar(L),z.multiplyScalar(w)).setPosition(a.add(b).multiplyScalar(.5)));return paint(g,c)}
class Pts extends THREE.Curve{constructor(f){super();this.f=f}getPoint(t,o){return this.f(t,o||new THREE.Vector3())}}
/* one strand of a stiff double helix, n bp long, centred, axis = x */
function strandGeo(n,second){const x0=-(n-1)/2*RISE,a0=second?PHASE:0,parts=[];
  parts.push(paint(new THREE.TubeGeometry(new Pts((t,o)=>{const i=t*(n-1),a=i*TW+a0;return o.set(x0+i*RISE,RH*Math.cos(a),RH*Math.sin(a))}),Math.round(n*1.15),.27,4),[1,1,1]));
  for(let i=0;i<n;i++){const a=i*TW+a0,b=i*TW+(second?0:PHASE),x=x0+i*RISE,y=RH*Math.cos(a),z=RH*Math.sin(a);
    parts.push(stick(x,y,z,x,mix(y,RH*Math.cos(b),.5),mix(z,RH*Math.sin(b),.5),.46,.17,[.86,.84,.74]))}
  return merge(parts)}
/* free primer: 21 nt, single stranded, softly curved, about 6 nm */
function primerGeo(seq,c){const n=seq.length,L=6.2,f=(t,o)=>o.set((t-.5)*L,.75*Math.sin(t*5.2+.4),.6*Math.cos(t*4.1));
  const parts=[paint(new THREE.TubeGeometry(new Pts(f),18,.32,5),c)],v=new THREE.Vector3();
  for(let i=0;i<n;i++){f(i/(n-1),v);const a=.5*Math.sin(i*.6);parts.push(stick(v.x,v.y,v.z,v.x+.02,v.y-.95*Math.cos(a),v.z+.95*Math.sin(a),.34,.16,mixc(C[seq[i]],c,.25)))}
  return merge(parts)}

/* ---------- drifting particles ---------- */
const V=new THREE.Vector3(),TV=new THREE.Vector3(),VS=new THREE.Vector3(),QA=new THREE.Quaternion(),QB=new THREE.Quaternion(),M=new THREE.Matrix4(),EU=new THREE.Euler();
let tau=0,T=0;                                                                     // tau = thermal clock, runs faster when hot
const big=[];                                                                       // places of the larger species, so that they do not start tangled
function mkHome(n,box,first,spread){const a=[];for(let i=0;i<n;i++){let b=null,bd=-1;
  for(let k=0;k<(spread&&!(i===0&&first)?14:1);k++){const p=[(rnd()*2-1)*box[0],(rnd()*2-1)*box[1],mix(box[2],box[3],rnd())];let d=1e9;if(spread)for(const q of big)d=Math.min(d,Math.hypot(p[0]-q[0],p[1]-q[1],(p[2]-q[2])*.5));if(d>bd){bd=d;b=p}}
  const h={x:b[0],y:b[1],z:b[2],a:rnd()*TAU,b:rnd()*TAU,c:rnd()*TAU,s:.7+rnd()*.7,d:rnd()};
  if(i===0&&first){h.x=first[0];h.y=first[1];h.z=first[2]}if(spread)big.push([h.x,h.y,h.z]);a.push(h)}return a}
/* smooth random-looking walk: slow drift + fast jitter, bounded around the home place */
function drift(h,amp,rotSp,out,q){const t=tau*h.s;
  out.set(h.x+amp*(Math.sin(.23*t+h.a)+.55*Math.sin(.61*t+h.b)+.16*Math.sin(2.9*t+h.c)),h.y+amp*(Math.sin(.27*t+h.b)+.55*Math.sin(.53*t+h.c)+.16*Math.sin(3.3*t+h.a)),h.z+amp*(Math.sin(.19*t+h.c)+.55*Math.sin(.47*t+h.a)));
  if(q){EU.set(h.a+rotSp*(.31*t+.6*Math.sin(.7*t+h.b)),h.b+rotSp*(.23*t+.6*Math.sin(.9*t+h.c)),h.c+rotSp*.8*Math.sin(.5*t+h.a));q.setFromEuler(EU)}return out}
function inst(geo,mat,n,colours){const m=new THREE.InstancedMesh(geo,mat,n);if(colours)m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.count=0;group.add(m);return m}
const F={};                                                                          // species: m meshes, h homes, seg = pipetting segment of step 1
function species(id,m,h,amp,rot,seg){F[id]={m,h,amp,rot,seg,lab:[0,0,0]}}
function arrive(S,k,h){if(S.step<1)return 0;if(S.step>1)return 1;return ss(.72+h.d*.12,.86+h.d*.12,S.p*6-k)}

/* ---------- long template: strand 0 = top (5'->3' along the path), 1 = bottom, 2 and 3 = the copies made on them ---------- */
const NT=520,CEN=NT>>1,PR=21,FS=CEN-62,RS=CEN+62,GROW=175,CAP=NT*3+200;               // F primer pairs with the bottom strand from FS on; R primer with the top strand from RS back
const PX=new Float32Array(NT*3),NX=new Float32Array(NT*3),BX=new Float32Array(NT*3),CX=new Float32Array(NT*3);
const A1=new Float32Array(NT*3),D1=new Float32Array(NT*3),A2=new Float32Array(NT*3),D2=new Float32Array(NT*3);let BASE=[],segM,plM,nS=0,nP=0;
function buildPath(){const f=(u,o)=>o.set(u*78,7*Math.sin(u*4.4+.35)+3*Math.sin(u*9+1),9*Math.cos(u*3.7-.3)-3+4*Math.sin(u*8));
  const v=new THREE.Vector3(),p0=f(-1.15,new THREE.Vector3()),dense=[];let acc=0;
  for(let i=0;i<=6000;i++){f(-1.15+2.3*i/6000,v);acc+=v.distanceTo(p0);p0.copy(v);dense.push([acc,v.x,v.y,v.z])}
  const start=acc/2-NT*RISE/2;let j=0;
  for(let i=0;i<NT;i++){const s=start+i*RISE;while(j<dense.length-2&&dense[j+1][0]<s)j++;const a=dense[j],b=dense[j+1],t=cl((s-a[0])/(b[0]-a[0]||1));for(let k=0;k<3;k++)PX[i*3+k]=mix(a[k+1],b[k+1],t)}
  const t=new THREE.Vector3(),n=new THREE.Vector3(0,1,0),b=new THREE.Vector3();                 // parallel transported frame, t x n = b
  for(let i=0;i<NT;i++){const a=Math.max(0,i-1),c=Math.min(NT-1,i+1);t.set(PX[c*3]-PX[a*3],PX[c*3+1]-PX[a*3+1],PX[c*3+2]-PX[a*3+2]).normalize();
    n.addScaledVector(t,-n.dot(t)).normalize();b.crossVectors(t,n);NX.set([n.x,n.y,n.z],i*3);BX.set([b.x,b.y,b.z],i*3)}}
function seg(A,o1,o2,r,c){if(nS>=CAP)return;const m=segM.instanceMatrix.array,o=nS*16;const dx=A[o2]-A[o1],dy=A[o2+1]-A[o1+1],dz=A[o2+2]-A[o1+2],L=Math.hypot(dx,dy,dz)||1e-6,ux=dx/L,uy=dy/L,uz=dz/L,e=1.16;
  let px,py,pz;if(Math.abs(uy)<.9){px=-uz;py=0;pz=ux}else{px=0;py=uz;pz=-uy}const pl=Math.hypot(px,py,pz);px/=pl;py/=pl;pz/=pl;
  m[o]=px*r;m[o+1]=py*r;m[o+2]=pz*r;m[o+3]=0;m[o+4]=dx*e;m[o+5]=dy*e;m[o+6]=dz*e;m[o+7]=0;m[o+8]=(py*uz-pz*uy)*r;m[o+9]=(pz*ux-px*uz)*r;m[o+10]=(px*uy-py*ux)*r;m[o+11]=0;
  m[o+12]=(A[o1]+A[o2])/2;m[o+13]=(A[o1+1]+A[o2+1])/2;m[o+14]=(A[o1+2]+A[o2+2])/2;m[o+15]=1;segM.instanceColor.array.set(c,nS*3);nS++}
function plate(A,D,o1,s,c){if(nP>=CAP)return;const m=plM.instanceMatrix.array,o=nP*16,dx=D[o1]*s,dy=D[o1+1]*s,dz=D[o1+2]*s,L=Math.hypot(dx,dy,dz)||1e-6;
  let wy=dz/L,wz=-dy/L;const wl=Math.hypot(wy,wz)||1;wy/=wl;wz/=wl;const w=.46*s,h=.18*s;
  m[o]=(dy*wz-dz*wy)/L*h;m[o+1]=-dx*wz/L*h;m[o+2]=dx*wy/L*h;m[o+3]=0;m[o+4]=dx;m[o+5]=dy;m[o+6]=dz;m[o+7]=0;m[o+8]=0;m[o+9]=wy*w;m[o+10]=wz*w;m[o+11]=0;
  m[o+12]=A[o1]+dx/2;m[o+13]=A[o1+1]+dy/2;m[o+14]=A[o1+2]+dz/2;m[o+15]=1;plM.instanceColor.array.set(c,nP*3);nP++}
/* place nt i of strand k into A,D. b = 1 helix, 0 single strand; off = displacement of the axis along y */
function place(i,k,b,off,A,D){const o=i*3,isB=k===1||k===2,a=i*TW+(isB?PHASE:0),p=i*TW+(isB?0:PHASE),ca=Math.cos(a)*RH,sa=Math.sin(a)*RH,cb=Math.cos(p)*RH,sb=Math.sin(p)*RH,id=k===0||k===2?0:1;
  const wy=(1-b)*(.7*Math.sin(i*.13+id*2+.5*T)+.9*Math.sin(i*.05+id*4-.3*T)),wz=(1-b)*.7*Math.cos(i*.11+id*3+.4*T),an=.6*Math.sin(i*.3+id);
  for(let j=0;j<3;j++){const n=NX[o+j],q=BX[o+j];A[o+j]=CX[o+j]+b*(n*ca+q*sa);D[o+j]=b*(n*(cb-ca)+q*(sb-sa))*.5}
  A[o+1]+=off+wy;A[o+2]+=wz;D[o+1]+=(1-b)*(isB?.95:-.95)*Math.cos(an);D[o+2]+=(1-b)*.95*Math.sin(an)}
const site=[0,0,0],tplMid=[0,0,0],tip=[[0,0,0],[0,0,0]],bind=[[0,0,0],[0,0,0]];
function meltAt(i,d){const t=Math.min(.16+Math.abs(i-CEN+30)*.0021,.2+Math.abs(i-CEN-85)*.0019,.24+Math.abs(i-CEN+150)*.0018,.5);return ss(t,t+.16,d)}

/* ---------- step 9: every descendant of the DNA of one cell (two chromosome copies): 16 after cycle 3 to 512 after cycle 8 ----------
   Each chromosome copy has its own family tree. The 256 last places of a tree are sorted into halves again and again,
   so the place of a molecule in an earlier cycle is the middle of the places of its descendants: clusters double and spread. */
const VW=94,V8=245,PW=52,P8=172;
const viewAt=(cf,asp)=>{const t=(Math.min(8,Math.max(3,cf))-3)/5,p=asp<.9;return p?[PW*Math.pow(P8/PW,t),66*Math.pow(232/66,t)]:[VW*Math.pow(V8/VW,t),54*Math.pow(143/54,t)]};
const TH=.12,PHI=1.46,HH=Math.tan(35/2*Math.PI/180),RX=Math.cos(TH),RZ=-Math.sin(TH),BKx=Math.sin(PHI)*Math.sin(TH),BKy=Math.cos(PHI),BKz=Math.sin(PHI)*Math.cos(TH),UPx=-Math.cos(PHI)*Math.sin(TH),UPy=Math.sin(PHI),UPz=-Math.cos(PHI)*Math.cos(TH);
/* place in the view: u, v = -1..1 across the picture, w = 0 far .. 1 near */
function spot(cf,asp,u,v,w,out,o){const f=viewAt(cf,asp),h=Math.max(f[1]/2,f[0]/2/asp),d=h/HH,z=mix(-.6,.22,w)*d,m=(d-z)/d,x=u*h*asp*m*.94,y=v*h*m*.9;out[o]=RX*x+UPx*y+BKx*z;out[o+1]=UPy*y+BKy*z;out[o+2]=RZ*x+UPz*y+BKz*z}
const UVW=[[],[]],HOME=[],QN=[],SEED=[];let aspNow=0,S9=null,hazeM,hazeAsp=0;const hero=[0,0],heroAt=[[0,0,0],[0,0,0]];
function buildTree(){const pts=[];for(let i=0;i<512;i++){let b=null,bd=-1;for(let k=0;k<12;k++){const q=[rnd()*2-1,rnd()*2-1,rnd()];let d=1e9;for(const p of pts)d=Math.min(d,Math.hypot((p[0]-q[0])*1.7,p[1]-q[1],(p[2]-q[2])*2.2));if(d>bd){bd=d;b=q}}pts.push(b)}
  const split=(a,leaf)=>{if(a.length<=leaf)return a;let ax=0,br=-1;for(let k=0;k<3;k++){const v=a.map(p=>p[k]),e=(Math.max(...v)-Math.min(...v))*[1.7,1,2.2][k];if(e>br){br=e;ax=k}}a.sort((p,q)=>p[ax]-q[ax]);const h=a.length/2;return[...split(a.slice(0,h),leaf),...split(a.slice(h),leaf)]};
  const all=split(pts,2),two=[[],[]];for(let i=0;i<256;i++){const s=(i*7919>>3)&1;two[0].push(all[2*i+s]);two[1].push(all[2*i+1-s])}                 // neighbours go to different chromosomes, so both colours mix everywhere
  two.forEach((a,c)=>{UVW[c][8]=split(a,1);for(let n=7;n>=3;n--)UVW[c][n]=Array.from({length:1<<n},(_,k)=>[0,1,2].map(j=>(UVW[c][n+1][2*k][j]+UVW[c][n+1][2*k+1][j])/2))});
  // let neighbours push each other apart, so that every generation fills the picture evenly
  for(let n=3;n<=8;n++){const A=[...UVW[0][n],...UVW[1][n]],m=A.length,G=[1.7,1,1.1],R=1.12*Math.cbrt(15/m),e=1+.2*(8-n)/5,Lm=mix(.8,1,(n-3)/5),T0=n===8?6:40;
    A.forEach((p,i)=>{p[2]=p[2]*2-1;for(let j=0;j<3;j++)p[j]=Math.max(-1,Math.min(1,p[j]*e))+(((i*[13,29,47][j])%17)/17-.5)*R*.3});
    for(let it=0;it<T0;it++)for(let i=0;i<m;i++)for(let k=i+1;k<m;k++){const a=A[i],b=A[k],x=(a[0]-b[0])*G[0];if(x>R||x<-R)continue;const y=a[1]-b[1];if(y>R||y<-R)continue;const z=(a[2]-b[2])*G[2],d=Math.hypot(x,y,z);if(d<R&&d>1e-5){const q=.22*(R-d)/d;a[0]+=x*q/G[0];b[0]-=x*q/G[0];a[1]+=y*q;b[1]-=y*q;a[2]+=z*q/G[2];b[2]-=z*q/G[2];for(let j=0;j<3;j++){a[j]=Math.max(-Lm,Math.min(Lm,a[j]));b[j]=Math.max(-Lm,Math.min(Lm,b[j]))}}}
    A.forEach(p=>p[2]=p[2]*.5+.5)}
  // directions: rods lie near the picture plane, so that their lengths can be compared; a daughter keeps roughly the direction of its parent
  const QV=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(RX,0,RZ),new THREE.Vector3(UPx,UPy,UPz),new THREE.Vector3(BKx,BKy,BKz))),AG=[];
  for(let n=3;n<=8;n++){const m=2<<n;AG[n]=[];HOME[n]=new Float32Array(m*3);QN[n]=[];SEED[n]=new Float32Array(m*3);for(let k=0;k<m;k++){const pa=n>3?AG[n-1][k>>1]:null,az=pa===null?rnd()*Math.PI:pa+(rnd()-.5)*1.3;AG[n].push(az);EU.set(rnd()*TAU,(rnd()-.5)*.5,az,'ZYX');QN[n].push(QV.clone().multiply(Q1.setFromEuler(EU)));EU.order='XYZ';for(let j=0;j<3;j++)SEED[n][k*3+j]=rnd()*TAU}}
  // the molecules that carry the labels: near the middle, in front
  const K=PCR.strandKit.KIND;for(let c=0;c<2;c++){let b=1e9;UVW[c][8].forEach((p,k)=>{const d=Math.hypot(p[0]-(c?.3:-.3),(p[1]-(c?.25:-.2))*1.2,(p[2]-.86)*1.6)+(K[8][k]?9:0);if(d<b){b=d;hero[c]=k}})}}
function homes(asp){if(Math.abs(asp-aspNow)<.002)return;aspNow=asp;for(let n=3;n<=8;n++){for(let c=0;c<2;c++)UVW[c][n].forEach((p,k)=>spot(n,asp,p[0],p[1],p[2],HOME[n],((c<<n)+k)*3))}}
function init9(){const kit=PCR.strandKit,u=kit.common(),mats=[kit.material(u,false),kit.material(u,true)],cr=lin('#c9c0a8'),base=()=>({c:cr,len:.5});u.uAmp.value=.5;u.uTint.value=.45;
  const two=(n,cap,sides,step,rung,box)=>[false,true].map(b=>kit.mesh(kit.geo({a:0,b:n-1,mid:(n-1)/2,bot:b,sides,step,rung,box,base,r:sides===2?.17:.25}),mats[b?1:0],cap,group));
  const lods=n=>[two(n,132,5,1.5,1,true),two(n,264,3,1.7,2,false),two(n,1030,2,1.5,3,false)];
  // the longer strands of long molecules stick out as a thin single-stranded tail
  const g=merge([paint(new THREE.TubeGeometry(new Pts((t,o)=>o.set(t*7.6,1.1*Math.sin(t*3.4)*t,.8*Math.sin(t*4.6)*t)),9,.3,4),C.old)]);
  S9={u,m:[lods(NZ),lods(NW)],tail:inst(g,std({vertexColors:true}),80)};
  S9.rods=kit.bars(1120,group,.74);
  hazeM=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide,depthWrite:false}));hazeM.frustumCulled=false;hazeM.visible=false;hazeM.renderOrder=-2;group.add(hazeM);buildTree()}
const HAZE=5200,hz=[];
function haze(asp,sex){const key=sex+Math.round(asp*20);if(key===hazeAsp)return;hazeAsp=key;const P=new Float32Array(HAZE*12),K=new Float32Array(HAZE*12),I=new Uint16Array(HAZE*6),h=viewAt(8,asp),hh=Math.max(h[1]/2,h[0]/2/asp),d=hh/HH,bg=C.bg;
  if(!hz.length)for(let i=0;i<HAZE;i++)hz.push([rnd()*2-1,rnd()*2-1,Math.pow(rnd(),.8),rnd()*Math.PI,rnd()]);
  hz.forEach((q,i)=>{const z=-mix(.8,2.9,q[2])*d,m=(d-z)/d,x=q[0]*hh*asp*m*1.12,y=q[1]*hh*m*1.12,W=sex==='ZW'&&i%2===1,L=(W?3.6:4.8)*(.6+.4*q[4]),wd=.62,ca=Math.cos(q[3]),sa=Math.sin(q[3]),c=mixc(W?C.W:C.Z,bg,mix(.76,.93,q[2]));
    [[-L,-wd],[L,-wd],[L,wd],[-L,wd]].forEach(([a,b],j)=>{const px=x+a*ca-b*sa,py=y+a*sa+b*ca,o=i*12+j*3;P[o]=RX*px+UPx*py+BKx*z;P[o+1]=UPy*py+BKy*z;P[o+2]=RZ*px+UPz*py+BKz*z;K.set(c,o)});
    const v=i*4;I.set([v,v+1,v+2,v,v+2,v+3],i*6)});
  const g=hazeM.geometry;g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(K,3));g.setIndex(new THREE.BufferAttribute(I,1))}
const DR=[0,0,0];function sway(n,k,amp){const S=SEED[n],o=k*3,a=S[o],b=S[o+1],c=S[o+2],t=tau*(.7+.1*a);DR[0]=amp*(Math.sin(.25*t+a)+.4*Math.sin(.83*t+b));DR[1]=amp*(Math.sin(.29*t+b)+.4*Math.sin(.77*t+c));DR[2]=amp*Math.sin(.21*t+c)}
const Q1=new THREE.Quaternion(),Q2=new THREE.Quaternion(),AX=new THREE.Vector3(),stat={complete:0,partial:0,open:0};
function clear9(){S9.m.forEach(p=>p.forEach(l=>l.forEach(m=>m.visible=false)));S9.tail.visible=hazeM.visible=S9.rods.visible=false}
const ROD0=3.72,ROD1=4.18;                                                         // the helix is wound off and closes into one plain rod between these cycle numbers
const rodR=(cf,asp)=>mix(1.15,asp<.9?1.7:1.35,cl((cf-4)/4)),VW3=new THREE.Vector3(BKx,BKy,BKz),PP=new THREE.Vector3();
/* one rod = one double strand. In a cycle it becomes two rods side by side, which then slide apart */
function updateRods(S,n,f,cf){const kit=PCR.strandKit,K=kit.KIND,M=S9.rods,N0=1<<n,n1=Math.min(8,n+1),amp=mix(1.6,3,(n-3)/5),rad=rodR(n+f,aspNow),go=n<8&&f>.2;still=1;M.count=0;stat.complete=stat.partial=stat.open=0;
  const e=ss(.52,1,f),side=ss(.2,.5,f)*1.32,tq=mix(.1,.34,ss(ROD1,ROD1+.12,cf)),fat=go?mix(.72,1,ss(.2,.5,f)):1;
  for(let c=0;c<2;c++){const W=S.sex==='ZW'&&c===1,col=W?C.W:C.Z,L=((W?NW:NZ)-1)/2*RISE*1.04;
    for(let k=0;k<(go?2*N0:N0);k++){const pk=go?k>>1:k,P=(c<<n)+pk,ch=(c<<n1)+k,kd=go?K[n1][k]:K[n][pk];
      sway(n,P,amp);let x=HOME[n][P*3]+DR[0],y=HOME[n][P*3+1]+DR[1],z=HOME[n][P*3+2]+DR[2];QA.copy(QN[n][P]);spin(n,P,QA);
      if(go){PP.set(1,0,0).applyQuaternion(QA).cross(VW3).normalize();
        sway(n1,ch,amp);x=mix(x,HOME[n1][ch*3]+DR[0],e);y=mix(y,HOME[n1][ch*3+1]+DR[1],e);z=mix(z,HOME[n1][ch*3+2]+DR[2],e);
        const o=(k&1?-1:1)*side*rad*(1-e);x+=PP.x*o;y+=PP.y*o;z+=PP.z*o;Q2.copy(QN[n1][ch]);spin(n1,ch,Q2);QA.slerp(Q2,e)}
      V.set(x,y,z);VS.set(1,1,1);M4.compose(V,QA,VS);
      const hk=n<8?hero[c]>>(go?7-n:8-n):hero[c];if(k===hk){heroAt[c][0]=x;heroAt[c][1]=y;heroAt[c][2]=z}
      const put=(a,b,q,ends,cc)=>M.setMatrixAt(kit.bar(M,a,b,q,ends,cc),M4),q=rad*fat;put(-L+q*.6,L-q*.6,q,3,col);
      if(kd!==0){if(kd!==2)put(-L-6.5,-L+1,tq,1,C.old);if(kd!==1)put(L-1,L+6.5,tq,2,C.old)}
      if(!go||f>=.6)stat.complete++;else stat.partial++}}
  kit.barsDone(M)}
const M4=new THREE.Matrix4();
function updateHaze(S,cf){const h=cl((cf-8)/20);hazeM.visible=h>0;if(h>0){haze(S.aspect,S.sex);hazeM.geometry.setDrawRange(0,6*Math.round(HAZE*Math.pow(h,1.3)));hazeM.position.set(3*Math.sin(.05*T),3*Math.sin(.07*T+1),0)}}
function update9(S){const q=PCR.stage9(S),kit=PCR.strandKit,K=kit.KIND,cf=S.cf||36;homes(S.aspect);updateHaze(S,cf);S9.rods.visible=false;S9.rods.count=0;
  if(q.n+q.f>=ROD1){S9.m.forEach(p=>p.forEach(l=>l.forEach(m=>{m.visible=false;m.count=0})));S9.tail.visible=false;return updateRods(S,q.n,q.f,cf)}
  const n=q.n,f=n>3?0:q.f,N0=1<<n,run=f>0?2*N0:N0,flat=ss(ROD0,ROD1,q.n+q.f);still=ss(ROD0,ROD1-.05,q.n+q.f);S9.u.uFlat.value=flat;S9.u.uSep.value=0;
  S9.u.uT.value=T;S9.u.uThk.value=mix(mix(1,1.25,cl((n+f-3)/5)),rodR(4,aspNow)/.25,flat);S9.m.forEach(p=>p.forEach(l=>l.forEach(m=>m.count=0)));let nt=0;stat.complete=stat.partial=stat.open=0;
  const lod=run<=32?0:run<=64?1:2,fl0=ss(.06,.26,f),e=ss(.26,1,f),part=1.7*ss(.07,.28,f)*(1-ss(.45,.85,f)),glow=ss(.58,.68,f)*(1-ss(.72,1,f))*.5,n1=Math.min(8,n+1),amp=mix(1.6,3,(n-3)/5);
  for(let c=0;c<2;c++){const W=S.sex==='ZW'&&c===1,ms=S9.m[W?1:0],tc=W?C.W:C.Z,L=((W?NW:NZ)-1)/2*RISE;
    for(let k=0;k<2*N0;k++){const pk=k>>1,bot=k&1,P=(c<<n)+pk,ch=n<8?(c<<n1)+k:P,ko=K[n][pk],kn=n<8?K[n1][k]:ko,late=(k*.618)%1*.04,g=f>0?cl((f-.3-late)/.24):0;
      const near=lod===2&&HOME[n1][ch*3+2]>(aspNow<.9?26:24)*(1+(n1-7)*.35)&&nearCount(ms[1][0]),set=ms[near?1:lod];
      sway(n,P,amp);let x=HOME[n][P*3]+DR[0],y=HOME[n][P*3+1]+DR[1],z=HOME[n][P*3+2]+DR[2];QA.copy(QN[n][P]);spin(n,P,QA);
      if(f>0){sway(n1,ch,amp);x=mix(x,HOME[n1][ch*3]+DR[0],e);y=mix(y,HOME[n1][ch*3+1]+DR[1],e);z=mix(z,HOME[n1][ch*3+2]+DR[2],e);Q2.copy(QN[n1][ch]);spin(n1,ch,Q2);QA.slerp(Q2,e)}
      AX.set(0,(bot?-1:1)*part,0).applyQuaternion(QA);V.set(x+AX.x,y+AX.y,z+AX.z);VS.set(1,1,1);M.compose(V,QA,VS);
      if(n<8?k===hero[c]>>(7-n):!bot&&pk===hero[c]){heroAt[c][0]=V.x;heroAt[c][1]=V.y;heroAt[c][2]=V.z}
      const orig=(ko===3&&!bot)||(ko===4&&bot),co=orig?mixc(C.old,tc,flat):tc,cn=mixc(W?C.W2:C.Z2,tc,flat),sr=SEED[n1][ch*3],s0=SEED[n][P*3],s=bot?1:0,fin=f>=.55?glow:0;
      if(g<=0){const m=set[s];m.setMatrixAt(kit.push(m,-L,L,-L,L,s0,s0,sr,fl0,co,0),M);if(f>0)stat.open++;else if(!bot)stat.complete++}
      else{const m=set[s],m2=set[1-s],a=bot?-L:L-2*L*g,b=bot?-L+2*L*g:L;m.setMatrixAt(kit.push(m,-L,L,a,b,sr,sr,sr,0,co,fin),M);m2.setMatrixAt(kit.push(m2,a,b,a,b,sr,sr,sr,0,cn,fin),M);if(g>=1)stat.complete++;else stat.partial++}
      // tails: the longer strand itself, so it goes with the daughter that inherits it; its copy ends at the primer or at the template end
      const kd=f>0?kn:ko;if(kd&&(f>0||!bot))for(const side of kd===1?[-1]:kd===2?[1]:[-1,1]){if(nt>=80)break;QB.copy(QA);if(side<0)QB.multiply(FLIP);AX.set(side*L,0,0).applyQuaternion(QA).add(V);VS.set(1,mix(1,.3,flat),mix(1,.3,flat));S9.tail.setMatrixAt(nt++,M.compose(AX,QB,VS))}}}
  S9.m.forEach(p=>p.forEach(l=>l.forEach(kit.done)));S9.tail.count=nt;S9.tail.visible=nt>0;S9.tail.instanceMatrix.needsUpdate=true;}
const FLIP=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
const nearCount=m=>m.count<34;
let still=0;                                                                       // 1 = no rolling about the own axis (rods)
function spin(n,k,q){const S=SEED[n],o=k*3,t=tau*(.7+.1*S[o]);EU.set(.35*t*(k&1?1:-1)*(1-still),.1*Math.sin(.2*t+S[o+1]),.1*Math.sin(.17*t+S[o+2]));Q1.setFromEuler(EU);q.multiply(Q1)}

/* ---------- short products: two strand meshes each, so that they can part ---------- */
const NZ=55,NW=41,MAXP=6;let PH,pz=[],pw=[];                                          // 55 and 41 bp drawn, same ratio as 593 : 447

PCR.scenes.soup={group,bg:BG,fog:{color:BG,near:.86,far:1.72},stat,
init(){
  C={A:lin('#cf493b'),T:lin('#eaba4a'),G:lin('#7ba84f'),C:lin('#4e84bb'),F:lin('#e8a13c'),R:lin('#c95277'),old:lin('#9aabb2'),nw:lin('#3faba0'),nw2:lin('#5f8f9c'),Z:lin('#6fa8dc'),W:lin('#e58aa5'),ph:lin('#e18745'),cream:lin('#d9ccb2'),bg:lin(BG)};C.Z2=mixc(C.Z,[1,1,1],.2);C.W2=mixc(C.W,[1,1,1],.2);
  const B=[58,36,-62,24];
  species('water',[inst(round(.17,-1),flat({color:col('#9db9c6')}),420)],mkHome(420,[60,38,-60,34]),2.4,0,0);
  species('salt',[inst(round(.3,0),flat({}),84,true)],mkHome(84,B),2.2,0,1);
  {const a=lin('#c9b8dc'),b=lin('#e4dcc6');for(let i=0;i<84;i++)F.salt.m[0].instanceColor.array.set(i%2?a:b,i*3)}
  species('mg',[inst(round(.52,1),std({color:col('#9fd66b')}),30)],mkHome(30,B,[9,17,17]),2,0,1);
  // dNTP: flat base + sugar + three phosphates (drawn slightly large)
  const s=.85,tail=merge([paint(round(.27*s,-1).translate(-.78*s,-.05*s,0),C.cream),...[[-1.22,.12],[-1.68,-.02],[-2.14,.12]].map(p=>paint(round(.3*s,0).translate(p[0]*s,p[1]*s,0),C.ph))]);
  species('dntp',[inst(new THREE.BoxGeometry(1.05*s,.72*s,.26*s),std({}),220,true),inst(tail,std({vertexColors:true}),220)],mkHome(220,B,[5,2,19]),2.4,1,2);
  const th=[[2,-21,2],[-14,22,-6],[34,17,-10],[-38,-15,-14],[40,-20,-26],[-30,24,-38]].map((p,i)=>({x:p[0],y:p[1],z:p[2],a:i*1.3,b:i*2.1+.4,c:i*.7,s:.8+.1*(i%3),d:i/6}));
  th.forEach(h=>big.push([h.x,h.y,h.z]));
  species('primF',[inst(primerGeo('GTTACTGATTCGTCTACGAGA',C.F),std({vertexColors:true}),36)],mkHome(36,B,[-15,16,12],true),2.6,.6,3);
  species('primR',[inst(primerGeo('ATTGAAATGATCCAGTGCTTG',C.R),std({vertexColors:true}),36)],mkHome(36,B,[14,-17,13],true),2.6,.6,4);
  const tg=PCR.taqGeometry?PCR.taqGeometry(.1,'low'):paint(new THREE.IcosahedronGeometry(3.4,2),lin('#8f7ca8'));
  species('taq',[inst(tg,std({vertexColors:true,roughness:.9}),th.length)],th,2.6,.45,5);
  const q=[],cp={A:'T',T:'A',G:'C',C:'G'},mu=l=>mixc(C[l],lin('#d8cdb8'),.22);for(let i=0;i<NT;i++)q.push('ATGC'[Math.floor(rnd()*4)]);BASE=[q.map(mu),q.map(l=>mu(cp[l]))];
  segM=inst(new THREE.CylinderGeometry(1,1,1,7,1,true),std({}),CAP,true);plM=inst(new THREE.BoxGeometry(1,1,1),std({roughness:.9}),CAP,true);buildPath();
  PH=mkHome(MAXP,[50,31,-52,12],null,true);[[-13,-20,7],[17,8,8],[-24,25,-10],[24,-26,-8],[-36,-26,-18],[38,24,-16],].forEach((p,i)=>Object.assign(PH[i],{x:p[0],y:p[1],z:p[2]}));
  PH.forEach(h=>{h.b=(h.b/TAU-.5)*1.3;h.c=(h.c/TAU-.5)*2.2;h.lab=[0,0,0]});
  const pm=std({vertexColors:true});pz=[false,true].map(k=>inst(strandGeo(NZ,k),pm,MAXP,true));pw=[false,true].map(k=>inst(strandGeo(NW,k),pm,MAXP,true));
  [segM,plM,F.dntp.m[0],...pz,...pw].forEach(m=>m.instanceColor.setUsage(THREE.DynamicDrawUsage));
  init9();
  group.add(new THREE.HemisphereLight(col('#fff1dc'),col('#51606b'),.78));const k=new THREE.DirectionalLight(col('#fff4e2'),.72);k.position.set(-20,40,50);group.add(k);
},
update(S){
  const hot=cl((S.temp-4)/90),dt=S.dt||.016;if(!S.reduced)tau+=dt*mix(.35,2.6,hot*hot);T=S.reduced?0:S.t;
  const st=S.step,c=st<4?1:Math.max(1,S.cycle),late=st>=9;
  const pd=st<4?0:late?1:st===4?cl((S.pd-.3)/.7):S.pd,pa=st<5?0:late?1:S.pa,pe=st<6?0:late?1:S.pe;

  /* small species: in step 9 the view pulls back; they spread with it and thin out, so that DNA dominates */
  const cf9=late?Math.max(3,S.cf||36):3,wide=viewAt(cf9,2)[0]/VW,thin=ss(3.15,4.2,cf9);this.fog.far=mix(1.72,2.35,ss(3,8,cf9));
  for(const id in F){if(id==='taq')continue;const s=F[id],N=s.h.length,isP=id==='primF'||id==='primR';let n=0;
    const keep=late?mix(1,{primF:-.05,primR:-.05,dntp:-.01,mg:-.05,salt:-.02,water:.12}[id],thin)*(isP?S.prim:1):1;
    for(let i=0;i<N;i++){const h=s.h[i];let a=arrive(S,s.seg,h);if(late)a*=ss(0,1,(keep*N-i)*.6+.5);if(a<.01)continue;
      drift(h,s.amp,s.rot,V,s.rot?QA:null);if(!s.rot)QA.set(0,0,0,1);if(st===1)V.y+=(1-a)*22;if(late)V.multiplyScalar(wide);
      if(i===0){
        if(isP&&!late){const g=id==='primF',b=ss(g?.1:.02,g?.58:.5,pa),t=bind[g?1:0];                 // this one goes to its site and is replaced there by the bound primer
          V.lerp(TV.set(t[0],t[1],t[2]+1),b);QB.setFromAxisAngle(TV.set(0,0,1),g?0:Math.PI);QA.slerp(QB,b);if(b>.9)a*=1-ss(.9,.99,b)}
        s.lab[0]=V.x;s.lab[1]=V.y;s.lab[2]=V.z}
      VS.setScalar(Math.max(a,.001));M.compose(V,QA,VS);for(const m of s.m)m.setMatrixAt(n,M);if(id==='dntp')s.m[0].instanceColor.array.set(C['ATGC'[i%4]],n*3);n++}
    for(const m of s.m){m.count=n;m.instanceMatrix.needsUpdate=true}if(id==='dntp')s.m[0].instanceColor.needsUpdate=true}

  /* template */
  nS=nP=0;const ent=st<2?0:st===2?ss(.68,.92,S.p):1,melt9=late?1-ss(3,3.4,cf9):1;                     // in step 9 the long template hands over to the counted molecules
  if(ent>0&&melt9>.01){const sway=T*.35,r=.26*melt9,head=ent*NT*1.04,w=i=>ent>=1?melt9:ss(head,head-14,i);              // it comes in from the left
    for(let i=0;i<NT;i++){const o=i*3;CX[o]=PX[o]+.6*Math.sin(.02*i+sway);CX[o+1]=PX[o+1]+1.1*Math.sin(.017*i+sway*1.2+1);CX[o+2]=PX[o+2]+.8*Math.cos(.014*i+sway*.9)}
    const apart=c>1?1:ss(.5,1,pd),gone=c>1?1:pd;                                                      // long strands stay apart after cycle 1
    const g=cl(late?1:c===1?.2*cl(pe/.62)+.8*ss(.6,.96,pe):pe/.92)*GROW,peel=c>1&&!late?S.pd:0;        // each new melting peels the previous copy off
    const zF=q=>ss(.42,.7,pa-q*.004),stay=q=>1-ss(.1+q*.002,.3+q*.002,peel);
    for(let k=0;k<2;k++){const off=(k?-1:1)*9.5*apart,dir=k?1:-1,s0=k?FS:RS,cP=k?C.F:C.R;
      for(let i=0;i<NT;i++){const op=meltAt(i,gone),q=(i-s0)*dir;                                       // q = nt from the 5' end of the primer that binds here
        let bn=q<0?0:q<PR?zF(q):pe>0?ss(-1,2,g-(q-PR)):0;if(peel>0&&pa===0)bn=q>=0&&q<PR+GROW&&peel<1?stay(q):0;else if(q<0&&q>-6)bn=zF(0)*(1+q/6);
        place(i,k,Math.max(1-op,bn),off+(1-apart)*op*(k?-1.2:1.2),A1,D1)}
      for(let i=0;i<NT;i++){const s=w(i);if(s<.02)continue;const o=i*3;if(i<NT-1&&w(i+1)>.02)seg(A1,o,o+3,r*s,C.old);plate(A1,D1,o,s,BASE[k][i])}
      const copy=(L,off2,b,sc,cc)=>{for(let q=0;q<L;q++)place(s0+dir*q,3-(1-k),b(q),off+off2,A2,D2);
        for(let q=0;q<L;q++){const i=s0+dir*q,o=i*3,sq=sc(q);if(sq<.02)continue;if(q<L-1)seg(A2,o,(i+dir)*3,r*sq,q<PR?cP:cc);plate(A2,D2,o,sq,BASE[1-k][i])}};
      if(pa>0)copy(Math.min(PR+GROW,PR+(pe>0?Math.ceil(g):0)),0,()=>1,q=>q<PR?ss(.42,.6,pa-q*.004)*melt9:melt9,C.nw);
      else if(peel>0&&peel<1)copy(PR+GROW,(k?1:-1)*7*ss(.3,1,peel),stay,()=>1-ss(.6,.95,peel),C.nw2);
      const m=(s0+dir*10)*3,o=Math.round(s0+dir*(PR+g))*3;for(let j=0;j<3;j++){tip[k][j]=CX[o+j]+(j===1?off:0);bind[k][j]=CX[m+j]+(j===1?off:0)}}
    const m=(RS-20)*3,t=(CEN-24)*3,y=9.5*apart;for(let j=0;j<3;j++){site[j]=CX[m+j]+(j===1?y:0);tplMid[j]=CX[t+j]+(j===1?y:0)}}
  [[segM,nS],[plM,nP]].forEach(([m,n])=>{m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true});

  /* Taq: two of them ride on the template during extension (R copy runs to -x, F copy to +x) */
  {const s=F.taq,m=s.m[0];let n=0;for(let i=0;i<s.h.length;i++){const h=s.h[i],a=arrive(S,5,h)*(late&&i>2?1-ss(3.3,4.1,cf9):1);if(a<.01)continue;drift(h,s.amp,s.rot,V,QA);if(st===1)V.y+=(1-a)*22;if(late)V.multiplyScalar(mix(1,wide,.8));
    if(i<2&&pa>0&&!late){const k=1-i,b=ss(.72,1,pa)*(1-ss(.93,1,pe)),t=tip[k];V.lerp(TV.set(t[0],t[1],t[2]),b);QB.setFromAxisAngle(TV.set(0,0,1),k?0:Math.PI);QA.slerp(QB,b)}
    if(i===0){s.lab[0]=V.x;s.lab[1]=V.y;s.lab[2]=V.z}VS.setScalar(a);m.setMatrixAt(n++,M.compose(V,QA,VS))}m.count=n;m.instanceMatrix.needsUpdate=true}

  /* short copies: none after cycle 1, 2 after cycle 2, 6 after cycle 3 (plus the 2 long ones = 2, 4, 8); step 9 has its own family trees */
  let nz=0,nw=0;if(late)update9(S);else clear9();
  if(st===7||st===8){const cnt=c===2?2:6;
    const pose=(h,v,q)=>{drift(h,2.2,0,v);const t=tau*h.s;EU.set(.4*t+h.a,h.b+.35*Math.sin(.21*t+h.a),h.c+.4*Math.sin(.17*t+h.b));q.setFromEuler(EU)};
    for(let j=0;j<cnt;j++){const h=PH[j],isW=S.sex==='ZW'&&j%2===1,ms=isW?pw:pz,n=isW?nw++:nz++,L=(isW?NW:NZ)*RISE;pose(h,V,QA);
      // role in this cycle: 0 = strand peeled off the long template; 1 = duplex that melts and keeps its first strand; 2 = place where its second strand goes
      const role=c===2||j>3?0:j<2?1:2;let sA=1,sB=ss(0,.95,pe),fl=pe>0?1-ss(.1,.9,pe):1;                 // fl: 1 = straight single strand, 0 = helix
      if(role===0)sA=ss(.6,.95,pd);
      if(role===1&&pe===0){fl=ss(.2,.6,pd);sB=0}
      if(role===2&&pe===0){fl=ss(.2,.6,pd);sB=0;if(pd<1){pose(PH[j-2],TV,QB);const e=ss(.3,1,pd);V.lerpVectors(TV,V,e);QA.slerp(QB,1-e)}}
      if(j<2){h.lab[0]=V.x;h.lab[1]=V.y;h.lab[2]=V.z}
      const swap=role===2?1:0,first=ms[swap],second=ms[1-swap],R=mix(1,.42,fl),e=.001;
      VS.set(Math.max(e,sA),Math.max(e,R*sA),Math.max(e,R*sA));first.setMatrixAt(n,M.compose(V,QA,VS));
      const y=sB>0?R:0;TV.set((swap?1:-1)*L*.5*(1-sB),0,0).applyQuaternion(QA).add(V);VS.set(Math.max(e,sB),Math.max(e,y),Math.max(e,y));second.setMatrixAt(n,M.compose(TV,QA,VS));
      first.instanceColor.array.set(C.nw2,n*3);second.instanceColor.array.set(C.nw,n*3)}}
  [[pz,nz],[pw,nw]].forEach(([ms,n])=>ms.forEach(m=>{m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}));
},
view(S){const v=viewAt(S.step>=9?Math.max(3,S.cf||36):3,S.aspect);return{target:[0,0,0],theta:TH,phi:PHI,fitW:v[0],fitH:v[1]}},
focus(S){return S.step<2?[0,0,6]:(S.step>=9?heroAt[0]:site).slice()},
labels(S){const L=[],st=S.step,add=(id,p,prio)=>L.push({id,pos:[p[0],p[1],p[2]],show:true,prio:prio||1}),on=k=>st>1||(st===1&&S.p*6>k+.93);
  if((st===2&&S.p>.9)||(st>2&&st<9))add('s_template',tplMid);
  if(st>=9){const cf=S.cf||36;add('s_prodZ',heroAt[0]);if(S.sex==='ZW')add('s_prodW',heroAt[1]);add('s_taq',F.taq.lab,2);if(cf<3.5){add('s_primF',F.primF.lab,2);add('s_primR',F.primR.lab,2);add('s_dntp',F.dntp.lab,2)}return L}
  const bound=st>=5&&st<9&&S.pa>.6;
  if(on(3)&&S.prim>.2)add('s_primF',bound?bind[1]:F.primF.lab);if(on(4)&&S.prim>.2)add('s_primR',bound?bind[0]:F.primR.lab);
  if(on(2))add('s_dntp',F.dntp.lab,st>=5?2:1);if(on(1))add('s_mg',F.mg.lab,2);if(on(5))add('s_taq',F.taq.lab);
  return L}
};
})();
