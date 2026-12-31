// Level 4: base by base. 1 unit = 1 angstrom. Needs taq_data.js (PCR.taq) loaded first.
// Everything hangs on pair index j (0 = first base of primer 2718R). n = j - 21 - (bases added) is the place
// in the enzyme: n = 0 is the insertion site, n < 0 finished duplex, n > 0 template still to be read.
(function(){
window.PCR=window.PCR||{scenes:{}};
// new strand 5'->3' = reverse complement of the end of the Z amplicon (amp_Z.txt); first 21 = primer 2718R
const SEQ='ATTGAAATGATCCAGTGCTTGCTTCCTCAATTCCCCTTTTATTGATCCATCAAGTCTCTAAAGAGATTGAAAACTACAGT';
const NP=21,NADD=12,J0=-15,J1=62,NJ=J1-J0+1,COMP={A:'T',T:'A',G:'C',C:'G',X:'X'};
const newBase=j=>j<0||j>=SEQ.length?'X':SEQ[j];              // X: beyond the primer the sequence is not in our amplicon, drawn grey, no letter
const col=h=>new THREE.Color(h).convertSRGBToLinear();
const C={A:col('#cf493b'),T:col('#eaba4a'),G:col('#7ba84f'),C:col('#4e84bb'),X:col('#7d8b91'),tmpl:col('#9aabb2'),neu:col('#3faba0'),prim:col('#c95277'),P:col('#e18745'),Mg:col('#9fd66b'),hb:col('#f4ecda')};
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,sm=(x,a=0,b=1)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),D2R=Math.PI/180;
const group=new THREE.Group();
// ---------- standard reference-frame base atoms (Olson et al. 2001), pair plane, H-bonding edge near y = 0
const RING={
 A:[[-1.291,4.498],[.024,4.897],[.877,3.902],[.071,2.771],[.369,1.398],[-.668,.532],[-1.912,1.023],[-2.320,2.290],[-1.267,3.124]],
 G:[[-1.289,4.551],[.023,4.962],[.870,3.969],[.071,2.833],[.424,1.460],[-.700,.641],[-1.999,1.087],[-2.342,2.364],[-1.265,3.177]],
 C:[[-1.285,4.542],[-1.472,3.158],[-.391,2.344],[.837,2.868],[1.056,4.275],[-.023,5.068]],
 T:[[-1.284,4.500],[-1.462,3.135],[-.298,2.407],[.994,2.897],[1.106,4.338],[-.024,5.057]]};
RING.X=RING.C;
const EXO={A:[[1.611,.909]],G:[[1.554,.955],[-2.949,.139]],C:[[-2.628,2.709],[1.875,2.027]],T:[[-2.562,2.608],[1.944,2.119],[2.466,4.961]],X:[]};
// donor/acceptor atoms of the hydrogen bonds, in each base's own frame, same order for both partners
const HB={A:[[1.611,.909],[-.668,.532]],T:[[1.944,2.119],[-.298,2.407]],G:[[1.554,.955],[-.700,.641],[-2.949,.139]],C:[[1.875,2.027],[-.391,2.344],[-2.628,2.709]],X:[]};
const CEN={};for(const b in RING){const r=RING[b];CEN[b]=[r.reduce((s,p)=>s+p[0],0)/r.length,r.reduce((s,p)=>s+p[1],0)/r.length]}

// ---------- helix geometry taken from the crystal structure (mean pair frame), ideal B-form twist and rise
let H,qBase,FLIP,bb,Sg,Pg,PB,PG;
const TW=34*D2R,RISE=3.32,RISE_SS=4.3;
const cT=new Float32Array(NJ),cX=new Float32Array(NJ);     // cumulative twist and rise along j
const Q=()=>new THREE.Quaternion();
const q1=Q(),q2=Q(),q3=Q(),v1=V(0,0,0),v2=V(0,0,0),v3=V(0,0,0),v4=V(0,0,0),m1=new THREE.Matrix4(),X=V(1,0,0),UP=V(0,1,0),SC=V(1,1,1),FAR=V(1e3,0,0);
function pairPose(theta,x,q,t){ // frame of a base pair at helix angle theta (rad) and height x
 q.setFromAxisAngle(X,theta).multiply(qBase);
 const ph=H.phase*D2R+theta;t.set(x,H.xdisp*Math.cos(ph),H.xdisp*Math.sin(ph))}
// single-stranded template leaving the enzyme: checked against 3KTQ, clear of protein atoms
const pathPts=[[-4.3,13.8,-7],[-6.2,20,-5],[-3.2,26.5,-2.5],[4.5,30.5,1],[14,29,4],[24,23,6],[35,17.5,7],[50,14.5,6],[70,13,4],[100,12,2],[150,10,0],[230,8,0]];
const PN=48,pathQ=[],pathT=[];
// ---------- instanced parts
const parts={};let tubes,badge,glow,taqMats,taqG;
class Bag{ // list of instances, rewritten each frame
 constructor(geo,max,mat,colored){this.m=new THREE.InstancedMesh(geo,mat,max);this.m.frustumCulled=false;this.max=max;this.n=0;this.colored=colored;
  this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);if(colored){for(let i=0;i<max;i++)this.m.setColorAt(i,C.P);this.m.instanceColor.setUsage(THREE.DynamicDrawUsage)}group.add(this.m)}
 reset(){this.n=0}
 add(mat,c){if(this.n>=this.max)return;this.m.setMatrixAt(this.n,mat);if(this.colored)this.m.setColorAt(this.n,c);this.n++}
 done(){this.m.count=this.n;this.m.visible=this.n>0;this.m.instanceMatrix.needsUpdate=true;if(this.colored)this.m.instanceColor.needsUpdate=true}
}
function merge(list){let n=0;list=list.map(g=>g.index?g.toNonIndexed():g);list.forEach(g=>n+=g.attributes.position.count);const p=new Float32Array(n*3),nn=new Float32Array(n*3);let o=0;
 list.forEach(g=>{p.set(g.attributes.position.array,o);nn.set(g.attributes.normal.array,o);o+=g.attributes.position.array.length});
 const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.BufferAttribute(p,3));r.setAttribute('normal',new THREE.BufferAttribute(nn,3));return r}
function slab(pts,grow,thick,round){ // rounded flat plate from a ring outline
 let ar=0;pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];ar+=p[0]*q[1]-q[0]*p[1]});
 if(ar<0)pts=pts.slice().reverse();const n=pts.length,o=pts.map((p,i)=>{const a=pts[(i+n-1)%n],b=pts[(i+1)%n];let e=[p[1]-a[1],a[0]-p[0]],f=[b[1]-p[1],p[0]-b[0]];const L=Math.hypot(...e),M=Math.hypot(...f);e=[e[0]/L+f[0]/M,e[1]/L+f[1]/M];const k=Math.hypot(...e)||1;return [p[0]+e[0]/k*grow,p[1]+e[1]/k*grow]});
 const s=new THREE.Shape(),at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 for(let i=0;i<n;i++){const p=o[i],a=at(p,o[(i+n-1)%n],round),b=at(p,o[(i+1)%n],round);i?s.lineTo(...a):s.moveTo(...a);s.quadraticCurveTo(p[0],p[1],...b)}s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:thick-.4,bevelEnabled:true,bevelThickness:.2,bevelSize:.2,bevelOffset:-.2,bevelSegments:1,curveSegments:2});g.translate(0,0,-(thick-.4)/2);return g}
const near=(b,p)=>RING[b].reduce((a,q)=>Math.hypot(q[0]-p[0],q[1]-p[1])<Math.hypot(a[0]-p[0],a[1]-p[1])?q:a);
const baseGeo=b=>merge([slab(RING[b],.62,1.05,.32)].concat(...EXO[b].map(p=>{const s=new THREE.IcosahedronGeometry(.62,1);s.scale(1,1,.8);s.translate(p[0],p[1],0);const g=near(b,p);
  const L=Math.hypot(p[0]-g[0],p[1]-g[1]),k=new THREE.CylinderGeometry(.32,.32,L,6);k.rotateZ(Math.atan2(p[1]-g[1],p[0]-g[0])-Math.PI/2);k.translate((p[0]+g[0])/2,(p[1]+g[1])/2,0);return [s,k]})));
class Tube{ // smooth backbone rebuilt each frame: Catmull-Rom through sugar and phosphate points
 constructor(maxC,r){this.maxC=maxC;this.sub=3;this.rad=7;this.r=r;const N=(maxC*this.sub+3)*this.rad;this.pos=new Float32Array(N*3);this.nor=new Float32Array(N*3);this.col=new Float32Array(N*3);
  const idx=[];for(let i=0;i<maxC*this.sub+2;i++)for(let k=0;k<this.rad;k++){const a=i*this.rad+k,b=i*this.rad+(k+1)%this.rad;idx.push(a,b,a+this.rad,b,b+this.rad,a+this.rad)}
  const g=this.g=new THREE.BufferGeometry();for(const[k,a]of[['position',this.pos],['normal',this.nor],['color',this.col]]){const t=new THREE.BufferAttribute(a,3);t.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,t)}g.setIndex(idx);
  this.m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0}));this.m.frustumCulled=false;group.add(this.m);
  this.cp=new Float32Array((maxC+2)*3);this.cc=new Float32Array((maxC+2)*3);this.n=0;this.nr=V(0,1,0)}
 reset(){this.n=0}
 add(v,c){if(this.n>=this.maxC)return;v.toArray(this.cp,this.n*3);c.toArray(this.cc,this.n*3);this.n++}
 done(end){ // end = how many control intervals to draw (may be fractional)
  const K=this.n-1;if(K<1){this.m.visible=false;return}this.m.visible=true;end=end===undefined?K:Math.min(end,K);
  const S=this.sub,R=this.rad,rings=Math.ceil(end*S)+1,cp=this.cp,cc=this.cc,N=this.nr.set(0,1,0),p=v1,t=v2,b=v3;let o=0;
  for(let i=-1;i<=rings;i++){const r0=clamp(i,0,rings-1),u=r0===rings-1?end:r0/S,k=Math.min(K-1,Math.floor(u)),f=u-k,a=Math.max(0,k-1)*3,d=Math.min(K,k+2)*3,k3=k*3,f2=f*f,f3=f2*f;
   for(let c=0;c<3;c++){const A=cp[a+c],B=cp[k3+c],E=cp[k3+3+c],D=cp[d+c];p.setComponent(c,.5*(2*B+(E-A)*f+(2*A-5*B+4*E-D)*f2+(3*B-A-3*E+D)*f3));t.setComponent(c,.5*((E-A)+2*(2*A-5*B+4*E-D)*f+3*(3*B-A-3*E+D)*f2))}
   t.normalize();N.addScaledVector(t,-N.dot(t)).normalize();b.crossVectors(t,N);const r=i<0||i===rings?.02:this.r,w=sm(f,.3,.7);
   for(let j=0;j<R;j++){const h=j/R*6.28318,cs=Math.cos(h),sn=Math.sin(h);
    const nx=N.x*cs+b.x*sn,ny=N.y*cs+b.y*sn,nz=N.z*cs+b.z*sn;this.nor[o]=nx;this.nor[o+1]=ny;this.nor[o+2]=nz;this.pos[o]=p.x+nx*r;this.pos[o+1]=p.y+ny*r;this.pos[o+2]=p.z+nz*r;
    for(let c=0;c<3;c++)this.col[o+c]=mix(cc[k3+c],cc[k3+3+c],w);o+=3}}
  this.g.setDrawRange(0,(rings+1)*R*6);this.g.attributes.position.needsUpdate=this.g.attributes.normal.needsUpdate=this.g.attributes.color.needsUpdate=true}
}
// ---------- letters: one draw call of camera-facing discs. When two letters of a pair cross on screen the rear one fades.
const GL=['A','T','G','C','5\u2032','3\u2032'];
class Badges{constructor(max){this.max=max;this.n=0;const cv=document.createElement('canvas');cv.width=1024;cv.height=128;const x=cv.getContext('2d');x.textAlign='center';x.textBaseline='middle';
  GL.forEach((g,i)=>{const X=i*128+64,end=i>3;x.fillStyle='#fff8ea';x.beginPath();x.arc(X,64,58,0,7);x.fill();if(end){x.fillStyle='#1d272e';x.beginPath();x.arc(X,64,50,0,7);x.fill()}
   x.fillStyle=end?'#fff8ea':'#1c1613';x.font=(end?'800 62px':'800 94px')+' "Helvetica Neue",Arial,sans-serif';x.fillText(g,X,end?68:71)});
  const tex=new THREE.CanvasTexture(cv);tex.anisotropy=4;
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
  this.a=new Float32Array(max*3);this.b=new Float32Array(max*3);this.c=new Float32Array(max*3);const mk=(n,a)=>{const t=new THREE.InstancedBufferAttribute(a,3);t.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,t);return t};this.at=[mk('iPos',this.a),mk('iPar',this.b),mk('iDat',this.c)];this.g=g;
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:tex}},transparent:true,depthWrite:false,
   vertexShader:`attribute vec3 iPos,iPar,iDat;varying vec2 u,e;varying float a;
    void main(){vec4 p=modelViewMatrix*vec4(iPos,1.),q=modelViewMatrix*vec4(iPar,1.);float s=length(p.xy/p.z-q.xy/q.z)*-p.z;
     a=iDat.z*(p.z<q.z?smoothstep(2.2,4.2,s):1.);p.xy+=position.xy*iDat.y;e=position.xy;u=vec2((iDat.x+.5+position.x*.5)/8.,.5+position.y*.5);gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xy,min(p.z+14.,-1.),1.);gl_Position.z=z.z/z.w*gl_Position.w;}`,   // letters win over anything up to 14 A in front of them, not over the enzyme body
   fragmentShader:`uniform sampler2D map;varying vec2 u,e;varying float a;void main(){vec3 t=texture2D(map,u).rgb;float k=a*(1.-smoothstep(.84,.90,length(e)));if(k<.01)discard;gl_FragColor=vec4(pow(t,vec3(2.2)),k);
#include <encodings_fragment>
}`});
  this.m=new THREE.Mesh(g,m);this.m.frustumCulled=false;this.m.renderOrder=9;group.add(this.m)}
 reset(){this.n=0}
 add(gi,p,par,size,al){if(this.n>=this.max||al<.02)return;const o=this.n*3;p.toArray(this.a,o);par.toArray(this.b,o);this.c[o]=gi;this.c[o+1]=size;this.c[o+2]=al;this.n++}
 done(){this.g.instanceCount=this.n;this.at.forEach(t=>t.needsUpdate=true);this.m.visible=this.n>0}
}
// ---------- the enzyme: a solid body with a window opened, on the viewer's side, over the DNA and the template exit.
// Pass 1 draws everything behind the window as solid matte surface. Pass 2 draws the removed front as clear glass with a bright rim.
const WIN=[[-46,0,0],[9,0,0],[-5,4,-3],[-5,30,-4]];   // two segments: duplex axis, template exit
const cut=`uniform float open;varying vec3 n,c,w;varying vec3 s0,s1,s2,s3;
 vec2 seg(vec3 a,vec3 b){vec2 p=w.xy/w.z,A=a.xy/a.z,B=b.xy/b.z;float t=clamp(dot(p-A,B-A)/max(dot(B-A,B-A),1e-6),0.,1.);float z=mix(a.z,b.z,t);return vec2(length(p-mix(A,B,t))*-z,z);}
 vec2 win(){vec2 a=seg(s0,s1),b=seg(s2,s3);float d=min(a.x-12.5,b.x-7.5);float z=a.x-12.5<b.x-7.5?a.y:b.y;return vec2(d,z);} // distance to window edge, depth of the DNA
 float limit(vec2 q){return q.y-10.+(q.x>-5.?(q.x+5.)*(q.x+5.)*.22:0.)+(1.-open)*200.;}`;
function shell(glass){return new THREE.ShaderMaterial({uniforms:{open:{value:1}},vertexColors:true,transparent:glass,depthWrite:!glass,side:glass?THREE.FrontSide:THREE.DoubleSide,
 vertexShader:`varying vec3 n,c,w,s0,s1,s2,s3;vec3 M(vec3 p){return (modelViewMatrix*vec4(p,1.)).xyz;}
  void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;w=p.xyz;c=color;${WIN.map((p,i)=>`s${i}=M(vec3(${p.map(x=>x.toFixed(1)).join()}));`).join('')}gl_Position=projectionMatrix*p;}`,
 fragmentShader:cut+(glass?`void main(){vec2 q=win();if(w.z<limit(q))discard;vec3 N=normalize(n),E=normalize(-w);float f=1.-abs(dot(N,E)),l=.5+.5*dot(N,normalize(vec3(-.35,.8,.55)));
   float a=.035+.62*pow(f,2.6)*mix(.4,1.,smoothstep(-11.,-1.,q.x))+.10*smoothstep(-9.,2.,q.x);gl_FragColor=vec4(mix(c*(.6+.8*l),vec3(.72,.64,.86),pow(f,2.)*.6),a);`
  :`void main(){vec2 q=win();if(w.z>limit(q))discard;vec3 N=normalize(n),E=normalize(-w);if(!gl_FrontFacing){gl_FragColor=vec4(c*.30,1.);}else{float f=1.-max(dot(N,E),0.),l=.5+.5*dot(N,normalize(vec3(-.35,.8,.55)));
   float in1=1.-smoothstep(-6.,3.,q.x);gl_FragColor=vec4(c*mix(.28,1.0,l*l*.6+l*.4)*mix(1.,.55,in1*open)+vec3(.30,.26,.38)*pow(f,3.)*.5,1.);}`)+`
#include <encodings_fragment>
}`})}

// ---------- nucleotide poses
const mk=()=>({q:Q(),t:V(0,0,0),m:new THREE.Matrix4()});
const tN=[],pN=[];for(let i=0;i<NJ;i++){tN.push(mk());pN.push(mk())}
const inc=mk(),free=[0,1,2,3,4].map(i=>Object.assign(mk(),{b:'GATCG'[i],ph:i*2.1+.7}));
const ppi=[V(0,0,0),V(0,0,0)];
const st={mode:'ext',k:0,f:0,dn:0,taq:0,ppi:0,pa:0,pd:0,zip:0};
const atom=(nt,x,y,z,o)=>o.set(x,y,z).applyQuaternion(nt.q).add(nt.t),atv=(nt,p,o)=>o.copy(p).applyQuaternion(nt.q).add(nt.t);
function stick(a,b,r,c){v3.subVectors(b,a);const L=v3.length();if(L<.01||r<.01)return;q3.setFromUnitVectors(UP,v3.multiplyScalar(1/L));m1.compose(v4.addVectors(a,b).multiplyScalar(.5),q3,SC.set(r,L,r));parts.stick.add(m1,c)}
function ball(p,r,c){m1.compose(p,q3.identity(),SC.set(r,r,r));parts.ball.add(m1,c)}
let LS=1.4;
const a1=V(0,0,0),a2=V(0,0,0),a3=V(0,0,0);
function drawNt(nt,b,c,scale,letter,pt,pb,phos){ // base plate, sugar ring, phosphate, letter. pt,pb = partner pose and base
 nt.m.compose(nt.t,nt.q,SC.set(scale,scale,scale));parts[b].add(nt.m);parts.sugar.add(nt.m,c);
 const s=bb["C1'"],r=RING[b][0];if(scale>.6){atom(nt,s[0],s[1],s[2],a1);atom(nt,r[0],r[1],0,a2);stick(a1,a2,.34*scale,c)}
 if(phos!==0){atv(nt,Pg,a1);ball(a1,.98*scale,C.P)}
 if(letter>0&&b!=='X'){const k=CEN[b];atom(nt,k[0]*.6,k[1]+.5,0,a1);if(pt)atom(pt,CEN[pb][0]*.6,CEN[pb][1]+.5,0,a2);else a2.copy(FAR);badge.add('ATGC'.indexOf(b),a1,a2,LS,letter)}
}
function tail(nt,a){ // beta and gamma phosphate of a free nucleotide, linked to its alpha phosphate and sugar
 atv(nt,Pg,a1);atv(nt,Sg,a2);stick(a1,a2,.5*a,C.neu);atv(nt,PB,a2);atv(nt,PG,a3);
 stick(a1,a2,.36*a,C.P);stick(a2,a3,.36*a,C.P);ball(a2,1.05*a,C.P);ball(a3,1.05*a,C.P)}

function init(){
 H=PCR.taq.dna;bb=H.bb;const ph=H.phase*D2R,x=V(0,Math.cos(ph),Math.sin(ph)),z0=V(1,0,0),y0=V(0,0,0).crossVectors(z0,x),i=H.incl*D2R,z=z0.clone().multiplyScalar(Math.cos(i)).addScaledVector(y0,-Math.sin(i)),y=V(0,0,0).crossVectors(z,x);
 qBase=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));FLIP=Q().setFromAxisAngle(X,Math.PI);  // partner strand: half turn about the dyad
 Pg=V(...bb.P);Sg=V(...["C3'","C4'","C5'"].reduce((s,n)=>s.map((q,k)=>q+bb[n][k]/3),[0,0,0]));
 const qi=qBase.clone();qi.invert();const t0=V(0,0,0);pairPose(0,0,q1,t0);const loc=n=>V(...PCR.taq.dntp[n]).sub(t0).applyQuaternion(qi);
 PB=loc('PB').sub(loc('PA')).setLength(2.9).add(Pg);PG=loc('PG').sub(loc('PB')).setLength(2.9).add(PB);
 const std=c=>new THREE.MeshStandardMaterial({color:c,roughness:.78,metalness:0});
 for(const b of'ATGCX')parts[b]=new Bag(baseGeo(b),60,std(C[b].clone()));
 { // sugar: pentagon in the best plane of the five ring atoms
  const ring=["O4'","C1'","C2'","C3'","C4'"].map(n=>V(...bb[n])),sug=slab([0,1,2,3,4].map(k=>[Math.cos(k*1.2566),Math.sin(k*1.2566)]),.45,.9,.3);
  const c=ring.reduce((s,p)=>s.add(p),V(0,0,0)).multiplyScalar(.2),nn=V(0,0,0);for(let k=0;k<5;k++)nn.add(ring[k].clone().sub(c).cross(ring[(k+1)%5].clone().sub(c)));nn.normalize();
  const e1=ring[0].clone().sub(c);e1.addScaledVector(nn,-e1.dot(nn)).normalize();sug.applyMatrix4(new THREE.Matrix4().makeBasis(e1,V(0,0,0).crossVectors(nn,e1),nn).setPosition(c));parts.sugar=new Bag(sug,170,std(0xffffff),true)}
 parts.ball=new Bag(new THREE.SphereGeometry(1,12,8),190,std(0xffffff),true);
 parts.stick=new Bag(new THREE.CylinderGeometry(1,1,1,7,1,true),220,std(0xffffff),true);
 parts.hb=new Bag(new THREE.OctahedronGeometry(.3,1),620,new THREE.MeshBasicMaterial({color:C.hb}));
 tubes={t:new Tube(NJ*2,.62),n:new Tube(NJ*2,.62)};
 badge=new Badges(190);
 { // poses on the exit path: strand 5'->3' runs back into the enzyme, bases point away from the protein
  const path=new THREE.CatmullRomCurve3(pathPts.map(p=>V(...p)),false,'centripetal');path.arcLengthDivisions=400;const L=path.getLength(),tan=V(0,0,0);
  for(let k=0;k<PN;k++){const u=clamp(k*4.7/L),p=path.getPointAt(u);path.getTangentAt(u,tan);const z=tan.clone().multiplyScalar(-1),out=V(-tan.y,tan.x,mix(.05,.55,clamp(k/8)));out.addScaledVector(tan,-out.dot(tan)).normalize();
   const y=out.negate(),x=V(0,0,0).crossVectors(y,z),q=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));pathQ.push(q);pathT.push(p.clone().sub(Sg.clone().applyQuaternion(q)))}}
 const g=PCR.taqGeometry(1);taqG=new THREE.Group();taqMats=[shell(false),shell(true)];taqMats.forEach((m,i)=>{const o=new THREE.Mesh(g,m);o.renderOrder=i;taqG.add(o)});group.add(taqG);
 { // glow at the new bond
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,240,200,1)');r.addColorStop(.35,'rgba(255,214,140,.55)');r.addColorStop(1,'rgba(255,190,110,0)');x.fillStyle=r;x.fillRect(0,0,64,64);
  glow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));glow.renderOrder=8;group.add(glow)}
 group.add(new THREE.HemisphereLight(col('#fff1d8'),col('#46586a'),.78));const k=new THREE.DirectionalLight(col('#fff4e0'),.5);k.position.set(-30,70,60);group.add(k);
}
// value of a cumulative array at a fractional pair index
const cum=(a,j)=>{j=clamp(j-J0,0,NJ-1.001);const i=Math.floor(j);return mix(a[i],a[i+1],j-i)};
const wA=new Float32Array(NJ),dT=new Float32Array(NJ),dP=new Float32Array(NJ);
const seeds=[[4,0],[28,.10],[-12,.12],[42,.05],[16,.20]];   // several places open, AT-rich ones first
const taper=i=>Math.min(1,.25+.25*Math.min(i,NJ-1-i));

function update(S){
 for(const k in parts)parts[k].reset();badge.reset();tubes.t.reset();tubes.n.reset();
 LS=S.aspect<.9?1.55:1.35;
 const T=S.reduced?0:S.t,mode=S.phase==='den'||S.phase==='none'?'den':S.phase==='ann'?'ann':'ext';
 let anchor,shiftX=0,ziph=0,arr=0,k=0,f=0;
 const pd=clamp(S.pd),pa=clamp(S.pa),leaving=mode==='ann'&&pa<.13;   // leaving: the old partner strand drifts out of view
 if(mode==='den'){anchor=10.41;
  for(let i=0;i<NJ;i++){const j=i+J0;let d=9;for(const q of seeds)d=Math.min(d,q[1]+Math.abs(j-q[0])*.028);const o=sm((pd-.06)*1.25-d,0,.16);wA[i]=1-o;dT[i]=dP[i]=o*(3.5+15*sm(pd,.4,1))}
  shiftX=-11.6*sm(pd,.4,1);
 }else if(mode==='ann'){anchor=NP;const settle=1-sm(pa,0,.16),far=1-sm(pa,0,.24);ziph=mix(-3.5,NP+3,clamp((pa-.24)/.68));
  for(let i=0;i<NJ;i++){const j=i+J0,w=j<0||j>=NP?0:sm((ziph-j)/3.2);wA[i]=w;dT[i]=18.5*settle;dP[i]=leaving?18.5+4500*pa*pa:(1-w)*Math.min(17,5+1.1*Math.max(0,j-ziph))+far*38}
 }else{const pe=clamp(S.pe);arr=sm(pe,0,.07);const u=clamp((pe-.07)/.925)*NADD;k=Math.min(NADD-1,Math.floor(u));f=u-k;const s=k+sm(f,.72,1);anchor=NP+s;
  for(let i=0;i<NJ;i++){const j=i+J0;wA[i]=j>=0&&j<=anchor+.01?1:0;dT[i]=dP[i]=0}
 }
 st.mode=mode;st.k=k;st.f=f;st.taq=arr;st.zip=ziph;st.pa=pa;st.pd=pd;
 cT[0]=cX[0]=0;for(let i=1;i<NJ;i++){const w=(wA[i]+wA[i-1])/2;cT[i]=cT[i-1]+TW*w;cX[i]=cX[i-1]+mix(RISE_SS,RISE,w)}
 const base=mode==='den'?-10.59:0,aT=cum(cT,anchor)-TW*base,aX=cum(cX,anchor)-RISE*base-shiftX;
 // ---- poses
 for(let i=0;i<NJ;i++){const j=i+J0,o=1-wA[i],n=j-anchor,a=tN[i],b=pN[i];let th=cT[i]-aT,x=cX[i]-aX;
  if(mode==='ext'&&n>0&&n<1){th=n*TW;x=n*RISE}
  th+=o*.32*Math.sin(j*.21+T*.5+1);pairPose(th,x,a.q,a.t);b.q.copy(a.q);b.t.copy(a.t);a.q.multiply(FLIP);
  a.t.y+=dT[i]+o*1.6*Math.sin(j*.26+T*.7);a.t.z+=o*2.2*Math.sin(j*.19-T*.5);
  b.t.y-=dP[i]+o*1.6*Math.sin(j*.24+T*.6+2);b.t.z+=o*2.2*Math.sin(j*.21+T*.45+1);
  if(mode==='ann'&&pa<.24&&!leaving){const e=1-sm(pa,0,.24);b.t.x-=22*e;b.t.z+=10*e}
  if(mode==='ext'&&n>0){ // template ahead of the enzyme follows the exit path
   const e=Math.min(PN-1.001,Math.max(0,n-1)),e0=Math.floor(e);q1.copy(pathQ[e0]).slerp(pathQ[e0+1],e-e0);v1.copy(pathT[e0]).lerp(pathT[e0+1],e-e0);
   if(e>6){v1.y+=Math.sin(j*.35+T*.7)*.9*sm(e,6,12);v1.z+=Math.sin(j*.3-T*.6)*1.4*sm(e,6,12)}
   if(n<1){const w=sm(n);q2.copy(a.q).slerp(q1,w);q1.copy(q2);v2.copy(a.t).lerp(v1,w);v1.copy(v2);v1.y+=Math.sin(w*Math.PI)*1.5}
   a.q.slerp(q1,arr);a.t.lerp(v1,arr)}
 }
 // ---- template strand
 for(let i=0;i<NJ;i++){const j=i+J0,nt=tN[i],nb=newBase(j),paired=mode==='den'||leaving||(j>=0&&j<(mode==='ann'?NP:NP+k+(f>.42?1:0)));
  drawNt(nt,COMP[nb],C.tmpl,taper(i),1,paired?pN[i]:null,nb,1);tubes.t.add(atv(nt,Sg,a1),C.tmpl);tubes.t.add(atv(nt,Pg,a1),C.tmpl)}
 tubes.t.done();
 // ---- second strand: old partner, or primer + new bases
 const old=mode==='den'||leaving,joined=mode==='ext'&&f>=.44,j0=old?J0:0,j1=old?J1:mode==='ann'?NP-1:NP+k-(joined?0:1);
 for(let j=j0;j<=j1;j++){const i=j-J0,nt=pN[i],b=newBase(j),c=old?C.tmpl:j<NP?C.prim:C.neu,first=j===0&&!old;
  drawNt(nt,b,c,old?taper(i):1,1,tN[i],COMP[b],first?0:1);
  if(!first)tubes.n.add(atv(nt,Pg,a1),c);tubes.n.add(atv(nt,Sg,a1),c)}
 const K=tubes.n.n-1,nw=pN[NP+k-J0];
 if(joined&&f<.56){atv(nw,Pg,a1);atv(nw,Sg,a2);stick(a1,a2,.6,C.neu);tubes.n.done(K-2+sm(f,.44,.55))}else tubes.n.done();
 // ---- hydrogen bonds (none drawn on the grey pairs: sequence not known here)
 const hb1=mode==='den'?J1-2:mode==='ann'?NP-1:NP+k-(f>=.40?0:1);
 for(let j=0;j<=hb1;j++){const i=j-J0,b=newBase(j),A=HB[b],B=HB[COMP[b]];const h=mode==='ext'?(j===NP+k?sm(f,.40,.46):1):sm(wA[i],.72,.98);if(h<.03)continue;
  for(let q=0;q<A.length;q++){atom(j===NP+k&&f<.44&&mode==='ext'?inc:pN[i],A[q][0],A[q][1],0,a1);atom(tN[i],B[q][0],B[q][1],0,a2);for(let r=0;r<3;r++){a3.lerpVectors(a1,a2,.27+.23*r);m1.compose(a3,q3.identity(),SC.set(h,h,h));parts.hb.add(m1)}}}
 // ---- nucleotide coming in, pyrophosphate leaving
 st.dn=st.ppi=0;let gl=0;
 if(mode==='ext'&&arr>.3){pairPose(0,0,q1,v1);
  if(f<.44){const u=sm(f,.02,.42),w=1-u;q2.setFromAxisAngle(v2.set(.5,.6,.62).normalize(),2.6+k).multiply(q1);inc.q.copy(q2).slerp(q1,sm(u,.25,.97));
   const sx=30+4*Math.sin(k*2.3),sy=-31+3*Math.sin(k*1.7);inc.t.set(v1.x+w*w*sx+2*u*w*13,v1.y+w*w*sy-2*u*w*17,v1.z+w*w*46+2*u*w*36);
   const a=sm(f,0,.07)*sm(arr,.3,1);drawNt(inc,newBase(NP+k),C.neu,a,a,f>.38?tN[NP+k-J0]:null,COMP[newBase(NP+k)],1);tail(inc,a);st.dn=a;
  }else if(f<1){inc.q.copy(q1);inc.t.copy(v1);const u=sm(f,.52,.98),a=1-sm(f,.86,.99);
   v2.set(26*u*u+3*u,-27*u,16*u);atv(inc,PB,ppi[0]).add(v2);atv(inc,PG,ppi[1]).add(v2);
   if(f<.52){atv(nw,Pg,a1);stick(a1,ppi[0],.36*(1-sm(f,.46,.52)),C.P)}
   if(a>.02){stick(ppi[0],ppi[1],.36*a,C.P);ball(ppi[0],1.05*a,C.P);ball(ppi[1],1.05*a,C.P)}st.ppi=f>.54?a:0;
  }
  gl=sm(f,.42,.50)*(1-sm(f,.54,.70));
 }
 glow.visible=gl>.01;if(glow.visible){atv(nw,Pg,glow.position);const r=7+4*gl;glow.scale.set(r,r,1);glow.material.opacity=gl*.7}
 // ---- other dNTPs drifting by; now and then a wrong one tries the site and leaves
 if(mode==='ext')for(let i=0;i<5;i++){const o=free[i],p=o.ph,tt=T*.35,hx=(S.aspect<.9?[21,20,-31,22,-30]:[44,54,-46,62,-60])[i],hy=(S.aspect<.9?[-20,-37,-33,-6,-19]:[-10,-36,-31,-22,-20])[i],hz=[14,22,20,6,10][i];
  o.t.set(hx+5*Math.sin(tt*1.1+p)+2*Math.sin(tt*2.7+p),hy+4*Math.sin(tt*.9+p*2)+1.5*Math.sin(tt*2.3),hz+5*Math.cos(tt*.8+p));o.q.setFromAxisAngle(v2.set(Math.sin(p),Math.cos(p*2),.6).normalize(),tt*.9+p*3+.8*Math.sin(tt*1.3+p));
  if(k%3===1&&i===k%2&&newBase(NP+k)!==o.b){const v=Math.sin(Math.PI*clamp(f/.36));o.t.lerp(v2.set(9,-10,10),v*v*.78)}
  drawNt(o,o.b,C.neu,.92*arr,.9*arr,null,null,1);tail(o,.92*arr)}
 // ---- magnesium and enzyme
 taqG.visible=arr>.01;if(taqG.visible){const w=1-arr;taqG.position.set(105*w,-26*w,40*w);taqG.rotation.set(.5*w,-.8*w,.4*w);taqG.scale.setScalar(1+(S.reduced?0:Math.sin(S.t*.8)*.005));
  taqMats.forEach(m=>m.uniforms.open.value=sm(arr,.7,1));for(const M of PCR.taq.mg){a1.set(M[0],M[1],M[2]).add(taqG.position);ball(a1,1.35*sm(arr,.1,.6),C.Mg)}}
 // ---- strand direction marks
 const W=halfW(S),cx=centerX(S);
 if(!old){if(pN[-J0].t.x>cx-W-8||mode==='ann'){atom(pN[-J0],Pg.x,Pg.y+4.8,Pg.z,a3);mark(4,a3,0)}else{EX=cx;edge(pN,cx-W,4,W*.6)}atv(pN[j1-J0],Sg,a3);if(mode==='ann'){a3.x+=5;mark(5,a3,-1)}}
 if(mode==='ext'){atv(pN[j1-J0],Sg,a3);a3.y-=6;mark(5,a3,0)}
 EX=cx;edge(tN,cx-W,5,W*.6);edge(tN,cx+W,4,W*.6);if(old){edge(pN,cx-W,4,W*.6);edge(pN,cx+W,5,W*.6)}
 for(const k in parts)parts[k].done();badge.done();
}
const centerX=S=>{const port=S.aspect<.9; // phones: the view follows the zipping primer
 if(S.phase==='ext'||S.phase==='hold')return mix(port?-24:-35,viewX(S),sm(S.pe,0,.07));
 return port&&S.phase==='ann'?mix(mix(-35,-58,sm(S.pa,0,.25)),-24,sm(S.pa,.4,1)):-35};
const viewX=S=>S.aspect<.9?-6:-10,halfW=S=>S.aspect<.9?25:49;
let EX=0;
function mark(g,p,dy){a1.copy(p);a1.y+=dy;badge.add(g,a1,FAR,2.6,1)}
function edge(arr,x,g,R){ // 5' / 3' disc just outside a strand near the view edge, preferably where that strand faces up or down
 const inw=x<EX?1:-1;let best=-1,y=-1e9;for(let i=1;i<NJ-1;i++){atv(arr[i],Pg,a2);const e=(a2.x-x)*inw;if(e<0||e>R)continue;atom(arr[i],Pg.x,Pg.y+4.8,Pg.z,a3);const v=Math.abs(a3.y-a2.y)*4-e*.5;if(v>y){y=v;best=i}}
 if(best<0)return;atom(arr[best],Pg.x,Pg.y+4.8,Pg.z,a3);mark(g,a3,0)}

function labels(S){ // every anchor sits on the object it names
 const L=[],add=(id,v,prio)=>L.push({id,pos:[v.x,v.y,v.z],show:true,prio:prio||1}),W=halfW(S)*1.08,o=V(0,0,0),at=(arr,j,p)=>atv(arr[clamp(j,J0,J1)-J0],p,o).clone();
 const mid=j=>at(tN,j,V(-.5,0,0)),pickX=(arr,p,x)=>{let b=0,d=1e9;for(let j=J0+3;j<J1-3;j++){const e=Math.abs(arr[j-J0].t.x-x);if(e<d){d=e;b=j}}return at(arr,b,p)};
 if(st.mode==='den'){add('a_template',pickX(tN,Pg,-35+W*.45));let j=-1,e=1e9;for(let q=0;q<NP+8;q++){const x=tN[q-J0].t.x;if(wA[q-J0]>.95&&Math.abs(x+42)<e&&Math.abs(x+42)<W*.8){e=Math.abs(x+42);j=q}}if(j>=0)add('a_hbond',mid(j))}
 else if(st.mode==='ann'){const pickP=x=>{let b=0,d=1e9;for(let j=1;j<NP;j++){const e=Math.abs(pN[j-J0].t.x-x);if(e<d){d=e;b=j}}return at(pN,b,Sg)};add('a_template',pickX(tN,Pg,centerX(S)+W*.6));if(st.pa>.2)add('a_primer',pickP(centerX(S)+W*.25));if(st.zip>3.5)add('a_hbond',mid(Math.min(NP-1,Math.floor(st.zip)-3)))}
 else{const n0=NP+st.k,a=st.taq,vx=viewX(S);
  add('a_template',at(tN,n0+(S.aspect<.9?6:9),Pg));
  let jp=20;for(let j=NP-1;j>=0;j--)if(pN[j-J0].t.x<vx-W*.45){jp=j;break}
  if(pN[jp-J0].t.x>vx-W&&pN[jp-J0].t.x<-14)add('a_primer',at(pN,jp,Sg));
  if(st.k>0)add('a_new',at(pN,n0-Math.min(st.k,2),Sg));
  if(a>.9){add('a_taq',V(-2,-34,6));add('a_mg',V(...PCR.taq.mg[1]),2)}
  if(st.dn>.5)add('a_dntp',atv(inc,PG,o).clone());
  if(st.ppi>.4)add('a_ppi',ppi[1]);
  if(S.aspect>=.9)add('a_hbond',mid(n0-11),2)}
 return L}
PCR.scenes.active={group,init,update,labels,bg:'#212c34',
 view(S){const port=S.aspect<.9,ext=S.phase==='ext'||S.phase==='hold',e=ext?sm(S.pe,0,.07):0;
  return {target:[centerX(S),mix(0,1.5,e),0],theta:mix(-.18,-.22,e),phi:1.5,fitW:port?mix(58,60,e):mix(118,112,e),fitH:port?mix(60,80,e):mix(62,82,e)}},
 focus(){return [0,0,0]}
};
})();
