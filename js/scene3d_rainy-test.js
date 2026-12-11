/* 场景构建自检：node js/scene3d_rainy-test.js（用最小 THREE/document mock） */
const fs = require('fs');
const path = require('path');
const root = __dirname;

function V(x, y, z) { this.x = x; this.y = y; this.z = z; }
V.prototype.fromArray = function (a) { this.x = a[0]; this.y = a[1]; this.z = a[2]; return this; };
V.prototype.set = function (x, y, z) { this.x = x; this.y = y; this.z = z; return this; };
V.prototype.setScalar = function (s) { this.x = this.y = this.z = s; return this; };
V.prototype.lerpVectors = function () { return this; };
function Color() {}
class Obj3D {
  constructor() { this.children = []; this.position = new V(0, 0, 0); this.rotation = new V(0, 0, 0); this.scale = new V(1, 1, 1); this.userData = {}; this.visible = true; }
  add(o) { this.children.push(o); return this; }
  traverse(fn) { fn(this); this.children.forEach((c) => c.traverse && c.traverse(fn)); }
}
class Mesh extends Obj3D { constructor(g, m) { super(); this.geometry = g; this.material = m; this.isMesh = true; } }
class Group extends Obj3D {}
class Scene extends Obj3D { constructor() { super(); this.fog = null; } }
function geo() { return { setAttribute() {}, setFromPoints() { return this; } }; }
function mat() { return { color: { set() {}, setHex() {} }, opacity: 1, emissive: { set() {} }, emissiveIntensity: 1 }; }
global.THREE = {
  Vector3: V, Color: Color, Group: Group, Scene: Scene, Mesh: Mesh, Sprite: class extends Obj3D {},
  Points: class extends Obj3D {},
  MeshStandardMaterial: mat, MeshBasicMaterial: mat, SpriteMaterial: mat, PointsMaterial: mat,
  LineBasicMaterial: mat,
  BoxGeometry: geo, PlaneGeometry: geo, RingGeometry: geo, CircleGeometry: geo,
  SphereGeometry: geo, CylinderGeometry: geo, BufferGeometry: geo,
  BufferAttribute: function () {}, CanvasTexture: function () {},
  AmbientLight: class extends Obj3D {}, PointLight: class extends Obj3D {},
  HemisphereLight: class extends Obj3D {}, DirectionalLight: class extends Obj3D {},
  FogExp2: function () {}, DoubleSide: 2, FrontSide: 0
};
const ctx = {
  clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}, beginPath() {}, arc() {},
  measureText: (t) => ({ width: String(t).length * 18 }),
  font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textBaseline: ''
};
global.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

require(path.join(root, 'cases_rainy.js'));
require(path.join(root, 'scene3d_rainy.js'));

let count = 0;
const origAdd = Group.prototype.add;
Group.prototype.add = function (o) { count += 1; return origAdd.call(this, o); };
const data = globalThis.CASE_RAINY;
const built = globalThis.Scene3DRainy.build(data);

if (!built.scene || !built.group || !built.rain) throw new Error('单一场景未构建');
if (!Array.isArray(built.clickMeshes) || built.clickMeshes.length < 20) throw new Error('可点击对象登记不足');
if (!Array.isArray(built.hotspots) || built.hotspots.length < 1) throw new Error('热点缺失');
if (!Array.isArray(built.objects) || built.objects.length < 8) throw new Error('对象列表不足');

// 所有地面对象必须贴地：marker.position.y === 0
const groundForms = ['m_car', 'm_victim', 'm_liu', 'm_police_a', 'm_police_b', 'm_bin', 'm_pole', 'm_cam_broken'];
groundForms.forEach((id) => {
  const marker = data.markers.find((m) => m.id === id);
  if (!marker) throw new Error('缺少地面对象：' + id);
  if (Math.abs(marker.position[1]) > 0.001) throw new Error('对象未贴地：' + id + ' y=' + marker.position[1]);
});

// 视角预设
if (!Array.isArray(built.presetViews) || built.presetViews.length !== 3) throw new Error('视角预设数量不对');
['overview', 'sceneA', 'sceneB'].forEach((id) => {
  const v = built.presetViews.find((x) => x.id === id);
  if (!v || !Array.isArray(v.position) || !Array.isArray(v.target)) throw new Error('视角缺配置：' + id);
});
if (built.active !== 'overview') throw new Error('初始视角不对');

// 位置关系：垃圾桶与电线杆同侧(x 同号)、近邻；电线杆到斑马线远
const bin = data.markers.find((m) => m.id === 'm_bin');
const pole = data.markers.find((m) => m.id === 'm_pole');
const victim = data.markers.find((m) => m.id === 'm_victim');
const cameraPos = data.markers.find((m) => m.id === 'm_camera');
const binPole = Math.hypot(bin.position[0] - pole.position[0], bin.position[2] - pole.position[2]);
const poleCross = Math.abs(victim.position[2] - pole.position[2]);
if (Math.sign(bin.position[0]) !== Math.sign(pole.position[0])) throw new Error('垃圾桶与电线杆不在同侧');
if (poleCross / binPole < 30) throw new Error('小地图比例未体现 2m:100m');
if (Math.sign(cameraPos.position[0]) === Math.sign(pole.position[0])) throw new Error('监控应在垃圾桶/电线杆对侧');

const targets = built.clickMeshes.map((m) => m.userData.clickTarget && m.userData.clickTarget.markerId).filter(Boolean);
['m_car', 'm_victim', 'm_liu', 'm_police_a', 'm_police_b', 'm_bin', 'm_pole', 'm_camera'].forEach((id) => {
  if (targets.indexOf(id) < 0) throw new Error('缺少可点击对象：' + id);
});
if (count < 70) throw new Error('场景对象过少：' + count);
console.log('场景对象数 =', count, '| 可点击对象 =', new Set(targets).size);
console.log('距离比例：垃圾桶—电线杆 =', binPole.toFixed(2), '单位 ≈ 2 m；电线杆—斑马线 =', poleCross.toFixed(1), '单位 ≈ 100 m；比值 =', (poleCross / binPole).toFixed(0));
console.log('贴地检查：8 个地面对象 y=0 全部通过');
console.log('《雨夜斑马线》单一场景构建自检全部通过。');
