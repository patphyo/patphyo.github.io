import init from "../node_modules/manifold-3d/manifold.js";
import wasm from "../node_modules/manifold-3d/manifold.wasm";
import mountData from "./mount.bin";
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
    let rem = n,
      prev = 0,
      y = 0;
    for (let j = h; j > 0 && rem; j--) {
      const count = Math.min(j, rem);
      if (prev) y += p * ((prev - count) % 2 === 0 ? 1 : Math.sqrt(0.75));
      row(count, y);
      prev = count;
      rem -= count;
    }
    const offset =
      Math.max(
        ...pts.map(([x, y]) => Math.sqrt(0.75) * Math.abs(x) + 0.5 * y),
      ) / 1.5;
    for (const pt of pts) pt[1] -= offset;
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
  const positions = m.vertProperties.slice(),
    indices = m.triVerts.slice();
  // The STL coordinates are float32. Discard triangles that collapse at this precision.
  let n = 0;
  for (let j = 0; j < indices.length; j += 3) {
    const a = 3 * indices[j],
      b = 3 * indices[j + 1],
      c = 3 * indices[j + 2];
    let x = positions[b] - positions[a],
      y = positions[b + 1] - positions[a + 1],
      z = positions[b + 2] - positions[a + 2];
    let u = positions[c] - positions[a],
      v = positions[c + 1] - positions[a + 1],
      w = positions[c + 2] - positions[a + 2];
    if (x * v === y * u && y * w === z * v && z * u === x * w) continue;
    indices[n++] = a / 3;
    indices[n++] = b / 3;
    indices[n++] = c / 3;
  }
  return { positions, indices: indices.slice(0, n) };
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
  const ring = r.base === "Ring",
    scale = r.percent / 100;
  let top;
  if (r.top === "SVG") {
    const shape = art(
      { svg: r.svg, angle: 0, topping: true, scale: 100 },
      [27, 27],
      () => [
        [-12, -12],
        [12, -12],
        [12, 12],
        [-12, 12],
      ],
      C,
    );
    let fitted = shape.scale([scale, scale]);
    if (ring) {
      // Repeat the uncut motif along the icing ring.
      const copies = Math.max(1, r.repeat || 6);
      const stamp = shape
        .scale([0.182 * scale, 0.182 * scale])
        .translate([0, 8.98]);
      fitted = C.union(
        Array.from({ length: copies }, (_, i) =>
          stamp.rotate((360 * i) / copies),
        ),
      );
    } else fitted = fitted.intersect(C.circle(10.95, 144));
    top = fitted.extrude(0.98).translate([0, 0, 10.56]);
  } else {
    top = model(r.top);
    if (ring && ["Blossoms", "Jam"].includes(r.top)) {
      const k = (r.top === "Blossoms" ? 0.205 : 0.49) * scale;
      const stamp = top.scale([k, k, 1]).translate([0, 8.9, 0]);
      const count = r.top === "Jam" ? 10 : 7;
      top = M.union(
        Array.from({ length: count }, (_, i) =>
          stamp.rotate([0, 0, (i * 360) / count]),
        ),
      );
    } else if (ring) {
      if (r.top === "Waves")
        top = top.subtract(M.cylinder(14, 6.55, 6.55, 144));
      if (scale < 1)
        top = top.warp((p) => {
          let d = Math.hypot(p[0], p[1]),
            k = (9 + (d - 9) * scale) / d;
          p[0] *= k;
          p[1] *= k;
        });
    } else top = top.scale([scale, scale, 1]);
  }
  const result = base.add(top.rotate([0, 0, -(r.angle || 0)])).simplify(0.001);
  if (result.decompose().length !== 1)
    throw Error("Topping did not join. Try a larger size or a simpler SVG.");
  return pack(result);
}
function branded(c, profile, size, C) {
  const [w, h] = size;
  const safe = new C([profile(2.1)]);
  function word(mask, width, height, y) {
    return art(
      { svg: mask, topping: true, scale: 100 },
      [width + 7, height + 7],
      profile,
      C,
    ).translate([0, y]);
  }
  const u = Math.min(w * 0.89, h * 0.91);
  const label = C.union([
    word(c.lettering[0], u * 0.77, u * 0.32, -u * 0.055),
    word(c.lettering[1], u * 0.59, u * 0.116, -u * 0.313),
  ]);
  const rad = u * 0.128;
  const disk = (r) => C.circle(r, 96).translate([0, u * 0.268]);
  const donut = disk(rad).subtract(disk(rad * 0.357));
  const sprinkle = C.square([rad * 0.19, rad * 0.032], true).offset(
    rad * 0.047,
    "Round",
    2,
    12,
  );
  const sticks = C.union(
    Array.from({ length: 10 }, (_, i) => {
      const a = (i * tau) / 10,
        r = rad * (0.69 + 0.063 * Math.sin(i * 4));
      return sprinkle
        .rotate(39 + i * 137)
        .translate([Math.cos(a) * r, u * 0.268 + Math.sin(a) * r]);
    }),
  );
  const full = C.union([donut, label]);
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 10; i++) {
    const f = (lo + hi) / 2;
    if (full.scale([f, f]).subtract(safe).isEmpty()) lo = f;
    else hi = f;
  }
  const a = label.scale([lo, lo]),
    b = donut.scale([lo, lo]),
    dots = sticks.scale([lo, lo]);
  const pitch = Math.max(4, Math.min(10, u * 0.082));
  let bars = [];
  for (let i = -Math.ceil(w / 2 / pitch); i <= w / 2 / pitch; i++)
    bars.push(C.square([pitch * 0.47, 2 * h], true).translate([i * pitch, 0]));
  const blank = C.union([a, b]).offset(
    Math.max(0.85, u * 0.019),
    "Round",
    2,
    12,
  );
  const stripe = C.union(bars).intersect(safe).subtract(blank).simplify(0.04);
  return [
    [stripe, "#ffd6e2"],
    [a, "art"],
    [b.subtract(dots), "#f4719a"],
    [dots, "#fff6df"],
  ];
}
function windowCut(shape, profile, size, C) {
  const b = profile(-0.4);
  if (["Rectangle", "Square"].includes(shape)) {
    const w = size[0] - 13.6,
      h = size[1] - 13.6,
      r = Math.min(12, w * 0.41, h * 0.41);
    return C.square([w - 2 * r, h - 2 * r], true).offset(r, "Round", 2, 168);
  }
  return new C([b]);
}
function recess(base, pts, profile, M, C) {
  const hole = new C(
    [
      [
        [0, 0],
        [11.26, 0],
        [11.26, 10.05],
        [11.75, 10.05],
        [12.54, 11.4],
        [13.58, 12.34],
        [14.43, 13.38],
        [14.86, 14.44],
        [15.05, 15.26],
        [15.05, 17.4],
        [0, 17.4],
      ],
    ],
    "EvenOdd",
  ).revolve(168);
  const holes = M.union(pts.map(([x, y]) => hole.translate([x, y, 0])));
  const fill = new C([profile(0.16)])
    .extrude(14.9)
    .translate([0, 0, 1.55])
    .subtract(holes);
  return base.add(fill).simplify(0.0004);
}

self.onmessage = async ({ data: c }) => {
  try {
    const { Manifold: M, Mesh, CrossSection: C } = await ready;
    const p = 30.6;
    const pts = layout(c.shape, c.count, p, c.cols);
    for (let i = 0; i < pts.length; i++)
      for (let j = 0; j < i; j++)
        if (
          Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) <
          p - 0.0001
        )
          throw Error("Slots overlap. Please choose a different layout.");
    const profile = outline(c.shape, pts, 15.6);
    outlineCache = profile(3.6);
    const make = (levels) =>
      loft(
        levels.map(([d, z]) => profile(d).map(([x, y]) => [x, y, z])),
        M,
        Mesh,
      );
    let base = make(boxProfile),
      lid = make(lidProfile);
    const mount = new M(new Mesh(binary(mountData))).translate([0, 0, 1.7]);
    base = M.union([base, ...pts.map(([x, y]) => mount.translate([x, y, 0]))]);
    base = recess(base, pts, profile, M, C);
    const bounds = lid.boundingBox(),
      size = bounds.max.map((a, i) => a - bounds.min[i]);
    let ink = null,
      decals = [];
    if (c.windowed) {
      const open = windowCut(c.shape, profile, size, C);
      lid = lid.subtract(open.extrude(3).translate([0, 0, -0.2]));
    } else if (c.design === "Factory") {
      const layers = branded(c, profile, size, C);
      const outlines = [];
      for (const [reg, color] of layers) {
        if (reg.isEmpty()) continue;
        decals.push({ geo: pack(reg.extrude(0.018)), color });
        outlines.push(
          reg
            .offset(0.16, "Round", 2, 12)
            .subtract(reg.offset(-0.16, "Round", 2, 12)),
        );
      }
      const cuts = C.union(outlines).simplify(0.018);
      lid = lid
        .subtract(cuts.extrude(0.25).translate([0, 0, -0.2]))
        .simplify(0.0001);
    } else if (c.design !== "Plain") {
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
      ink,
      decals,
      pts,
      size,
      boxSize: bb.max.map((a, i) => a - bb.min[i]),
      center: bounds.max.map((a, i) => (a + bounds.min[i]) / 2),
    });
  } catch (e) {
    self.postMessage({ error: e.message || String(e) });
  }
};
