import * as T from './lib/three.module.min.js';
import {OrbitControls} from './lib/OrbitControls.js';
import {STLExporter} from './lib/STLExporter.js';
const $=s=>document.querySelector(s), wrap=$('#m3view');
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(devicePixelRatio);wrap.appendChild(R.domElement);R.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block';new ResizeObserver(()=>size()).observe(wrap);
const S=new T.Scene();S.background=new T.Color('#0f172a');
const cam=new T.PerspectiveCamera(45,1,1,5000);cam.position.set(220,200,260);
const oc=new OrbitControls(cam,R.domElement);oc.target.set(0,20,0);oc.enableDamping=true;
S.add(new T.HemisphereLight('#fff','#334155',2.2));const dl=new T.DirectionalLight('#fff',1.6);dl.position.set(200,400,150);S.add(dl);
// Plateau Bambu A1 : 256 x 256 mm
const plate=new T.Mesh(new T.PlaneGeometry(256,256),new T.MeshStandardMaterial({color:'#1e293b'}));plate.rotation.x=-Math.PI/2;plate.position.y=-.05;S.add(plate);
const gh=new T.GridHelper(256,25.6,'#475569','#334155');S.add(gh);S.add(new T.AxesHelper(40));
const geo={cube:()=>new T.BoxGeometry(1,1,1),cyl:()=>new T.CylinderGeometry(.5,.5,1,48),sphere:()=>new T.SphereGeometry(.5,48,24),cone:()=>new T.ConeGeometry(.5,1,48),tube:()=>{const s=new T.Shape();s.absarc(0,0,.5,0,Math.PI*2);const h=new T.Path();h.absarc(0,0,.3,0,Math.PI*2,true);s.holes.push(h);const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:48});g.rotateX(-Math.PI/2);g.translate(0,-.5,0);return g}};
const NAMES={cube:'Cube',cyl:'Cylindre',sphere:'Sphère',cone:'Cône',tube:'Tube'};
let objs=[],sel=null,onDone=null;
const selMat=o=>o.material.emissive.set(o===sel?'#7c2d12':'#000');
function mk(d){const m=new T.Mesh(geo[d.k](),new T.MeshStandardMaterial({color:d.c||'#f97316',roughness:.6}));m.userData=d;apply(m);S.add(m);objs.push(m);return m}
function apply(m){const d=m.userData;m.scale.set(d.w,d.h,d.d);m.rotation.set(T.MathUtils.degToRad(d.rx||0),T.MathUtils.degToRad(d.rz||0),0,'YXZ');
// X/Y au sol, Z = hauteur de la base (convention impression 3D)
m.position.set(d.x,d.z+d.h/2,-d.y);m.material.color.set(d.c)}
const F=['x','y','z','w','d','h','rx','rz'];
function panel(){const p=$('#m3panel');if(!sel){p.style.display='none';return}p.style.display='grid';const d=sel.userData;$('#m3name').textContent=NAMES[d.k];F.forEach(k=>$('#m3_'+k).value=+(+d[k]).toFixed(2));$('#m3_c').value=d.c}
function select(m){sel=m;objs.forEach(selMat);panel()}
F.forEach(k=>$('#m3_'+k).oninput=e=>{if(!sel)return;let v=parseFloat(e.target.value);if(isNaN(v))return;if('wdh'.includes(k)&&k.length==1)v=Math.max(.1,v);sel.userData[k]=v;apply(sel)});
$('#m3_c').oninput=e=>{if(sel){sel.userData.c=e.target.value;apply(sel)}};
document.querySelectorAll('#m3 [data-add]').forEach(b=>b.onclick=()=>{const k=b.dataset.add;select(mk({k,x:0,y:0,z:0,w:20,d:20,h:k=='sphere'?20:k=='cube'?20:30,rx:0,rz:0,c:'#f97316'}))});
$('#m3dup').onclick=()=>{if(sel){const d={...sel.userData,x:sel.userData.x+10,y:sel.userData.y+10};select(mk(d))}};
$('#m3del').onclick=()=>{if(!sel)return;S.remove(sel);sel.geometry.dispose();objs=objs.filter(o=>o!==sel);select(null)};
$('#m3drop').onclick=()=>{if(sel){sel.userData.z=0;apply(sel);panel()}};
document.querySelectorAll('#m3 [data-nudge]').forEach(b=>b.onclick=()=>{if(!sel)return;const [k,v]=b.dataset.nudge.split(':');sel.userData[k]=+sel.userData[k]+(+v);apply(sel);panel()});
// Sélection au tap (sans déclencher en tournant la vue)
let down=null;R.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
R.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=R.domElement.getBoundingClientRect(),rc=new T.Raycaster();
rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),cam);const h=rc.intersectObjects(objs)[0];select(h?h.object:null)});
function size(){const r=wrap.getBoundingClientRect();if(!r.width||!r.height)return;R.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}
addEventListener('resize',size);
let run=false;function loop(){if(!run)return;oc.update();R.render(S,cam);requestAnimationFrame(loop)}
function clear(){objs.forEach(o=>{S.remove(o);o.geometry.dispose()});objs=[];select(null)}
function thumb(){const box=new T.Box3();objs.forEach(o=>box.expandByObject(o));const c=box.getCenter(new T.Vector3()),r=Math.max(box.getSize(new T.Vector3()).length()/2,10);
const tc=new T.PerspectiveCamera(40,4/3,1,5000);tc.position.copy(c).add(new T.Vector3(1,.8,1.1).normalize().multiplyScalar(r/Math.sin(T.MathUtils.degToRad(17))));tc.lookAt(c);
const pr=R.getPixelRatio();R.setPixelRatio(1);R.setSize(640,480,false);R.render(S,tc);const u=R.domElement.toDataURL('image/jpeg',.8);R.setPixelRatio(pr);size();return u}
function exportSTL(name){if(!objs.length){alert('Aucune forme');return}const g=new T.Group();objs.forEach(o=>{const c=o.clone();c.updateMatrix();g.add(c)});
// Repasser en Z vers le haut pour les slicers
g.rotation.x=Math.PI/2;g.updateMatrixWorld(true);const data=new STLExporter().parse(g,{binary:true});
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'model/stl'}));a.download=(name||'proto3d').replace(/[^\w\-]+/g,'_')+'.stl';a.click()}
$('#m3stl').onclick=()=>exportSTL($('#f').name.value);
$('#m3ok').onclick=()=>{select(null);const data={shapes:objs.map(o=>o.userData),img:thumb()};close();onDone&&onDone(data)};
$('#m3x').onclick=()=>close();
$('#m3view_reset').onclick=()=>{cam.position.set(220,200,260);oc.target.set(0,20,0)};
function close(){run=false;$('#m3').style.display='none'}
export function open(model,cb){onDone=cb;$('#m3').style.display='flex';clear();(model?.shapes||[]).forEach(mk);select(null);size();run=true;loop()}
export function stlFrom(model,name){clear();(model?.shapes||[]).forEach(mk);exportSTL(name);clear()}
