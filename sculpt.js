import * as T from './lib/three.module.min.js';
import {OrbitControls} from './lib/OrbitControls.js';
const $=s=>document.querySelector(s),wrap=$('#scview');
const R=new T.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';wrap.appendChild(R.domElement);
const S=new T.Scene();S.background=new T.Color('#0f172a');
const cam=new T.PerspectiveCamera(45,1,1,5000);const oc=new OrbitControls(cam,R.domElement);oc.enableDamping=true;
S.add(new T.HemisphereLight('#fff','#334155',2));const dl=new T.DirectionalLight('#fff',1.8);dl.position.set(150,300,200);S.add(dl);
const gh=new T.GridHelper(256,25.6,'#475569','#334155');S.add(gh);
let nx,ny,nz,p,V,ox=0,oy=0,mesh=null,map=[],tool='erode',brush=2,mirror=false,undo=[],col='#f97316',onDone=null,run=false;
const I=(i,j,k)=>i+nx*(j+ny*k),inb=(i,j,k)=>i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz,on=(i,j,k)=>inb(i,j,k)&&V[I(i,j,k)];
const exposed=(i,j,k)=>!on(i+1,j,k)||!on(i-1,j,k)||!on(i,j+1,k)||!on(i,j-1,k)||!on(i,j,k+1)||!on(i,j,k-1);
// voxel (i,j,k) : k = hauteur. Repère three : y vers le haut
const pos=(i,j,k)=>new T.Vector3((i+ox)*p,k*p+p/2,-(j+oy)*p);
// Agrandissement automatique de la grille : la position des billes existantes ne bouge pas
const MAXN=64;
function grow(i0,i1,j0,j1,k1){const ax=Math.max(0,-i0),bx=Math.max(0,i1-nx+1),ay=Math.max(0,-j0),by=Math.max(0,j1-ny+1),bz=Math.max(0,k1-nz+1);
if(!(ax||bx||ay||by||bz))return[0,0];const NX=nx+ax+bx,NY=ny+ay+by,NZ=nz+bz,cap=Math.min(MAXN,Math.floor(256/p));
if(NX>cap||NY>cap||NZ>cap){toast('Limite atteinte : '+cap+' billes par côté (plateau 256 mm)');return null}
const W=new Uint8Array(NX*NY*NZ);for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)W[(i+ax)+NX*((j+ay)+NY*k)]=V[I(i,j,k)];
nx=NX;ny=NY;nz=NZ;ox-=ax;oy-=ay;V=W;reset();return[ax,ay]}
let tt;function toast(m){const e=$('#sccount');e.textContent=m;clearTimeout(tt);tt=setTimeout(()=>rebuild(),2000)}
const snap=()=>({V:V.slice(),nx,ny,nz,ox,oy}),restore=u=>{({V,nx,ny,nz,ox,oy}=u);reset();fall.length=0;rebuild()};
function reset(){if(mesh){S.remove(mesh);mesh.dispose();mesh=null}cap=0}
function block(shape){reset();ox=-(nx-1)/2;oy=-(ny-1)/2;V=new Uint8Array(nx*ny*nz);const cx=(nx-1)/2,cy=(ny-1)/2,cz=(nz-1)/2;
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const u=(i-cx)/(nx/2),v=(j-cy)/(ny/2),w=(k-cz)/(nz/2);
V[I(i,j,k)]=shape=='sphere'?(u*u+v*v+w*w<=1.02):shape=='cyl'?(u*u+v*v<=1.02):1}}
const beadHi=new T.IcosahedronGeometry(1,1),beadLo=new T.IcosahedronGeometry(1,0),mat=new T.MeshStandardMaterial({color:'#f97316',roughness:.5});let cap=0;const M4=new T.Matrix4();
function rebuild(){map=[];for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(V[I(i,j,k)]&&exposed(i,j,k))map.push([i,j,k]);
if(!mesh||cap<map.length){if(mesh){S.remove(mesh);mesh.dispose()}cap=Math.max(map.length,nx*ny*nz>>1,64);mesh=new T.InstancedMesh(nx*ny*nz>20000?beadLo:beadHi,mat,cap);mesh.frustumCulled=false;S.add(mesh)}
mat.color.set(col);const sc=p*.55;map.forEach((v,n)=>{const q=pos(...v);M4.makeScale(sc,sc,sc).setPosition(q);mesh.setMatrixAt(n,M4)});mesh.count=map.length;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
let tot=0;for(let n=0;n<V.length;n++)tot+=V[n];$('#sccount').textContent=tot+' billes'}
function frame(){const h=Math.max(nx,ny,nz)*p;oc.target.set(0,nz*p/2,0);const a=Math.max(1,1/(cam.aspect||1));cam.position.set(h*1.4*a,h*1.2*a,h*1.7*a)}
// Pinceau
function hit(e){const r=R.domElement.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),cam);return rc.intersectObject(mesh)[0]}
// Érosion : seules les billes de la surface au début du trait peuvent tomber (une couche par passage)
let surf=null;function snapSurface(){surf=new Uint8Array(V.length);for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(V[I(i,j,k)]&&exposed(i,j,k))surf[I(i,j,k)]=1}
function apply(h){const [i0,j0,k0]=map[h.instanceId];let c=[i0,j0,k0],val=0,ch=false;
if(tool=='add'){const n=h.point.clone().sub(pos(i0,j0,k0)).normalize();let d=null,best=-2;
// côté libre le plus proche du point touché (repère voxel : x, -z, y)
for(const q of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){if(on(i0+q[0],j0+q[1],k0+q[2])||k0+q[2]<0)continue;const sc=q[0]*n.x-q[1]*n.z+q[2]*n.y;if(sc>best){best=sc;d=q}}
if(!d)return;c=[i0+d[0],j0+d[1],k0+d[2]];val=1}
const b=brush-1,pts=[c];if(mirror)pts.push([Math.round(-c[0]-2*ox),c[1],c[2]]);
if(val==1){let i0=1e9,i1=-1e9,j0=1e9,j1=-1e9,k1=-1e9;pts.forEach(([ci,cj,ck])=>{i0=Math.min(i0,ci-b);i1=Math.max(i1,ci+b);j0=Math.min(j0,cj-b);j1=Math.max(j1,cj+b);k1=Math.max(k1,ck+b)});
const g=grow(i0,i1,j0,j1,k1);if(!g)return;if(g[0]||g[1])pts.forEach(q=>{q[0]+=g[0];q[1]+=g[1]})}
pts.forEach(([ci,cj,ck])=>{for(let k=ck-b;k<=ck+b;k++)for(let j=cj-b;j<=cj+b;j++)for(let i=ci-b;i<=ci+b;i++){if(!inb(i,j,k))continue;if((i-ci)**2+(j-cj)**2+(k-ck)**2>b*b+.5)continue;const n=I(i,j,k);
if(val==0){if(V[n]&&surf&&surf[n]){V[n]=0;ch=true}}else if(!V[n]){V[n]=1;ch=true}}});
if(ch)dirty=true}
// Gravité : les billes non reliées au plateau (couche du bas) par une face tombent
const fall=[];let fallMesh=null;const FALLMAX=4000;
function gravity(){const seen=new Uint8Array(V.length),q=new Int32Array(V.length);let h=0,t=0;
for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const n=I(i,j,0);if(V[n]){seen[n]=1;q[t++]=n}}
const sxy=nx*ny;while(h<t){const n=q[h++],i=n%nx,j=((n/nx)|0)%ny,k=(n/sxy)|0;
const nb=[i>0?n-1:-1,i<nx-1?n+1:-1,j>0?n-nx:-1,j<ny-1?n+nx:-1,k>0?n-sxy:-1,k<nz-1?n+sxy:-1];for(const m of nb)if(m>=0&&V[m]&&!seen[m]){seen[m]=1;q[t++]=m}}
let any=false;for(let n=0;n<V.length;n++)if(V[n]&&!seen[n]){V[n]=0;any=true;if(fall.length<FALLMAX){const i=n%nx,j=((n/nx)|0)%ny,k=(n/sxy)|0;
fall.push({p:pos(i,j,k),v:new T.Vector3((Math.random()-.5)*20,Math.random()*15,(Math.random()-.5)*20),t:0})}}return any}
function stepFall(dt){if(!fall.length){if(fallMesh)fallMesh.count=0;return}
if(!fallMesh||fallMesh.userData.cap<fall.length){if(fallMesh){S.remove(fallMesh);fallMesh.dispose()}fallMesh=new T.InstancedMesh(beadHi,mat,FALLMAX);fallMesh.userData.cap=FALLMAX;fallMesh.frustumCulled=false;S.add(fallMesh)}
const r=p*.55;for(let n=fall.length-1;n>=0;n--){const f=fall[n];f.t+=dt;f.v.y-=600*dt;f.p.addScaledVector(f.v,dt);if(f.p.y<r){f.p.y=r;f.v.y*=-.35;f.v.x*=.8;f.v.z*=.8}if(f.t>1.6)fall.splice(n,1)}
fall.forEach((f,n)=>{const s=r*Math.max(0,Math.min(1,(1.6-f.t)/.5));M4.makeScale(s,s,s).setPosition(f.p);fallMesh.setMatrixAt(n,M4)});fallMesh.count=fall.length;fallMesh.instanceMatrix.needsUpdate=true}
let painting=false,last=0,lp=null,sp=null,t0=0,fingers=new Set(),lazy=14;
let dirty=false;function paintAt(x,y){const h=hit({clientX:x,clientY:y});if(h){apply(h);if(dirty){dirty=false;if(tool=='erode')gravity();rebuild()}}}
function stroke(a,b){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),st=Math.max(1,Math.ceil(d/8));for(let n=1;n<=st;n++)paintAt(a[0]+(b[0]-a[0])*n/st,a[1]+(b[1]-a[1])*n/st)}
R.domElement.addEventListener('pointerdown',e=>{fingers.add(e.pointerId);if(fingers.size>1){if(painting&&e.timeStamp-t0<600&&undo.length)restore(undo.pop());painting=false;return}
if(tool=='orbit')return;undo.push(snap());if(undo.length>30)undo.shift();snapSurface();painting=true;t0=e.timeStamp;sp=[e.clientX,e.clientY];lp=sp.slice();paintAt(...sp)});
// Lissage « pinceau paresseux » : le point de travail suit le doigt à distance fixe, ce qui gomme les tremblements
R.domElement.addEventListener('pointermove',e=>{if(!painting||fingers.size>1)return;const raw=[e.clientX,e.clientY];
if(lazy){const dx=raw[0]-sp[0],dy=raw[1]-sp[1],d=Math.hypot(dx,dy);if(d>lazy){const k=(d-lazy)/d;sp=[sp[0]+dx*k,sp[1]+dy*k]}}else sp=raw;
const t=performance.now();if(t-last<30)return;last=t;stroke(lp,sp);lp=sp.slice()});
const up=e=>{fingers.delete(e.pointerId);if(!fingers.size){if(painting&&lp&&sp&&Math.hypot(sp[0]-lp[0],sp[1]-lp[1])>1)stroke(lp,sp);painting=false;surf=null}};['pointerup','pointercancel'].forEach(t=>R.domElement.addEventListener(t,up));
function setTool(t){tool=t;document.querySelectorAll('#sc [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool==t));
if(t=='orbit'){oc.touches.ONE=T.TOUCH.ROTATE;oc.mouseButtons.LEFT=T.MOUSE.ROTATE}else{oc.touches.ONE=null;oc.mouseButtons.LEFT=null}}
document.querySelectorAll('#sc [data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
document.querySelectorAll('#sc [data-brush]').forEach(b=>b.onclick=()=>{brush=+b.dataset.brush;document.querySelectorAll('#sc [data-brush]').forEach(x=>x.classList.toggle('on',x==b))});
$('#sclazy').onclick=()=>{lazy={0:14,14:30,30:0}[lazy];$('#sclazy').textContent='Lissage : '+{0:'non',14:'doux',30:'fort'}[lazy]};
$('#scmirror').onclick=()=>{mirror=!mirror;$('#scmirror').textContent='Miroir X : '+(mirror?'oui':'non')};
$('#scundo').onclick=()=>{if(undo.length)restore(undo.pop())};
$('#sccol').oninput=e=>{col=e.target.value;mat.color.set(col)};
$('#scparams').onclick=()=>{['nx','ny','nz','p'].forEach(k=>$('#sc_'+k).value=({nx,ny,nz,p})[k]);const q=$('#scp');q.style.display=q.style.display=='grid'?'none':'grid';size()};
$('#scnew').onclick=()=>{if(!confirm('Recréer le bloc ? Les modifications seront perdues.'))return;nx=lim($('#sc_nx').value);ny=lim($('#sc_ny').value);nz=lim($('#sc_nz').value);p=Math.max(.4,+$('#sc_p').value||2);undo=[];block($('#sc_shape').value);rebuild();frame();$('#scp').style.display='none';size()};
const lim=v=>Math.min(40,Math.max(2,Math.round(+v)||16));
// Export STL binaire, Z vers le haut (pour Bambu Studio)
function stl(kind,name){const tris=[];const P=(i,j,k)=>[i*p,j*p,k*p];
if(kind=='cube'){const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!V[I(i,j,k)])continue;for(const [a,b,c] of F){if(on(i+a,j+b,k+c))continue;
const ax=a?0:b?1:2,u=(ax+1)%3,w=(ax+2)%3,o=[i,j,k],base=o.slice();if((a||b||c)>0)base[ax]+=1;const q=[];for(const [s,t] of [[0,0],[1,0],[1,1],[0,1]]){const v=base.slice();v[u]+=s;v[w]+=t;q.push(P(...v))}
const pos=(a||b||c)>0;tris.push(pos?[q[0],q[1],q[2]]:[q[0],q[2],q[1]],pos?[q[0],q[2],q[3]]:[q[0],q[3],q[2]])}}}
else{const g=new T.IcosahedronGeometry(p*.6,1).toNonIndexed(),a=g.attributes.position.array;
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!V[I(i,j,k)]||!exposed(i,j,k))continue;const c=[(i+.5)*p,(j+.5)*p,(k+.5)*p];
for(let n=0;n<a.length;n+=9){const t=[];for(let m=0;m<9;m+=3)t.push([c[0]+a[n+m],c[1]-a[n+m+2],c[2]+a[n+m+1]]);tris.push(t)}}}
if(!tris.length){alert('Sculpture vide');return}
const buf=new ArrayBuffer(84+tris.length*50),dv=new DataView(buf);dv.setUint32(80,tris.length,true);let o=84;
for(const t of tris){const e1=t[1].map((x,n)=>x-t[0][n]),e2=t[2].map((x,n)=>x-t[0][n]),nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],l=Math.hypot(...nn)||1;
nn.forEach(x=>{dv.setFloat32(o,x/l,true);o+=4});t.forEach(v=>v.forEach(x=>{dv.setFloat32(o,x,true);o+=4}));o+=2}
const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([buf],{type:'model/stl'}));el.download=(name||'sculpture').replace(/[^\w\-]+/g,'_')+'_'+kind+'.stl';el.click()}
$('#scstl').onclick=()=>stl($('#sckind').value,$('#f').name.value);
const pack=()=>{let s='';for(let n=0;n<V.length;n+=8){let b=0;for(let m=0;m<8;m++)if(V[n+m])b|=1<<m;s+=String.fromCharCode(b)}return btoa(s)};
const unpack=(b64,len)=>{const s=atob(b64),v=new Uint8Array(len);for(let n=0;n<len;n++)v[n]=(s.charCodeAt(n>>3)>>(n&7))&1;return v};
function thumb(){const box=new T.Box3().setFromObject(mesh),c=box.getCenter(new T.Vector3()),r=Math.max(box.getSize(new T.Vector3()).length()/2,5);
const tc=new T.PerspectiveCamera(40,4/3,1,5000);tc.position.copy(c).add(new T.Vector3(1,.8,1.1).normalize().multiplyScalar(r/Math.sin(T.MathUtils.degToRad(17))));tc.lookAt(c);
const pr=R.getPixelRatio();R.setPixelRatio(1);R.setSize(640,480,false);R.render(S,tc);const u=R.domElement.toDataURL('image/jpeg',.8);R.setPixelRatio(pr);size();return u}
$('#scok').onclick=()=>{const d={nx,ny,nz,ox,oy,p,c:col,v:pack(),img:thumb()};close();onDone&&onDone(d)};
$('#scx').onclick=()=>close();
function size(){const r=wrap.getBoundingClientRect();if(!r.width||!r.height)return;R.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}
new ResizeObserver(size).observe(wrap);
let lt=performance.now();function loop(){if(!run)return;const now=performance.now(),dt=Math.min(.05,(now-lt)/1000);lt=now;stepFall(dt);oc.update();R.render(S,cam);requestAnimationFrame(loop)}
function close(back){run=false;$('#sc').style.display='none';if(!back&&history.state?.sc)history.back()}
addEventListener('popstate',()=>{if($('#sc').style.display=='flex')close(true)});
function load(d){nx=d?.nx||16;ny=d?.ny||16;nz=d?.nz||16;p=d?.p||3;col=d?.c||'#f97316';$('#sccol').value=col;reset();ox=d?.ox??-(nx-1)/2;oy=d?.oy??-(ny-1)/2;V=d?.v?unpack(d.v,nx*ny*nz):null;if(!V)block('cube');
['nx','ny','nz','p'].forEach(k=>$('#sc_'+k).value=({nx,ny,nz,p})[k]);undo=[];rebuild();frame()}
export function open(d,cb){onDone=cb;$('#sc').style.display='flex';history.pushState({sc:1},'');size();load(d);setTool('erode');run=true;loop()}
export function stlFrom(d,name,kind){load(d);stl(kind||'bille',name)}
