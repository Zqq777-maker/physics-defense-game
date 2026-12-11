/* 场景自检：node js/scene3d_newton-test.js —— 电梯轿厢/三装置/热点/视角/动画接口 */
const fs = require('fs');
const path = require('path');
const root = __dirname;

// 轻量 THREE 替身
class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} setScalar(s){this.x=this.y=this.z=s;return this;} fromArray(a){this.x=a[0];this.y=a[1];this.z=a[2];return this;} }
class Obj {
  constructor(){ this.position=new V3(); this.rotation=new V3(); this.scale=new V3(1,1,1); this.userData={}; this.children=[]; this.material={color:{set(){}},emissive:{set(){}},emissiveIntensity:0}; }
  add(c){this.children.push(c);return this;} traverse(fn){fn(this);this.children.forEach(c=>c.traverse&&c.traverse(fn));}
}
class Mesh extends Obj { constructor(g,m){super();this.geometry=g;this.material=m||{color:{set(){}},emissive:{set(){}}};this.isMesh=true;} }
class Group extends Obj {}
class Scene extends Obj {}
class Sprite extends Obj { constructor(m){super();this.material=m;} }
class Light extends Obj { constructor(c,i,d){super();this.intensity=i===undefined?1:i;} }
class Geo { setFromPoints(){return this;} }
global.THREE = {
  Vector2: class { constructor(x,y){this.x=x;this.y=y;} },
  Vector3: V3, Group, Scene, Mesh, Sprite, Object3D: Obj,
  MeshStandardMaterial: class { constructor(o){Object.assign(this,o);this.color={set(){}};this.emissive={set(){}};} },
  MeshBasicMaterial: class { constructor(o){Object.assign(this,o);this.color={set(){}};} },
  SpriteMaterial: class { constructor(o){Object.assign(this,o);} },
  LineBasicMaterial: class { constructor(o){Object.assign(this,o);} },
  PointsMaterial: class { constructor(o){Object.assign(this,o);} },
  BoxGeometry: class { constructor(w,h,d){this.w=w;this.h=h;this.d=d;} },
  PlaneGeometry: class {}, CircleGeometry: class {}, RingGeometry: class {}, SphereGeometry: class {},
  CylinderGeometry: class {}, BufferGeometry: Geo, CanvasTexture: class {},
  Line: class extends Obj { constructor(g,m){super();this.geometry=g;this.material=m;} },
  Points: class extends Obj {},
  Color: class { constructor(c){this.c=c;} },
  FogExp2: class {},
  AmbientLight: Light, PointLight: Light, HemisphereLight: Light, DirectionalLight: Light,
  DoubleSide: 2, FrontSide: 0
};
global.document = { createElement(){ return { width:0,height:0,getContext(){ return { clearRect(){},fillRect(){},strokeRect(){},fillText(){},measureText:(t)=>({width:t.length*10}), set font(v){}, set textBaseline(v){}, set fillStyle(v){}, set strokeStyle(v){}, set lineWidth(v){} }; } }; } };

global.window = global;
require(path.join(root, 'cases_newton.js'));
require(path.join(root, 'scene3d_newton.js'));
const data = global.CASE_NEWTON;
const built = global.Scene3DNewton.build(data);

function assert(cond, msg) { if (!cond) throw new Error(msg); console.log('PASS ' + msg); }

assert(built && built.scene && built.group, '3D 场景构建成功');
assert(built.clickMeshes.length >= 13, '可点击网格数 ' + built.clickMeshes.length + ' ≥ 13');
assert(built.hotspots.length === 13, '精简后热点数 = 13（' + built.hotspots.length + '）');
assert(built.hotspots.every(h => h.userData.label === undefined && h.children.length === 3), '所有线索只有圆球与光环，无文字标签');
assert(built.presetViews.length === 4, '视角预设 4 个（全景/三锁）');
assert(['overview','lock1','lock2','lock3'].every(id => built.presetViews.some(v=>v.id===id)), '四个视角 id 齐全');
assert(built.cabin && built.cabin.doors.length === 2, '电梯双开门存在');
assert(built.cabin.corridor && built.cabin.floorLabel, '门后走廊与楼层显示存在');
assert(built.cabin.floorLabels && built.cabin.floorLabels.down && built.cabin.descentGlow, '电梯下行特效接口存在');
assert(built.lockGroups.lock1 && built.lockGroups.lock2 && built.lockGroups.lock3, '三道锁装置齐全');
assert(built.lockGroups.lock3.userData.lockLamp, '门锁状态灯存在');
// 热点点击目标正确
const targets = built.clickMeshes.map(m => m.userData.clickTarget).filter(Boolean);
const clueTargets = targets.filter(t => t.type === 'clue');
const lockTargets = targets.filter(t => t.type === 'lock');
assert(clueTargets.length > 0, '线索点击目标 ' + clueTargets.length + ' 个');
assert(lockTargets.some(t=>t.lockId==='lock1') && lockTargets.some(t=>t.lockId==='lock2') && lockTargets.some(t=>t.lockId==='lock3'), '三道锁点击目标齐全');
// marker 坐标合法
data.markers.forEach(m => {
  assert(Array.isArray(m.position) && m.position.length === 3 && m.position.every(Number.isFinite), 'marker ' + m.id + ' 坐标合法');
});
console.log('\n《牛顿电梯》3D 场景自检全部通过。');
