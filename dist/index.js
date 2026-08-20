import g from "jszip";
import u from "libheif-js/wasm-bundle";
const w = ["heic", "heif", "jpg", "jpeg", "png", "webp", "gif", "bmp"], R = ["jpg", "png", "webp"];
function l(e, t) {
  const n = t ?? m(e);
  return w.some((r) => n.toLowerCase().endsWith(`.${r}`)) || /image\/(hei[cf]|jpeg|png|webp|gif|bmp)/i.test(e.type);
}
async function p(e, t = {}) {
  d(), s(t.signal);
  const n = t.format ?? "jpg", r = x(t.quality ?? 0.9), i = m(e);
  if (!l(e, i)) throw new TypeError(`Unsupported image format: ${i}`);
  const o = b(e, i) ? await y(e) : await v(e);
  s(t.signal);
  const a = document.createElement("canvas");
  a.width = o.width, a.height = o.height;
  const c = a.getContext("2d");
  if (!c) throw new Error("Canvas 2D rendering is unavailable in this browser.");
  return n === "jpg" && (c.fillStyle = "#ffffff", c.fillRect(0, 0, a.width, a.height)), c.drawImage(o, 0, 0), o.close(), {
    blob: await E(a, n, r),
    filename: t.filename ?? I(i, n),
    width: a.width,
    height: a.height,
    source: e
  };
}
async function U(e, t = {}) {
  var o;
  const n = Array.from(e), r = Math.max(1, t.maxFiles ?? 50);
  if (n.length > r) throw new RangeError(`Received ${n.length} files; maxFiles is ${r}.`);
  const i = [];
  for (const a of n)
    s(t.signal), i.push(await p(a, t)), (o = t.onProgress) == null || o.call(t, i.length, n.length, m(a));
  return i;
}
async function B(e, t = {}) {
  const n = new g();
  for (const r of e) n.file(r.filename, r.blob);
  return n.generateAsync({
    type: "blob",
    compression: t.compression ?? "DEFLATE",
    compressionOptions: { level: Math.min(9, Math.max(1, t.compressionLevel ?? 6)) }
  });
}
function C(e, t) {
  d();
  const n = URL.createObjectURL(e), r = document.createElement("a");
  r.href = n, r.download = t, r.click(), setTimeout(() => URL.revokeObjectURL(n), 3e4);
}
function m(e) {
  return e instanceof File && e.name ? e.name : "image";
}
function b(e, t) {
  return /\.(heic|heif)$/i.test(t) || /image\/hei[cf]/i.test(e.type);
}
async function y(e) {
  var a;
  const n = (a = new u.HeifDecoder().decode(new Uint8Array(await e.arrayBuffer()))) == null ? void 0 : a[0];
  if (!n) throw new Error("The HEIC or HEIF image could not be decoded.");
  const r = document.createElement("canvas");
  r.width = n.get_width(), r.height = n.get_height();
  const i = r.getContext("2d");
  if (!i) throw new Error("Canvas 2D rendering is unavailable in this browser.");
  const o = i.createImageData(r.width, r.height);
  return await new Promise((c, f) => n.display(o, (h) => {
    h ? c() : f(new Error("HEIC pixel decoding failed."));
  })), i.putImageData(o, 0, 0), createImageBitmap(r);
}
async function v(e) {
  try {
    return await createImageBitmap(e);
  } catch {
    const t = URL.createObjectURL(e);
    try {
      const n = new Image();
      return n.src = t, await n.decode(), await createImageBitmap(n);
    } finally {
      URL.revokeObjectURL(t);
    }
  }
}
function E(e, t, n) {
  const r = t === "jpg" ? "image/jpeg" : `image/${t}`;
  return new Promise((i, o) => e.toBlob(
    (a) => a ? i(a) : o(new Error(`This browser could not encode ${t.toUpperCase()}.`)),
    r,
    n
  ));
}
function I(e, t) {
  return `${e.replace(/\.[^.]+$/, "") || "converted"}.${t}`;
}
function x(e) {
  if (!Number.isFinite(e)) throw new TypeError("quality must be a finite number.");
  return Math.min(1, Math.max(0, e));
}
function s(e) {
  if (e != null && e.aborted) throw e.reason ?? new DOMException("Conversion aborted", "AbortError");
}
function d() {
  if (typeof document > "u" || typeof createImageBitmap > "u")
    throw new Error("crestconvert runs in browsers and requires Canvas and createImageBitmap support.");
}
export {
  p as convertImage,
  U as convertImages,
  B as createZip,
  C as download,
  l as isSupportedImage,
  w as supportedInputFormats,
  R as supportedOutputFormats
};
