import menu from "./menu.json";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const canvas = document.querySelector("#model"),
  stage = canvas.parentElement;
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, canvas);
controls.minZoom = 0.38;
controls.maxZoom = 10;
const draw = () => renderer.render(scene, camera);
controls.addEventListener("change", draw);
const key = new T.DirectionalLight(0xfff3e3, 2.1);
key.position.set(-170, -220, 460);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { near: 1, far: 1200 });
key.shadow.normalBias = 0.08;
key.shadow.bias = -0.00015;
const rim = new T.DirectionalLight(0xffffff, 1.45);
rim.position.set(100, 200, 150);
scene.add(key, rim, new T.HemisphereLight(0xfffaf5, 0xe9b3a0, 1.65));
const ground = new T.Mesh(
  new T.PlaneGeometry(1800, 1800),
  new T.ShadowMaterial({ opacity: 0.14, color: 0x48261e }),
);
ground.receiveShadow = true;
ground.position.z = -0.16;
scene.add(ground);
const group = new T.Group();
scene.add(group);
function mat(color) {
  return new T.MeshStandardMaterial({ color, roughness: 0.54 });
}
function geo(m) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(m.positions, 3));
  g.setIndex(new T.BufferAttribute(m.indices, 1));
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}
let size = 180,
  current;
function fit() {
  const ratio = stage.clientWidth / stage.clientHeight;
  const { width, height } = current;
  const span = Math.max(width / ratio, height) * 1.11;
  camera.left = (-span * ratio) / 2;
  camera.right = -camera.left;
  camera.top = span / 2;
  camera.bottom = -span / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  draw();
}
export function resetView() {
  if (!current) return;
  camera.zoom = 1;
  controls.target.set(0, 0, 0);
  camera.position.set(68, -235, 477);
  controls.update();
  fit();
}
new ResizeObserver(() => {
  if (current) fit();
}).observe(stage);
export function zoomBy(x) {
  camera.zoom = T.MathUtils.clamp(camera.zoom * x, 0.38, 10);
  camera.updateProjectionMatrix();
  draw();
}
export function preview(data, state, reset = true) {
  const disposable = new Set();
  for (const obj of group.children)
    if (!obj.userData.cap) {
      disposable.add(obj.geometry);
      disposable.add(obj.material);
    }
  group.clear();
  for (const item of disposable) item.dispose();
  function add(g, material, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(g, material);
    obj.position.set(x, y, z);
    obj.castShadow = true;
    obj.receiveShadow = true;
    group.add(obj);
    return obj;
  }
  const [w, h] = data.size,
    [cx, cy] = data.center;
  const both = state.view === "Set",
    closed = state.view === "Closed",
    onlyLid = state.view === "Lid";
  const wide = both && w / h < 1.95;
  const gap = 12;
  const bx = wide ? -(w + gap) / 2 : 0,
    by = both && !wide ? -(h + gap) / 2 : 0;
  function chocolate(i, x, y, z) {
    const piece = data.pieces[i];
    if (!piece) return;
    const r = state.recipes[i],
      g = geo(piece),
      a = g.attributes.position.array;
    const colors = [
      new T.Color(r.dough),
      new T.Color(r.cocoa),
      new T.Color(r.icing),
    ];
    const specks = r.rainbow && menu.find((f) => f.top === r.top)?.spr;
    const palette = [r.icing, "#ff7295", "#7cd9ba", "#ffcc46", "#fff2dd"].map(
      (c) => new T.Color(c),
    );
    const c = new Float32Array(a.length);
    for (let j = 0; j < a.length; j += 9) {
      const high = Math.max(a[j + 2], a[j + 5], a[j + 8]);
      let col = colors[high > 10.801 ? 2 : high > 8.001 ? 1 : 0];
      if (specks && high > 10.801) {
        const t = ((r.angle || 0) * Math.PI) / 180,
          x = a[j] * Math.cos(t) - a[j + 1] * Math.sin(t),
          y = a[j] * Math.sin(t) + a[j + 1] * Math.cos(t);
        let min = 1e4;
        specks.forEach(([u, v], k) => {
          let d = (x - u) ** 2 + (y - v) ** 2;
          if (d < min) {
            min = d;
            col = palette[k % 5];
          }
        });
      }
      for (let t = 0; t < 9; t += 3) col.toArray(c, j + t);
    }
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    const m = mat("#ffffff");
    m.vertexColors = true;
    add(g, m, x, y, z);
  }
  if (state.view === "Piece") {
    chocolate(Math.min(state.slot, data.pieces.length - 1), 0, 0, 0);
  } else if (!onlyLid) {
    add(geo(data.base), mat(state.boxColour), bx - cx, by - cy);
    data.pts.forEach(([x, y], i) => {
      if (state.caps && (!closed || state.windowed)) {
        chocolate(i, x + bx - cx, y + by - cy, 15.9);
      }
    });
  }
  if (state.view !== "Box" && state.view !== "Piece") {
    const x = -bx - cx,
      y = -by - cy,
      z = closed ? 29.8 : 17.8;
    const lid = add(geo(data.lid), mat(state.lidColour), x, y, z);
    lid.rotation.x = Math.PI;
    for (const { geo: stamp, color } of data.decals || [])
      add(
        geo(stamp),
        mat(color === "art" ? state.artColour : color),
        x,
        y,
        z + 0.008,
      );
    if (data.ink) add(geo(data.ink), mat(state.artColour), x, y, z + 0.005);
  }
  const bounds = new T.Box3().setFromObject(group);
  const mid = bounds.getCenter(new T.Vector3());
  for (const o of group.children) o.position.sub(mid);
  ground.position.z = bounds.min.z - mid.z - 0.12;
  const delta = bounds.getSize(new T.Vector3());
  current = {
    width: delta.x + 0.27 * delta.y,
    height: delta.y * 0.94 + 0.24 * delta.x + delta.z * 0.52,
  };
  size = Math.max(delta.x, delta.y) * 0.83;
  Object.assign(key.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
  });
  key.shadow.camera.updateProjectionMatrix();
  if (reset) resetView();
  else draw();
}

import {snapshot} from '../snapshot.js'
if(CAPTURE)window.savePreview=()=>snapshot(T,group)
