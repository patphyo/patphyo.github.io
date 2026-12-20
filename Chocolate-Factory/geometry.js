import init from "../node_modules/manifold-3d/manifold.js";
import wasm from "../node_modules/manifold-3d/manifold.wasm";
import mountData from "./mount.bin";
import linerData from "./liner.bin";
import { contours } from "d3-contour";
const tau = Math.PI * 2;
const ready = init({ wasmBinary: wasm, locateFile: (f) => f }).then((lib) => {
  lib.setup();
  return lib;
});
function binary(data) {
  const a = data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  );
  const [n] = new Uint32Array(a, 0, 2);
  return {
    vertProperties: new Float32Array(a, 8, 3 * n),
    triVerts: new Uint32Array(a, 8 + 12 * n),
    numProp: 3,
  };
}
function layout(shape, n, p, cols) {
  const pts = [];
  function row(count, y) {
    for (let i = 0; i < count; i++) pts.push([(i - (count - 1) / 2) * p, y]);
  }
  if (shape === "Round") {
    function rings(k) {
      if (k === 1) {
        pts.push([0, 0]);
        return 0;
      }
      if (k < 7) {
        let r = p / (2 * Math.sin(Math.PI / k));
        for (let i = 0; i < k; i++)
          pts.push([r * Math.sin((tau * i) / k), r * Math.cos((tau * i) / k)]);
        return r;
      }
      let best = Infinity,
        num;
      function rad(q) {
        return q <= 1 ? 0 : p / (2 * Math.sin(Math.PI / q));
      }
      for (let j = 1; j <= Math.min(7, k - 3); j++) {
        let r = Math.max(rad(k - j), p + rad(j));
        if (r < best) {
          best = r;
          num = j;
        }
      }
      rings(num);
      for (let i = 0; i < k - num; i++)
        pts.push([
          best * Math.sin((tau * i) / (k - num)),
          best * Math.cos((tau * i) / (k - num)),
        ]);
      return best;
    }
    rings(n);
  } else if (shape === "Triangle") {
    const h = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2);
    let rem = n;
    for (let j = h; j > 0 && rem; j--) {
      let count = Math.min(j, rem - Math.max(0, j - 2));
      row(count, (h - j) * p * Math.sqrt(0.75));
      rem -= count;
    }
    const offset = ((h - 1) * p * Math.sqrt(0.75)) / 3;
    for (let pt of pts) pt[1] -= offset;
  } else {
    let c = ["Square", "Hexagon"].includes(shape)
      ? Math.ceil(Math.sqrt(n))
      : Math.min(n, cols);
    const r = Math.ceil(n / c);
    for (let j = 0; j < r; j++)
      row(Math.min(c, n - j * c), ((r - 1) / 2 - j) * p);
  }
  return pts;
}
function outline(shape, pts, pad) {
  const support = (x, y) =>
    Math.max(...pts.map(([a, b]) => x * a + y * b)) + pad;
  const X = support(1, 0),
    Y = support(0, 1);
  if (shape === "Round") {
    const r = Math.max(...pts.map((v) => Math.hypot(...v))) + pad;
    return (d) =>
      Array.from({ length: 192 }, (_, i) => [
        (r + d) * Math.cos((i * tau) / 192),
        (r + d) * Math.sin((i * tau) / 192),
      ]);
  }
  let corners,
    fillet = 2.5;
  if (shape === "Triangle" || shape === "Hexagon") {
    const k = shape === "Triangle" ? 3 : 6;
    fillet = pts.length === 1 ? 5 : Math.min(pad - 0.6, 12);
    const a0 = Math.PI / 2;
    const inner = Math.max(
      ...Array.from({ length: k }, (_, i) => {
        let a = a0 + ((i + 0.5) * tau) / k;
        return support(Math.cos(a), Math.sin(a));
      }),
    );
    const radius = (inner - fillet) / Math.cos(Math.PI / k);
    corners = Array.from({ length: k }, (_, i) => [
      radius * Math.cos(a0 + (i * tau) / k),
      radius * Math.sin(a0 + (i * tau) / k),
    ]);
  } else {
    const w = (shape === "Square" ? Math.max(X, Y) : X) - fillet,
      h = (shape === "Square" ? Math.max(X, Y) : Y) - fillet;
    corners = [
      [w, h],
      [-w, h],
      [-w, -h],
      [w, -h],
    ];
  }
  return (d) =>
    corners.flatMap(([x, y], i) => {
      const [px, py] = corners[(i + corners.length - 1) % corners.length];
      const start = Math.atan2(y - py, x - px) - Math.PI / 2;
      const count = Math.ceil(128 / corners.length);
      return Array.from({ length: count + 1 }, (_, j) => {
        let a = start + (j * tau) / (corners.length * count);
        return [x + (fillet + d) * Math.cos(a), y + (fillet + d) * Math.sin(a)];
      });
    });
}
function loft(rings, M, Mesh, closed = false) {
  const n = rings[0].length,
    verts = rings.flat(2),
    faces = [],
    end = verts.length / 3 - n;
  for (let j = 0; j < rings.length - (closed ? 0 : 1); j++) {
    const a = j * n,
      b = ((j + 1) % rings.length) * n;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      faces.push(a + i, a + next, b + next, a + i, b + next, b + i);
    }
  }
  if (!closed)
    for (let i = 1; i < n - 1; i++)
      faces.push(0, i + 1, i, end, end + i, end + i + 1);
  return new M(
    new Mesh({
      numProp: 3,
      vertProperties: new Float32Array(verts),
      triVerts: new Uint32Array(faces),
    }),
  );
}
const boxProfile = [
  [3.9, 0],
  [4.4, 0.5],
  [4.4, 16.8],
  [2.8, 16.8],
  [2.8, 11.7],
  [1.6, 11.7],
  [1.6, 15.1],
  [0, 15.1],
  [0, 1.8],
];
const lidProfile = [
  [6.4, 0],
  [6.4, 1.6],
  [5, 1.6],
  [4.4, 2.2],
  [4.4, 13],
  [2.6, 13],
  [2.6, 17.4],
  [2.2, 17.8],
  [2, 17.8],
  [1.604, 15.8],
  [1.604, 12.8],
  [2.65, 11.75],
  [2.8, 11.4],
  [2.8, 1.6],
];
function heart(x, y, r, rot) {
  return Array.from({ length: 52 }, (_, i) => {
    const t = (-i * tau) / 52,
      a = r * Math.sin(t) ** 3,
      b =
        (r *
          (13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t) +
            2)) /
        16;
    return [
      x + a * Math.cos(rot) - b * Math.sin(rot),
      y + a * Math.sin(rot) + b * Math.cos(rot),
    ];
  });
}
function art(config, bounds, outline, C) {
  if (config.design === "Custom") {
    const parts = config.layers.map((l) => art(l, bounds, outline, C));
    return C.union(parts).simplify(0.012);
  }
  const [w, h] = bounds;
  let seed = 238;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const safe = new C([outline(3.6)]);
  if (config.design === "Hearts") {
    const shapes = [],
      circles = [];
    for (const rad of [7, 5, 3.5, 2.55]) {
      for (let i = 0; i < (w * h) / 9; i++) {
        let x = (rand() - 0.5) * w,
          y = (rand() - 0.5) * h,
          r = rad * (0.89 + 0.15 * rand());
        if (
          circles.some(
            ([a, b, s]) => (x - a) ** 2 + (y - b) ** 2 < (r + s + 1.15) ** 2,
          )
        )
          continue;
        const poly = heart(x, y, r, rand() * 1.3 - 0.65);
        if (!poly.every(([a, b]) => inside(a, b, outlineCache))) continue;
        circles.push([x, y, r]);
        shapes.push(poly);
      }
    }
    return new C(shapes, "NonZero");
  }
  const { pixels, width, height } = config.svg;
  const paths = contours()
    .size([width, height])
    .thresholds([128])(pixels)[0]
    .coordinates.flat();
  if (!paths.length)
    throw Error("No visible SVG shapes found. Try a filled design.");
  const xs = paths.flat().map((q) => q[0]),
    ys = paths.flat().map((q) => q[1]);
  if (xs.length > 90000)
    throw Error("Too many contours. Please simplify the SVG.");
  const [l, r, t, b] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const ratio =
    (Math.min((w - 7) / (r - l), (h - 7) / (b - t)) * config.scale) / 100;
  const shape = new C(
    paths.map((path) =>
      path.map(([x, y]) => [
        (x - (l + r) / 2) * ratio,
        ((t + b) / 2 - y) * ratio,
      ]),
    ),
    "EvenOdd",
  ).simplify(0.055);
  const turned = shape.rotate(-(config.angle || 0));
  if (config.topping) return turned;
  let fitted = turned;
  if (!turned.subtract(safe).isEmpty()) {
    let low = 0,
      high = 1;
    for (let i = 0; i < 14; i++) {
      const m = (low + high) / 2;
      if (turned.scale([m, m]).subtract(safe).isEmpty()) low = m;
      else high = m;
    }
    fitted = turned.scale([low, low]);
  }
  if (fitted.isEmpty())
    throw Error("Design falls outside the lid. Reduce the size.");
  // Move along each axis within the available outline.
  for (const [axis, value] of [
    [0, config.x],
    [1, config.y],
  ]) {
    if (!value) continue;
    let lo = 0,
      hi = bounds[axis];
    const move = (v) =>
      fitted.translate(
        axis === 0 ? [Math.sign(value) * v, 0] : [0, Math.sign(value) * v],
      );
    for (let i = 0; i < 13; i++) {
      const mid = (lo + hi) / 2;
      if (move(mid).subtract(safe).isEmpty()) lo = mid;
      else hi = mid;
    }
    fitted = move((lo * Math.abs(value)) / 100);
  }
  return fitted;
}
let outlineCache;
function inside(x, y, poly) {
  for (let i = 0; i < poly.length; i++) {
    let [a, b] = poly[i],
      [c, d] = poly[(i + 1) % poly.length];
    if ((c - a) * (y - b) - (d - b) * (x - a) < 0) return false;
  }
  return true;
}
function pack(o) {
  if (o.isEmpty() || o.status() !== "NoError")
    throw Error("Mesh validation failed. Try a simpler design.");
  const m = o.getMesh();
  return { positions: m.vertProperties.slice(), indices: m.triVerts.slice() };
}
import ingredients from "./recipes.bin";
import catalog from "./recipes.json";
function makeCandy(r, M, Mesh, C) {
  function model(name) {
    const [off, len] = catalog[name];
    return new M(new Mesh(binary(ingredients.subarray(off, off + len))));
  }
  const base = model(r.base);
  if (r.top === "Plain") return pack(base);
  const area = base.slice(9.999).offset(-0.09);
  let top;
  if (r.top === "SVG") {
    const shape = art(
      { design: "SVG", svg: r.svg, angle: r.angle, topping: true, scale: 100 },
      [27, 27],
      () => [
        [-11, -11],
        [11, -11],
        [11, 11],
        [-11, 11],
      ],
      C,
    );
    top = shape.extrude(0.65).translate([0, 0, 9.95]);
  } else top = model(r.top);
  const foot = top.slice(9.98);
  let lo = 0,
    hi = r.top === "SVG" ? 1.6 : 1;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    if (foot.scale([mid, mid]).subtract(area).isEmpty()) lo = mid;
    else hi = mid;
  }
  if (lo < 0.15) throw Error("This topping needs a larger flat area.");
  const scale = (lo * r.percent) / 100;
  const combined = base.add(top.scale([scale, scale, 1])).simplify(0.0005);
  if (combined.decompose().length !== 1)
    throw Error("Loose topping. Try another combination.");
  return pack(combined);
}

self.onmessage = async ({ data: c }) => {
  try {
    const { Manifold: M, Mesh, CrossSection: C } = await ready;
    const p = c.wrapper ? 37 : 30.6;
    const pts = layout(c.shape, c.count, p, c.cols);
    const profile = outline(c.shape, pts, c.wrapper ? 19 : 15.6);
    outlineCache = profile(3.6);
    const make = (levels) =>
      loft(
        levels.map(([d, z]) => profile(d).map(([x, y]) => [x, y, z])),
        M,
        Mesh,
      );
    let base = make(boxProfile),
      lid = make(lidProfile);
    const mount = c.wrapper
      ? loft(
          [
            [18.28, 1.5],
            [18.28, 3],
            [17.48, 3],
            [17.48, 1.5],
          ].map(([r, z]) =>
            Array.from({ length: 128 }, (_, i) => [
              r * Math.cos((i * tau) / 128),
              r * Math.sin((i * tau) / 128),
              z,
            ]),
          ),
          M,
          Mesh,
          true,
        )
      : new M(new Mesh(binary(mountData))).translate([0, 0, 1.7]);
    base = M.union([base, ...pts.map(([x, y]) => mount.translate([x, y, 0]))]);
    const bounds = lid.boundingBox(),
      size = bounds.max.map((a, i) => a - bounds.min[i]);
    let ink = null;
    if (c.design !== "Plain") {
      const regions = art(c, size, profile, C);
      const groove = regions
        .offset(0.19, "Round", 2, 12)
        .subtract(regions.offset(-0.19, "Round", 2, 12))
        .simplify(0.025);
      if (groove.isEmpty())
        throw Error("SVG details are too small to engrave.");
      lid = lid.subtract(groove.extrude(0.25).translate([0, 0, -0.2]));
      ink = pack(regions.extrude(0.02));
    }
    const bb = base.boundingBox();
    const made = {};
    for (const [key, recipe] of Object.entries(c.make))
      made[key] = makeCandy(recipe, M, Mesh, C);
    self.postMessage({
      made,
      base: pack(base),
      lid: pack(lid.mirror([0, 1, 0])),
      liner: c.wrapper ? pack(new M(new Mesh(binary(linerData)))) : null,
      ink,
      pts,
      size,
      boxSize: bb.max.map((a, i) => a - bb.min[i]),
      center: bounds.max.map((a, i) => (a + bounds.min[i]) / 2),
    });
  } catch (e) {
    self.postMessage({ error: e.message || String(e) });
  }
};
