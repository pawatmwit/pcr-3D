/* Level 2, steps 10-12: DNA in the agarose mesh. 1 unit = 1 nm, box about 400 nm wide, drawn schematically:
   contour lengths keep the true ratio (593 bp = 202 nm, 447 bp = 152 nm); the double helix is drawn 3-4 times too thick.
   Every fragment follows its own path between the fibres, head first, toward +x (the + electrode). */
(function(){
window.PCR=window.PCR||{scenes:{}};
const BG='#212c34',TAU=Math.PI*2;
const cl=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const col=h=>new THREE.Color(h).convertSRGBToLinear(),lin=h=>{const c=col(h);return[c.r,c.g,c.b]},mixc=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
let sd=20;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
const group=new THREE.Group();let C;
const DS=2.6,PITCH=13,RR=2.5,ROPE=.95,RS=1.7,NZ=Math.round(202/RS),NW=Math.round(152/RS);  // step of the path finder; step of the drawn chain; drawn helix pitch, radius, rope thickness
const fibres=[];                                                                        // sampled points [x,y,z,r] used by the path finder
let chains=[],segM,rungM,etM,glowM,etMat,glowMat,ropeMat,nS=0,nR=0,nE=0;

function gel(){ // random network of fibre bundles: nodes joined to near neighbours, drawn as tapering bent tubes with rounded joints
  const nodes=[],X=235,Y=135,Z0=-135,Z1=70;let tries=0;
  while(nodes.length<125&&tries++<4000){const p=[(rnd()*2-1)*X,(rnd()*2-1)*Y,mix(Z0,Z1,rnd())];if(p[2]>20&&Math.abs(p[1])<60&&rnd()<.85)continue;if(nodes.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])>37))nodes.push(p)}
  const links=new Set(),deg=nodes.map(()=>0);
  nodes.forEach((p,i)=>{const o=nodes.map((q,j)=>[Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]),j]).filter(e=>e[1]!==i).sort((a,b)=>a[0]-b[0]);let m=0;for(const e of o){if(m>=2||e[0]>85)break;const j=e[1],k=i<j?i+'_'+j:j+'_'+i;if(links.has(k)){m++;continue}if(deg[j]>3)continue;links.add(k);deg[i]++;deg[j]++;m++}});
  const pos=[],nor=[],colr=[],a=lin('#cfd3c6'),b=lin('#a9b5b4');
  const tube=(pts,r0,shade)=>{const cv=new THREE.CatmullRomCurve3(pts),g=new THREE.TubeGeometry(cv,9,1,7),P=g.attributes.position,Nn=g.attributes.normal,rows=10,cols=8;
    for(let i=0;i<rows;i++){const u=i/(rows-1),r=mix(r0*(1+.07*Math.sin(u*9+r0*5)),5.1,Math.pow(Math.abs(2*u-1),3)),c=cv.getPointAt(u);for(let j=0;j<cols;j++){const q=i*cols+j;P.setXYZ(q,c.x+Nn.getX(q)*r,c.y+Nn.getY(q)*r,c.z+Nn.getZ(q)*r)}fibres.push([c.x,c.y,c.z,r])}
    add(g.toNonIndexed(),shade)};
  const add=(g,shade)=>{pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);const c=mixc(a,b,shade);for(let i=0;i<g.attributes.position.count;i++)colr.push(...c)};
  links.forEach(k=>{const [i,j]=k.split('_').map(Number),p=nodes[i],q=nodes[j],s=rnd(),mid=[0,1,2].map(n=>(p[n]+q[n])/2+(rnd()*2-1)*10);tube([new THREE.Vector3(...p),new THREE.Vector3(...mid),new THREE.Vector3(...q)],2.5+rnd()*1.7,s)});
  // strands that leave the box, so that the mesh does not look cut
  nodes.forEach((p,i)=>{if(Math.abs(p[0])>170||Math.abs(p[1])>90){const o=[p[0]*1.45+(rnd()-.5)*40,p[1]*1.5+(rnd()-.5)*40,p[2]+(rnd()-.5)*60];tube([new THREE.Vector3(...p),new THREE.Vector3((p[0]+o[0])/2,(p[1]+o[1])/2+12,(p[2]+o[2])/2),new THREE.Vector3(...o)],3+rnd()*1.2,rnd())}
    if(deg[i]){const g=new THREE.IcosahedronGeometry(5.25,1),n=g.attributes.normal,q=g.attributes.position;for(let k=0;k<q.count;k++)n.setXYZ(k,q.getX(k)/5.25,q.getY(k)/5.25,q.getZ(k)/5.25);g.translate(...p);add(g,rnd())}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));
  group.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0})))}

/* fibre points sorted into slabs along x, to keep the path finder fast */
const slabs={};function near(x){const k=Math.round(x/20);return slabs[k]||(slabs[k]=fibres.filter(f=>Math.abs(f[0]-k*20)<29))}
/* walk from the waiting zone (loose coil on the left) through the pores; returns points every DS nm plus a smooth frame */
function path(x0,y0,z0,coil,len){const n=Math.ceil(len/DS),P=new Float32Array(n*3);let x=x0,y=y0,z=z0,dx=.6,dy=rnd()-.5,dz=rnd()-.5,w1=rnd()*TAU,w2=rnd()*TAU;
  for(let i=0;i<n;i++){P[i*3]=x;P[i*3+1]=y;P[i*3+2]=z;const s=i*DS,wait=1-ss(coil*.8,coil*1.1,s);
    let ax=mix(.075,.0,wait),ay=.05*Math.sin(s*.047+w1)*(1-.3*wait),az=.045*Math.cos(s*.039+w2);
    if(wait>0){const a=s*.055+w1;ax+=wait*(.075*Math.cos(a)+(x0-x)*.0016);ay+=wait*(.085*Math.sin(a)+(y0-y)*.002);az+=wait*(.05*Math.sin(s*.031+w2)+(z0-z)*.002)}
    ay-=(y-y0)*.0006+Math.sign(y)*Math.max(0,Math.abs(y)-70)*.004;az-=(z-z0)*.0012+(z>38?(z-38)*.006:0);
    for(const f of near(x+dx*9)){const ux=x+dx*9-f[0],uy=y+dy*9-f[1],uz=z+dz*9-f[2],d=Math.hypot(ux,uy,uz),R=f[3]+11;if(d<R){const k=.34*(1-d/R)/(d||1);ax+=ux*k;ay+=uy*k;az+=uz*k}}
    dx+=ax;dy+=ay;dz+=az;const L=Math.hypot(dx,dy,dz)||1;dx/=L;dy/=L;dz/=L;x+=dx*DS;y+=dy*DS;z+=dz*DS}
  for(let it=0;it<5;it++)for(let i=1;i<n-1;i++)for(let k=0;k<3;k++)P[i*3+k]=.25*P[i*3-3+k]+.5*P[i*3+k]+.25*P[i*3+3+k];
  const N=new Float32Array(n*3),B=new Float32Array(n*3),t=new THREE.Vector3(),m=new THREE.Vector3(.1,1,.2),b=new THREE.Vector3();
  for(let i=0;i<n;i++){const a=Math.max(0,i-1)*3,c=Math.min(n-1,i+1)*3;t.set(P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]).normalize();m.addScaledVector(t,-m.dot(t)).normalize();b.crossVectors(t,m);N.set([m.x,m.y,m.z],i*3);B.set([b.x,b.y,b.z],i*3)}
  return{P,N,B,n}}

function inst(g,m,n,c){const o=new THREE.InstancedMesh(g,m,n);if(c){o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);o.instanceColor.setUsage(THREE.DynamicDrawUsage)}o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.frustumCulled=false;o.count=0;group.add(o);return o}
function bar(M,k,ax,ay,az,bx,by,bz,r,e){const m=M.instanceMatrix.array,o=k*16,dx=bx-ax,dy=by-ay,dz=bz-az,L=Math.hypot(dx,dy,dz)||1e-6,ux=dx/L,uy=dy/L,uz=dz/L;let px,py,pz;if(Math.abs(uy)<.9){px=-uz;py=0;pz=ux}else{px=0;py=uz;pz=-uy}const q=Math.hypot(px,py,pz);px/=q;py/=q;pz/=q;
  m[o]=px*r;m[o+1]=py*r;m[o+2]=pz*r;m[o+3]=0;m[o+4]=dx*e;m[o+5]=dy*e;m[o+6]=dz*e;m[o+7]=0;m[o+8]=(py*uz-pz*uy)*r;m[o+9]=(pz*ux-px*uz)*r;m[o+10]=(px*uy-py*ux)*r;m[o+11]=0;m[o+12]=(ax+bx)/2;m[o+13]=(ay+by)/2;m[o+14]=(az+bz)/2;m[o+15]=1}

const fr=[0,0,0,0,0,0,0,0,0];
function at(c,s){const u=Math.max(0,Math.min(c.n-1.001,s/DS)),i=Math.floor(u)*3,f=u-Math.floor(u);for(let k=0;k<3;k++){fr[k]=mix(c.P[i+k],c.P[i+3+k],f);fr[3+k]=mix(c.N[i+k],c.N[i+3+k],f);fr[6+k]=mix(c.B[i+k],c.B[i+3+k],f)}}
/* distance of the head along its path at run progress p. Long ones get caught: they stop, slip back a little, and go on. */
function headAt(c,p){const u=ss(-.06,.06,p)*p;let d=u;for(const h of c.hooks){const x=(p-h[0])/h[1];d-=h[2]*(ss(0,1,x)-ss(1,2.2,x)*.65)}return c.len+Math.max(0,d)*c.run}

PCR.scenes.pores={group,bg:BG,fog:{color:BG,near:.8,far:1.75},
init(){C={Z:lin('#6fa8dc'),W:lin('#e58aa5'),or:lin('#e98a3c'),glow:lin('#ff9d3f'),cream:lin('#e8e0cc')};
  gel();
  // start places: y, z. Kind alternates W, Z; the first of each carries the label
  const spec=[['W',6,34,-128],['Z',-34,30,-132],['Z',48,14,-175],['W',-66,8,-165],['W',30,-16,-118],['Z',-8,-24,-180],['W',76,-32,-135],['Z',-80,-42,-140],['W',-38,-64,-182],['Z',28,-74,-150]];
  chains=spec.map((e,i)=>{const L=(e[0]==='Z'?NZ:NW)*RS,W=e[0]==='W',c=path(e[3],e[1],e[2],L,L+420);c.kind=e[0];c.len=L;c.ns=W?NW:NZ;c.run=(W?305:222)+(i%3)*12;c.ph=i*1.7;
    c.hooks=W?[[.45+.05*(i%3),.07,.03]]:[[.2+.05*(i%3),.12,.085],[.58+.06*(i%2),.12,.085]];return c});
  // same chain but blue and long for a ZZ bird
  chains.slice().forEach((c,i)=>{if(c.kind==='W'){const e=spec[i],L=NZ*RS,z=path(e[3],e[1],e[2],L,L+420);z.kind='Z2';z.len=L;z.ns=NZ;z.run=228+(i%3)*12;z.ph=i*1.7;z.hooks=[[.24+.05*(i%3),.12,.085],[.62,.12,.085]];chains.push(z)}});
  const cap=10*(NZ+2);ropeMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8,metalness:0});
  segM=inst(new THREE.CylinderGeometry(1,1,1,7,1,true),ropeMat,cap*2,true);rungM=inst(new THREE.CylinderGeometry(1,1,1,5,1,true),new THREE.MeshStandardMaterial({color:col('#d9d0ba'),roughness:.9}),cap*2);
  etMat=new THREE.MeshStandardMaterial({color:col('#e98a3c'),roughness:.7,emissive:col('#ff8a2a'),emissiveIntensity:.15});etM=inst(new THREE.BoxGeometry(1,1,1),etMat,cap);
  const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.42)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);
  glowMat=new THREE.PointsMaterial({map:new THREE.CanvasTexture(cv),color:col('#ff9238'),size:42,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,fog:false});
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cap*3),3).setUsage(THREE.DynamicDrawUsage));glowM=new THREE.Points(gg,glowMat);glowM.frustumCulled=false;group.add(glowM);
  this.hemi=new THREE.HemisphereLight(col('#fff1dc'),col('#51606b'),.78);this.key=new THREE.DirectionalLight(col('#fff4e2'),.72);this.key.position.set(-80,160,200);group.add(this.hemi,this.key)},
update(S){const p=S.step<11?0:S.step>11?1:S.p,T=S.reduced?0:S.t,run=S.step===11?1:0,uv=S.step>=12?ss(0,.45,S.p):0,zz=S.sex==='ZZ';nS=nR=nE=0;
  const gp=glowM.geometry.attributes.position.array,cz=mixc(C.Z,C.glow,.22*uv),cw=mixc(C.W,C.glow,.22*uv),cz2=mixc(cz,[1,1,1],.22),cw2=mixc(cw,[1,1,1],.22);
  for(const c of chains){if(zz?c.kind==='W':c.kind==='Z2')continue;
    const W=c.kind==='W',h=headAt(c,p)+(S.step===10?3*Math.sin(.6*T+c.ph):0),n=c.ns,ca=W?cw:cz,cb=W?cw2:cz2,wag=S.step===12?.25:1;let a0,a1,a2,b0,b1,b2;
    for(let k=0;k<=n;k++){const s=h-c.len+k*RS;at(c,Math.max(0,s));
      const w1=wag*(1.5*Math.sin(k*.14+c.ph+1.7*T)+.8*Math.sin(k*.31-2.3*T)),w2=wag*1.4*Math.cos(k*.12+c.ph*2-1.4*T),x=fr[0]+fr[3]*w1+fr[6]*w2,y=fr[1]+fr[4]*w1+fr[7]*w2,z=fr[2]+fr[5]*w1+fr[8]*w2;
      const t=k*RS/PITCH*TAU,u=t+146*Math.PI/180,e=Math.cos(t)*RR,f=Math.sin(t)*RR,g=Math.cos(u)*RR,q=Math.sin(u)*RR;                // right-handed: tangent x N = B
      const A0=x+fr[3]*e+fr[6]*f,A1=y+fr[4]*e+fr[7]*f,A2=z+fr[5]*e+fr[8]*f,B0=x+fr[3]*g+fr[6]*q,B1=y+fr[4]*g+fr[7]*q,B2=z+fr[5]*g+fr[8]*q;
      if(k){bar(segM,nS,a0,a1,a2,A0,A1,A2,ROPE,1.22);segM.instanceColor.array.set(ca,nS*3);nS++;bar(segM,nS,b0,b1,b2,B0,B1,B2,ROPE,1.22);segM.instanceColor.array.set(cb,nS*3);nS++}
      const mid=k%9===4;if(!mid)bar(rungM,nR++,A0,A1,A2,B0,B1,B2,.5,1);
      else{ // ethidium: a flat plate in the stack of base pairs
        let dx=B0-A0,dy=B1-A1,dz=B2-A2;const L=Math.hypot(dx,dy,dz);dx/=L;dy/=L;dz/=L;const nx=fr[4]*fr[8]-fr[5]*fr[7],ny=fr[5]*fr[6]-fr[3]*fr[8],nz=fr[3]*fr[7]-fr[4]*fr[6],vx=ny*dz-nz*dy,vy=nz*dx-nx*dz,vz=nx*dy-ny*dx,m=etM.instanceMatrix.array,o=nE*16,l=6.6,wd=4.4,th=1.15;
        m[o]=dx*l;m[o+1]=dy*l;m[o+2]=dz*l;m[o+3]=0;m[o+4]=nx*th;m[o+5]=ny*th;m[o+6]=nz*th;m[o+7]=0;m[o+8]=vx*wd;m[o+9]=vy*wd;m[o+10]=vz*wd;m[o+11]=0;m[o+12]=x;m[o+13]=y;m[o+14]=z;m[o+15]=1;gp[nE*3]=x;gp[nE*3+1]=y;gp[nE*3+2]=z;nE++;
        if((c===chains[0]&&!zz||c===chains[1]&&zz)&&k===Math.floor(n*.55/9)*9+4){this.et=[x,y,z]}}
      a0=A0;a1=A1;a2=A2;b0=B0;b1=B1;b2=B2;if(k===Math.floor(n*.8)){const l=c.lab||(c.lab=[0,0,0]);l[0]=x;l[1]=y;l[2]=z}}}
  segM.count=nS;rungM.count=nR;etM.count=nE;[segM,rungM,etM].forEach(m=>m.instanceMatrix.needsUpdate=true);segM.instanceColor.needsUpdate=true;glowM.geometry.setDrawRange(0,nE);glowM.geometry.attributes.position.needsUpdate=true;
  glowM.visible=uv>0;glowMat.opacity=.75*uv*(S.reduced?1:.94+.06*Math.sin(3*T));etMat.emissiveIntensity=mix(.15,1.1,uv);this.hemi.intensity=mix(.78,.34,uv);this.key.intensity=mix(.72,.3,uv);ropeMat.emissive.copy(etMat.emissive);ropeMat.emissiveIntensity=.16*uv;
},
view(S){const p=S.aspect<.9,x=p?(S.step<11?-95:S.step>11?35:mix(-95,35,ss(0,1,S.p))):-5;return{target:[x,0,0],theta:-.16,phi:1.42,fitW:p?225:385,fitH:p?300:205}},
focus(S){const c=chains[S.sex==='ZZ'?1:0];return c&&c.lab?c.lab.slice():[0,0,0]},
labels(S){const L=[],add=(id,p,prio)=>{if(p)L.push({id,pos:[p[0],p[1],p[2]],show:true,prio:prio||1})},zz=S.sex==='ZZ';
  add('p_long',chains[1].lab);if(!zz)add('p_short',chains[0].lab);add('p_etbr',this.et,S.step===12?1:2);add('p_agarose',this.fib(S.aspect<.9&&S.step<12?(S.step<11?-80:-25):S.aspect<.9?40:20));const v=this.view(S);add('p_dir',[v.target[0]+v.fitW*.42,-v.fitH*.02,0]);return L},
fib(x){ // a fibre point near the front, upper middle of the view
  const m=this._f||(this._f={});if(!m[x]){let b=1e9;for(const f of fibres){const d=Math.hypot(f[0]-x,f[1]-62,(f[2]-25)*.6);if(d<b){b=d;m[x]=f}}}return m[x]}
};
})();
