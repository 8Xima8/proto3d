import * as T from './lib/three.module.min.js';
import {OrbitControls} from './lib/OrbitControls.js';
const $=s=>document.querySelector(s),wrap=$('#scview');
const R=new T.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';wrap.appendChild(R.domElement);
const S=new T.Scene();S.background=new T.Color('#0f172a');
const cam=new T.PerspectiveCamera(45,1,1,5000);const oc=new OrbitControls(cam,R.domElement);oc.enableDamping=true;
S.add(new T.HemisphereLight('#fff','#334155',2));const dl=new T.DirectionalLight('#fff',1.8);dl.position.set(150,300,200);S.add(dl);
const gh=new T.GridHelper(256,25.6,'#475569','#334155');S.add(gh);
let nx,ny,nz,p,V,mesh=null,map=[],tool='erode',brush=2,mirror=false,undo=[],col='#f97316',onDone=null,run=false;
const I=(i,j,k)=>i+nx*(j+ny*k),inb=(i,j,k)=>i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz,on=(i,j,k)=>inb(i,j,k)&&V[I(i,j,k)];
const exposed=(i,j,k)=>!on(i+1,j,k)||!on(i-1,j,k)||!on(i,j+1,k)||!on(i,j-1,k)||!on(i,j,k+1)||!on(i,j,k-1);
// voxel (i,j,k) : k = hauteur. Repère three : y vers le haut
const pos=(i,j,k)=>new T.Vector3((i-(nx-1)/2)*p,k*p+p/2,-(j-(ny-1)/2)*p);
function block(shape){V=new Uint8Array(nx*ny*nz);const cx=(nx-1)/2,cy=(ny-1)/2,cz=(nz-1)/2;
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const u=(i-cx)/(nx/2),v=(j-cy)/(ny/2),w=(k-cz)/(nz/2);
V[I(i,j,k)]=shape=='sphere'?(u*u+v*v+w*w<=1.02):shape=='cyl'?(u*u+v*v<=1.02):1}}
function rebuild(){if(mesh){S.remove(mesh);mesh.geometry.dispose()}map=[];
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(V[I(i,j,k)]&&exposed(i,j,k))map.push([i,j,k]);
mesh=new T.InstancedMesh(new T.IcosahedronGeometry(p*.55,1),new T.MeshStandardMaterial({color:col,roughness:.5,flatShading:false}),Math.max(map.length,1));
const m=new T.Matrix4();map.forEach((v,n)=>{m.makeTranslation(pos(...v));mesh.setMatrixAt(n,m)});mesh.count=map.length;S.add(mesh);$('#sccount').textContent=V.reduce((a,b)=>a+b,0)+' billes'}
function frame(){const h=Math.max(nx,ny,nz)*p;oc.target.set(0,nz*p/2,0);const a=Math.max(1,1/(cam.aspect||1));cam.position.set(h*1.4*a,h*1.2*a,h*1.7*a)}
// Pinceau
function hit(e){const r=R.domElement.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),cam);return rc.intersectObject(mesh)[0]}
function apply(h){const [i0,j0,k0]=map[h.instanceId];let c=[i0,j0,k0],val=0,ch=false;
if(tool=='add'){const n=h.face.normal.clone();const d=[Math.round(n.x),-Math.round(n.z),Math.round(n.y)];c=[i0+d[0],j0+d[1],k0+d[2]];val=1}
const b=brush-1,pts=[c];if(mirror)pts.push([nx-1-c[0],c[1],c[2]]);
pts.forEach(([ci,cj,ck])=>{for(let k=ck-b;k<=ck+b;k++)for(let j=cj-b;j<=cj+b;j++)for(let i=ci-b;i<=ci+b;i++){if(!inb(i,j,k))continue;if((i-ci)**2+(j-cj)**2+(k-ck)**2>b*b+.5)continue;if(V[I(i,j,k)]!=val){V[I(i,j,k)]=val;ch=true}}});
if(ch)rebuild()}
let painting=false,last=0;
R.domElement.addEventListener('pointerdown',e=>{if(tool=='orbit'||!e.isPrimary)return;const h=hit(e);if(!h)return;undo.push(V.slice());if(undo.length>30)undo.shift();painting=true;apply(h)});
R.domElement.addEventListener('pointermove',e=>{if(!painting||!e.isPrimary)return;const t=performance.now();if(t-last<40)return;last=t;const h=hit(e);if(h)apply(h)});
addEventListener('pointerup',()=>painting=false);R.domElement.addEventListener('touchstart',e=>{if(e.touches.length>1)painting=false},{passive:true});
function setTool(t){tool=t;document.querySelectorAll('#sc [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool==t));
if(t=='orbit'){oc.touches.ONE=T.TOUCH.ROTATE;oc.mouseButtons.LEFT=T.MOUSE.ROTATE}else{oc.touches.ONE=null;oc.mouseButtons.LEFT=null}}
document.querySelectorAll('#sc [data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
document.querySelectorAll('#sc [data-brush]').forEach(b=>b.onclick=()=>{brush=+b.dataset.brush;document.querySelectorAll('#sc [data-brush]').forEach(x=>x.classList.toggle('on',x==b))});
$('#scmirror').onclick=()=>{mirror=!mirror;$('#scmirror').textContent='Miroir X : '+(mirror?'oui':'non')};
$('#scundo').onclick=()=>{if(undo.length){V=undo.pop();rebuild()}};
$('#sccol').oninput=e=>{col=e.target.value;mesh&&mesh.material.color.set(col)};
$('#scparams').onclick=()=>{const q=$('#scp');q.style.display=q.style.display=='grid'?'none':'grid';size()};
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
$('#scok').onclick=()=>{const d={nx,ny,nz,p,c:col,v:pack(),img:thumb()};close();onDone&&onDone(d)};
$('#scx').onclick=()=>close();
function size(){const r=wrap.getBoundingClientRect();if(!r.width||!r.height)return;R.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}
new ResizeObserver(size).observe(wrap);
function loop(){if(!run)return;oc.update();R.render(S,cam);requestAnimationFrame(loop)}
function close(){run=false;$('#sc').style.display='none'}
function load(d){nx=d?.nx||16;ny=d?.ny||16;nz=d?.nz||16;p=d?.p||3;col=d?.c||'#f97316';$('#sccol').value=col;V=d?.v?unpack(d.v,nx*ny*nz):null;if(!V)block('cube');
['nx','ny','nz','p'].forEach(k=>$('#sc_'+k).value=({nx,ny,nz,p})[k]);undo=[];rebuild();frame()}
export function open(d,cb){onDone=cb;$('#sc').style.display='flex';size();load(d);setTool('erode');run=true;loop()}
export function stlFrom(d,name,kind){load(d);stl(kind||'bille',name)}
