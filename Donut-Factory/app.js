import { preview, zoomBy, resetView } from "./preview.js";
import { zipSync, strToU8 } from "fflate";
import {
  createIcons,
  Donut,
  BookOpen,
  Download,
  RotateCcw,
  RectangleHorizontal,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Scan,
  Eye,
  EyeOff,
  Upload,
  X,
  Move3d,
  Heart,
  Minus,
  FileUp,
} from "lucide";
const icons = {
  Donut,
  BookOpen,
  Download,
  RotateCcw,
  RectangleHorizontal,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Scan,
  Eye,
  EyeOff,
  Upload,
  X,
  Move3d,
  Heart,
  Minus,
  FileUp,
};
const $ = (id) => document.getElementById(id);
import catalog from "./recipes.json";
import menu from "./menu.json";
const shades = {
  Cocoa: "#622818",
  Sugar: "#fff6db",
  Berry: "#f4659c",
  Vanilla: "#fff1d4",
  Matcha: "#8cb954",
  Crunch: "#ecd18a",
  Jam: "#ce1037",
  Caramel: "#e99e3e",
  Lemon: "#ffd35f",
  Peach: "#ff8050",
  Pink: "#ff72aa",
  Sky: "#42c7de",
  MintIce: "#68dcbb",
  Lilac: "#bc80f5",
  Rose: "#ff98bc",
};
function preset(i) {
  const f = menu[i];
  return {
    base: f.base,
    top: f.top,
    cocoa: shades[f.glaze],
    dough: "#da873d",
    icing: shades[f.decor],
    percent: 100,
    angle: 0,
    repeat: 6,
    rainbow: !!f.spr,
    flavour: i,
  };
}
function assortment() {
  const order = [0, 5, 1, 3, 12, 4, 2, 13, 9, 6, 7, 8, 10, 11, 14];
  return Array.from({ length: 24 }, (_, i) => preset(order[i % 15]));
}
$("flavour").add(new Option("Custom mix", "-1"));
menu.forEach((item, i) => $("flavour").add(new Option(item.name, i)));
$("flavour").onchange = (e) => {
  if (+e.target.value >= 0) {
    recipes[slot] = preset(+e.target.value);
    state.view = "Piece";
    state.caps = true;
    generate();
  }
};
for (let i = 1; i <= 10; i++) $("repeat").add(new Option(i, i));
$("repeat").onchange = (e) => change({ repeat: +e.target.value });
let recipes = assortment(),
  slot = 0,
  uid = 0,
  editing = false;
const current = () => recipes[slot];
const keyOf = (r) =>
  [
    r.base,
    r.top,
    r.top === "SVG" ? r.id + "-" + r.repeat : 0,
    r.angle || 0,
    r.top === "Plain" ? 0 : r.percent,
  ].join("-");
const cache = new Map();
for (const name of Object.keys(catalog).slice(0, 2))
  $("baseShape").add(new Option(name, name));
for (const name of ["Plain", ...Object.keys(catalog).slice(2), "SVG"])
  $("topping").add(new Option(name === "SVG" ? "Custom SVG" : name, name));
function rotation(id, read, apply) {
  $(id).oninput = (e) => apply(+e.target.value);
  $(id + "Left").onclick = () => apply((read() + 270) % 360);
  $(id + "Right").onclick = () => apply((read() + 90) % 360);
  $(id + "Zero").onclick = () => apply(0);
}
rotation(
  "capTurn",
  () => current().angle || 0,
  (angle) => change({ angle }),
);
let layers = [],
  selected = -1,
  revision = 0;
const activeLayer = () => layers[selected];
const fonts = FONT_DATA;
const loaded = new Map();
function registerFont(name) {
  const opt = new Option(name, name);
  $("typeface").add(opt);
}
Object.keys(fonts).sort().forEach(registerFont);
function useFont(name) {
  if (!loaded.has(name)) {
    const family = "CandyFont" + loaded.size;
    const face = new FontFace(
      family,
      "url(data:font/woff2;base64," + fonts[name] + ")",
    );
    loaded.set(
      name,
      face.load().then((f) => {
        document.fonts.add(f);
        return family;
      }),
    );
  }
  return loaded.get(name);
}
async function textMask(item) {
  const name = await useFont(item.font);
  const text = item.text.trim();
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  ctx.font = "180px " + name + ",sans-serif";
  const m = ctx.measureText(text);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
    h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (!(w > 0 && h > 0)) throw Error("Enter visible lettering.");
  const ratio = Math.min(1800 / w, 600 / h);
  canvas.width = Math.ceil(w * ratio) + 16;
  canvas.height = Math.ceil(h * ratio) + 16;
  ctx.scale(ratio, ratio);
  ctx.font = "180px " + name + ",sans-serif";
  ctx.fillText(
    text,
    8 / ratio + m.actualBoundingBoxLeft,
    8 / ratio + m.actualBoundingBoxAscent,
  );
  const { width, height } = canvas;
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) pixels[i] = rgba[4 * i + 3];
  return { pixels, width, height };
}
function refreshLayers() {
  const item = activeLayer();
  $("uploadPane").hidden = state.design !== "Custom";
  $("resize").hidden = !item;
  const list = $("layerList"),
    scroll = list.scrollTop;
  list.replaceChildren(
    ...layers.map((l, i) => {
      const b = document.createElement("button");
      b.textContent =
        i +
        1 +
        "   " +
        (l.kind === "text"
          ? "T   " + (l.text || "New text")
          : "SVG   " + l.name);
      b.setAttribute("aria-pressed", i === selected);
      b.onclick = () => {
        selected = i;
        state.view = "Lid";
        show();
      };
      return b;
    }),
  );
  list.scrollTop = scroll;
  if (!item) return;
  $("words").hidden = item.kind !== "text";
  if (item.kind === "text") {
    if ($("phrase").value !== item.text) $("phrase").value = item.text;
    $("typeface").value = item.font;
    useFont(item.font)
      .then((f) => {
        if (item === activeLayer())
          $("phrase").style.fontFamily = f + ",sans-serif";
      })
      .catch(() => {});
  }
  syncAngle("lidTurn", true, item.angle);
  for (const [key, id, out] of [
    ["scale", "scale", "percent"],
    ["x", "posX", "xLabel"],
    ["y", "posY", "yLabel"],
  ]) {
    $(id).value = item[key];
    $(out).textContent = item[key] + "%";
  }
}
function repaint() {
  state.view = "Lid";
  generate();
}
function appendLayer(info) {
  layers.push({
    scale: layers.length ? 32 : 58,
    x: 0,
    y: [0, -52, 52, -82, 82][layers.length % 5],
    angle: 0,
    ...info,
  });
  selected = layers.length - 1;
}
function reveal() {
  requestAnimationFrame(() => {
    const pane = document.querySelector("aside");
    if (pane.scrollHeight > pane.clientHeight)
      pane.scrollTop +=
        $("patterns").getBoundingClientRect().top -
        pane.getBoundingClientRect().top -
        42;
    $("layerList").scrollTop = $("layerList").scrollHeight;
  });
}
$("addText").onclick = () => {
  appendLayer({ kind: "text", font: "Pacifico", text: "With love" });
  repaint();
  reveal();
  $("phrase").focus({ preventScroll: true });
  $("phrase").select();
};
$("upload").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!files.length) return;
  try {
    const batch = await Promise.all(
      files.map(async (f) => ({
        kind: "svg",
        name: f.name,
        svg: await loadSvg(f),
      })),
    );
    batch.forEach((item) => appendLayer(item));
    repaint();
    reveal();
  } catch (e) {
    error(e.message);
  }
};
for (const id of ["upload", "localFont"])
  document.querySelector("label[for=" + id + "]").onkeydown = (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      $(id).click();
    }
  };
$("localFont").onchange = async (e) => {
  const item = activeLayer(),
    file = e.target.files[0];
  e.target.value = "";
  if (!file || !item) return;
  try {
    const family = "CandyFont" + loaded.size + "user" + Date.now();
    const face = await new FontFace(family, await file.arrayBuffer()).load();
    document.fonts.add(face);
    let name = file.name;
    while (loaded.has(name) || Object.hasOwn(fonts, name)) name += " (local)";
    loaded.set(name, Promise.resolve(family));
    registerFont(name);
    item.font = name;
    repaint();
  } catch {
    error("Unable to open this font. Try a TTF, OTF or WOFF file.");
  }
};
for (const [id, key] of [
  ["scale", "scale"],
  ["posX", "x"],
  ["posY", "y"],
  ["phrase", "text"],
  ["typeface", "font"],
]) {
  $(id).oninput = (e) => {
    const l = activeLayer();
    l[key] = ["font", "text"].includes(key) ? e.target.value : +e.target.value;
    repaint();
  };
}
rotation(
  "lidTurn",
  () => activeLayer().angle,
  (angle) => {
    activeLayer().angle = angle;
    repaint();
  },
);
$("centre").onclick = () => {
  Object.assign(activeLayer(), { x: 0, y: 0 });
  repaint();
};
$("copyLayer").onclick = () => {
  let l = activeLayer();
  appendLayer({ ...l, x: l.x > 0 ? l.x - 22 : l.x + 22 });
  repaint();
  reveal();
};
$("deleteLayer").onclick = () => {
  layers.splice(selected, 1);
  selected = Math.min(selected, layers.length - 1);
  repaint();
};

function syncAngle(id, visible, angle = 0) {
  $(id + "Row").hidden = !visible;
  $(id).value = angle;
  $(id + "Value").textContent = angle + "°";
}
function panel() {
  slot = Math.min(slot, state.count - 1);
  const r = current();
  $("editCandy").setAttribute("aria-pressed", editing);
  $("editBox").setAttribute("aria-pressed", !editing);
  $("boxPane").hidden = editing;
  $("candyPane").hidden = !editing;
  document.querySelector("h1").textContent = editing
    ? "Donuts"
    : "Design your box";
  $("slot").replaceChildren(
    ...recipes
      .slice(0, state.count)
      .map((v, i) => new Option(i + 1 + " / " + state.count, i)),
  );
  $("slot").value = slot;
  $("flavour").value = r.flavour ?? -1;
  $("repeatRow").hidden = !(r.top === "SVG" && r.base === "Ring");
  $("repeat").value = r.repeat || 6;
  $("dough").value = r.dough;
  $("baseShape").value = r.base;
  $("topping").value = r.top;
  $("candyUpload").hidden = r.top !== "SVG";
  syncAngle("capTurn", r.top !== "Plain", r.angle);
  $("candyName").textContent = r.filename || "Choose topping SVG";
  $("topSize").hidden = $("swap").hidden = r.top === "Plain";
  $("extent").min = r.base === "Ring" && r.top !== "SVG" ? 65 : 35;
  $("extent").value = r.percent;
  $("extentLabel").textContent = r.percent + "%";
  $("cocoa").value = r.cocoa;
  $("icing").value = r.icing;
  $("rainrow").hidden = !["Sprinkles", "Sugar dots"].includes(r.top);
  $("rain").checked = !!r.rainbow;
  $("icing").parentElement.hidden = r.top === "Plain";
  $("downloadCandy").disabled =
    !data || data.pieces[slot] !== cache.get(keyOf(r)) || !data.pieces[slot];
  const grid = $("grid");
  grid.replaceChildren();
  if (!data || data.pts.length !== state.count) return;
  const max = (axis) => Math.max(...data.pts.map((pt) => pt[axis])),
    min = (axis) => Math.min(...data.pts.map((pt) => pt[axis]));
  const w = max(0) - min(0),
    h = max(1) - min(1),
    pitch = 30.6;
  const unit = Math.min(40, 290 / (w / pitch + 1), 260 / (h / pitch + 1));
  grid.style.width = (w / pitch + 1) * unit + "px";
  grid.style.height = (h / pitch + 1) * unit + "px";
  data.pts.forEach(([x, y], i) => {
    let b = document.createElement("button");
    b.textContent = i + 1;
    b.title = recipes[i].base + " / " + recipes[i].top;
    b.setAttribute("aria-pressed", slot === i);
    Object.assign(b.style, {
      left: ((x - min(0)) / pitch) * unit + "px",
      top: ((max(1) - y) / pitch) * unit + "px",
      width: unit - 3 + "px",
      height: unit - 3 + "px",
      fontSize: Math.min(13, unit * 0.39) + "px",
    });
    b.onclick = () => pick(i);
    grid.append(b);
  });
}
$("rain").onchange = (e) => {
  recipes[slot] = { ...current(), rainbow: e.target.checked };
  show(false);
};
function pick(i) {
  slot = i;
  state.view = "Piece";
  show();
}
$("slot").onchange = (e) => pick(+e.target.value);
$("editCandy").onclick = () => {
  editing = true;
  pick(slot);
};
$("editBox").onclick = () => {
  editing = false;
  state.view = "Set";
  show();
};
function change(obj) {
  recipes[slot] = { ...current(), ...obj, flavour: -1 };
  if (current().base === "Ring" && current().top !== "SVG")
    current().percent = Math.max(65, current().percent);
  state.view = "Piece";
  state.caps = true;
  generate();
}
$("baseShape").onchange = (e) => change({ base: e.target.value });
$("topping").onchange = (e) => change({ top: e.target.value, percent: 100 });
$("extent").oninput = (e) => change({ percent: +e.target.value });
for (let key of ["dough", "cocoa", "icing"])
  $(key).oninput = (e) => {
    recipes[slot] = {
      ...current(),
      [key]: e.target.value,
      flavour: -1,
      rainbow: key === "icing" ? false : current().rainbow,
    };
    show(false);
  };
$("applyAll").onclick = () => {
  let r = current();
  for (let i = 0; i < state.count; i++) recipes[i] = { ...r };
  state.view = "Box";
  state.caps = true;
  generate();
};
$("candyFile").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  const target = slot;
  try {
    const svg = await loadSvg(file);
    slot = target;
    change({
      svg,
      angle: 0,
      id: ++uid,
      filename: file.name,
      percent: 90,
      top: "SVG",
    });
  } catch (e) {
    error(e.message);
  }
};
$("downloadCandy").onclick = () =>
  save(
    "Donut-" + (slot + 1) + "-" + keyOf(current()) + ".stl",
    stl(data.pieces[slot]),
  );
function describe() {
  if (!data) return;
  $("measure").textContent =
    state.view === "Piece"
      ? "Slot " + (slot + 1) + " / " + current().base + " + " + current().top
      : state.count + " slots · " + "Recessed MX seats";
  $("dimensions").textContent =
    state.view === "Piece"
      ? "MX keycap · " +
        (current().top === "Plain" ? "Plain base" : "Topping starts at 10.8 mm")
      : "Box " + dimensions(data.boxSize) + " / Lid " + dimensions(data.size);
}

const defaults = {
  shape: "Rectangle",
  count: 6,
  cols: 3,
  windowed: false,
  design: "Factory",
  scale: 76,
  view: "Set",
  caps: true,
  boxColour: "#e9849d",
  lidColour: "#fff9f1",
  artColour: "#138d91",
};
let state = { ...defaults },
  data,
  worker,
  timer;
const workerUrl = URL.createObjectURL(
  new Blob([WORKER_CODE], { type: "text/javascript" }),
);
function button(label, icon) {
  return (icon ? '<i data-lucide="' + icon + '"></i>' : "") + label;
}
function choose(id, options, key, fn) {
  for (const [label, icon] of options) {
    const el = document.createElement("button");
    el.innerHTML = button(label, icon);
    el.dataset.value = label;
    el.onclick = () => {
      state[key] = label;
      fn();
    };
    $(id).append(el);
  }
}
function update() {
  panel();
  describe();
  for (const [id, key] of [
    ["shapes", "shape"],
    ["views", "view"],
    ["patterns", "design"],
  ]) {
    for (const btn of $(id).children)
      btn.setAttribute("aria-pressed", btn.dataset.value === state[key]);
  }
  $("count").value = state.count;
  $("minus").disabled = state.count <= 1;
  $("plus").disabled = state.count >= 24;
  $("columnRow").hidden = state.shape !== "Rectangle";
  $("cols").replaceChildren(
    ...Array.from(
      { length: state.count },
      (_, i) => new Option(String(i + 1), String(i + 1)),
    ),
  );
  $("cols").value = state.cols;
  refreshLayers();
  $("solid").setAttribute("aria-pressed", !state.windowed);
  $("windowed").setAttribute("aria-pressed", state.windowed);
  $("patterns").hidden = state.windowed;
  $("windowNote").hidden = !state.windowed;
  if (state.windowed) $("uploadPane").hidden = true;
  $("artColour").parentElement.hidden =
    state.windowed || state.design === "Plain";
  $("depth").hidden = state.windowed || state.design === "Plain";
  $("showCaps").hidden = ["Lid", "Closed", "Piece"].includes(state.view);
  $("showCaps").innerHTML = button("Donuts", state.caps ? "eye" : "eye-off");
  $("showCaps").setAttribute("aria-pressed", state.caps);
  for (const key of ["boxColour", "lidColour", "artColour"])
    $(key).value = state[key];
  createIcons({ icons });
}
function show(reset = true) {
  update();
  if (data) preview(data, { ...state, recipes, slot }, reset);
}
function error(text) {
  $("message").textContent = text;
  $("downloadCandy").disabled = $("download").disabled = true;
}
function dimensions(v) {
  return v.map((x) => x.toFixed(1)).join(" x ") + " mm";
}
let logoReady;
$("windowed").onclick = () => {
  state.windowed = true;
  state.view = "Closed";
  state.caps = true;
  generate();
};
$("solid").onclick = () => {
  state.windowed = false;
  state.view = "Set";
  generate();
};
function generate() {
  update();
  clearTimeout(timer);
  worker?.terminate();
  $("downloadCandy").disabled = $("download").disabled = true;
  slot = Math.min(slot, state.count - 1);
  const active = recipes.slice(0, state.count);
  const missing = active.findIndex((r) => r.top === "SVG" && !r.svg);
  const job = ++revision;
  const visible =
    !state.windowed && state.design === "Custom"
      ? layers.filter((l) => l.kind === "svg" || l.text.trim())
      : [];
  const waiting =
    !state.windowed && state.design === "Custom" && !visible.length;
  const make = {};
  const keys = active.map((r) => {
    if (r.top === "SVG" && !r.svg) r = { ...r, top: "Plain" };
    const key = keyOf(r);
    if (!cache.has(key)) make[key] = r;
    return key;
  });
  $("message").textContent = "Building model…";
  timer = setTimeout(async () => {
    let artwork, lettering;
    try {
      if (!state.windowed && state.design === "Factory") {
        logoReady ??= Promise.all([
          textMask({ font: "Pacifico", text: "Donut" }),
          textMask({ font: "Archivo Black", text: "FACTORY" }),
        ]);
        lettering = await logoReady;
      }
      artwork = await Promise.all(
        visible.map(async (item) => ({
          ...item,
          svg: item.kind === "svg" ? item.svg : await textMask(item),
        })),
      );
    } catch (e) {
      if (job === revision) error(e.message);
      return;
    }
    if (job !== revision) return;
    worker = new Worker(workerUrl);
    worker.onerror = (e) => error("Model could not load. " + e.message);
    worker.onmessage = ({ data: output }) => {
      worker.terminate();
      if (job !== revision) return;
      if (output.error) return error(output.error);
      for (const [k, v] of Object.entries(output.made)) cache.set(k, v);
      output.pieces = keys.map((k) => cache.get(k));
      for (const k of cache.keys())
        if (cache.size > 40 && !keys.includes(k)) cache.delete(k);
      data = output;
      $("measure").textContent =
        state.count +
        " slot" +
        (state.count === 1 ? "" : "s") +
        " · " +
        "Recessed MX seats";
      $("dimensions").textContent =
        "Box " + data.boxSize.map((x) => x.toFixed(1)).join(" × ") + " mm";
      $("message").textContent = waiting
        ? "Add an SVG or text to the lid."
        : "";
      if (missing >= 0)
        $("message").textContent =
          "Choose a topping SVG for slot " + (missing + 1) + ".";
      $("download").disabled = waiting || missing >= 0;
      show();
    };
    worker.postMessage({
      ...state,
      make,
      layers: artwork,
      lettering,
      design: waiting ? "Plain" : state.design,
    });
  }, 100);
}
choose(
  "shapes",
  [
    ["Rectangle", "rectangle-horizontal"],
    ["Square", "square"],
    ["Round", "circle"],
    ["Triangle", "triangle"],
    ["Hexagon", "hexagon"],
  ],
  "shape",
  generate,
);
choose(
  "patterns",
  [["Factory"], ["Hearts"], ["Plain"], ["Custom"]],
  "design",
  () => {
    if (state.design === "Custom") {
      state.view = "Lid";
      reveal();
    }
    generate();
  },
);
choose(
  "views",
  [["Set"], ["Box"], ["Lid"], ["Closed"], ["Piece"]],
  "view",
  () => {
    if (state.view === "Piece") editing = true;
    show();
  },
);
function count(n) {
  state.count = Math.max(1, Math.min(24, Math.round(n) || 1));
  state.cols = Math.min(
    state.count,
    Number.isInteger(Math.sqrt(state.count))
      ? Math.sqrt(state.count)
      : Math.ceil(Math.sqrt(state.count * 1.45)),
  );
  generate();
}
$("minus").onclick = () => count(state.count - 1);
$("plus").onclick = () => count(state.count + 1);
$("count").onchange = (e) => count(Number(e.target.value));
$("count").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
$("cols").onchange = (e) => {
  state.cols = Number(e.target.value);
  generate();
};
$("reset").onclick = () => {
  state = { ...defaults };
  layers = [];
  selected = -1;
  recipes = assortment();
  slot = 0;
  editing = false;
  $("upload").value = "";
  generate();
};
$("fit").onclick = resetView;
$("zoomIn").onclick = () => zoomBy(1.18);
$("zoomOut").onclick = () => zoomBy(1 / 1.18);
$("showCaps").onclick = () => {
  state.caps = !state.caps;
  show(false);
};
for (const key of ["boxColour", "lidColour", "artColour"])
  $(key).oninput = (e) => {
    state[key] = e.target.value;
    if (data) preview(data, { ...state, recipes, slot }, false);
  };
async function loadSvg(file) {
  if (file.size > 2000000) throw Error("Choose an SVG under 2 MB.");
  const xml = new DOMParser().parseFromString(
    await file.text(),
    "image/svg+xml",
  );
  const svg = xml.documentElement;
  if (svg.localName !== "svg" || xml.querySelector("parsererror"))
    throw Error("Please select a valid SVG.");
  if (
    svg.querySelector(
      "script,foreignObject,image,animate,animateTransform,set,iframe",
    )
  )
    throw Error("Use a static SVG with paths and shapes only.");
  for (const el of [svg, ...svg.querySelectorAll("*")]) {
    for (const attr of [...el.attributes]) {
      if (
        /^on/i.test(attr.name) ||
        (attr.localName === "href" && !attr.value.startsWith("#"))
      )
        el.removeAttribute(attr.name);
    }
  }
  const vb = svg.getAttribute("viewBox")?.trim().split(/[ ,]+/).map(Number);
  const w = vb?.[2] || parseFloat(svg.getAttribute("width")) || 500,
    h = vb?.[3] || parseFloat(svg.getAttribute("height")) || 500;
  if (!vb) svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  const scale = 1000 / Math.max(w, h);
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml",
    }),
  );
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width + 4;
  canvas.height = height + 4;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 2, 2, width, height);
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const pixels = new Uint8Array(rgba.length / 4);
  const opaque = [
    2 * canvas.width + 2,
    3 * canvas.width - 3,
    (height + 1) * canvas.width + 2,
    (height + 2) * canvas.width - 3,
  ].every(
    (i) =>
      rgba[i * 4 + 3] > 230 &&
      rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2] > 735,
  );
  for (let i = 0; i < pixels.length; i++) {
    let a = i * 4;
    pixels[i] = opaque
      ? rgba[a + 3] * (1 - (rgba[a] + rgba[a + 1] + rgba[a + 2]) / 765)
      : rgba[a + 3];
  }
  return { pixels, width: canvas.width, height: canvas.height };
}
function stl({ positions: p, indices: t }) {
  const raw = new Uint8Array(84 + (50 * t.length) / 3),
    dv = new DataView(raw.buffer);
  dv.setUint32(80, t.length / 3, true);
  let offset = 84;
  function put(x) {
    dv.setFloat32(offset, x, true);
    offset += 4;
  }
  for (let i = 0; i < t.length; i += 3) {
    let a = 3 * t[i],
      b = 3 * t[i + 1],
      c = 3 * t[i + 2];
    const x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2];
    const u = p[c] - p[a],
      v = p[c + 1] - p[a + 1],
      w = p[c + 2] - p[a + 2];
    const nx = y * w - z * v,
      ny = z * u - x * w,
      nz = x * v - y * u,
      l = Math.hypot(nx, ny, nz) || 1;
    put(nx / l);
    put(ny / l);
    put(nz / l);
    for (const j of [a, b, c]) {
      put(p[j]);
      put(p[j + 1]);
      put(p[j + 2]);
    }
    offset += 2;
  }
  return raw;
}
function save(name, bytes) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([bytes], { type: "application/octet-stream" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
const dialog = $("modal");
dialog.querySelector(".close").onclick = () => dialog.close();
$("download").onclick = () => {
  const prefix =
    "Donut-Factory-" +
    state.shape +
    "-" +
    state.count +
    "-" +
    "recessed" +
    "-" +
    (state.windowed ? "Window" : state.design);
  const files = [
    ["Box", data.base],
    [state.windowed ? "Window lid" : state.design + " lid", data.lid],
  ];
  $("body").innerHTML =
    "<h2>Download parts</h2><p>STL files in millimetres. The lid is face down for printing. Colours are preview only. Print one donut per slot.</p>";
  $("body").innerHTML +=
    "<p>Box " +
    dimensions(data.boxSize) +
    "<br>Lid " +
    dimensions(data.size) +
    "<br>Check both against your print bed.</p>";
  const groups = new Map();
  recipes.slice(0, state.count).forEach((r, i) => {
    let key = keyOf(r);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  });
  const notes = [
    "Lid: " + (state.windowed ? "Window" : state.design),
    "Box " + dimensions(data.boxSize) + " / Lid " + dimensions(data.size),
    "Preview colour guide (hex):",
  ];
  recipes
    .slice(0, state.count)
    .forEach((r, i) =>
      notes.push(
        "Slot " +
          (i + 1) +
          " - " +
          r.base +
          " / " +
          r.top +
          " - Dough " +
          r.dough +
          ", glaze " +
          r.cocoa +
          ", topping " +
          (r.top === "Plain" ? "none" : r.rainbow ? "assorted" : r.icing),
      ),
    );
  for (const [k, ids] of groups) {
    let r = recipes[ids[0]],
      label =
        "D" + (ids[0] + 1) + "-" + r.base + "-" + r.top + "-x" + ids.length;
    files.push([label, data.pieces[ids[0]]]);
    notes.push(label + " for slots " + ids.map((i) => i + 1).join(", "));
  }
  for (let [name, geometry] of files) {
    const btn = document.createElement("button");
    btn.className = "file";
    btn.innerHTML = button(name + "<span>STL ↓</span>");
    btn.onclick = () => save(prefix + "-" + name + ".stl", stl(geometry));
    $("body").append(btn);
  }
  const all = document.createElement("button");
  all.className = "primary";
  all.textContent = "Download all parts (.zip)";
  all.onclick = () => {
    const items = {};
    for (const [name, geo] of files)
      items[prefix + "-" + name + ".stl"] = stl(geo);
    items["Print notes.txt"] = strToU8(
      "Donut Factory — " +
        state.count +
        " MX switches. Print 1 box and 1 lid. " +
        "Switch mounts are built into the box." +
        " Change filament above 8 mm for icing and 10.8 mm for raised toppings.  Print at 100% scale in mm. Lid artwork faces the bed.\n" +
        notes.join("\n"),
    );
    save(prefix + ".zip", zipSync(items, { level: 3 }));
  };
  $("body").append(all);
  dialog.showModal();
};
$("help").onclick = () => {
  $("body").innerHTML =
    "<h2>Print guide</h2><p>Choose 1–24 slots. Check the box and lid dimensions against your printer’s bed before slicing.</p><ul><li>Each donut needs one MX switch. Fit it directly into the recessed seat in the box. Trim or fold the metal pins before fitting.</li><li>Print the box upright and the lid face down at 100% scale in millimetres. Test the fit with your filament first.</li><li>The Factory lid has shallow outlines for slicer painting. Window lids have a flat inner rim for optional flexible film. Choose Custom to add SVGs and text. Position each layer independently. Overlapping areas merge. Use simple filled SVG artwork with a transparent background. The preview shows the outside of the lid. The STL includes 0.05 mm outlines and is flipped for printing. Check small details and use the slicer paint tool for colour.</li><li>Choose Donuts to edit each slot. Ring donuts have a closed centre well. A topping SVG repeats around the ring or appears once on a filled donut. Use bold filled paths. Change filament above 8 mm for glaze and 10.8 mm for toppings. The ZIP groups matching shapes and lists quantities and slots in Print notes.</li></ul>";
  dialog.showModal();
};
generate();
