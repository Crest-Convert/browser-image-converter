import JSZip from "jszip";
import libheif from "libheif-js/wasm-bundle";

export const supportedInputFormats = ["heic", "heif", "jpg", "jpeg", "png", "webp", "gif", "bmp"] as const;
export const supportedOutputFormats = ["jpg", "png", "webp"] as const;

export type OutputFormat = (typeof supportedOutputFormats)[number];

export interface ConvertOptions {
  format?: OutputFormat;
  quality?: number;
  filename?: string;
  signal?: AbortSignal;
}

export interface BatchOptions extends ConvertOptions {
  maxFiles?: number;
  onProgress?: (completed: number, total: number, currentName: string) => void;
}

export interface ConvertedImage {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  source: Blob;
}

export interface ZipOptions {
  compression?: "STORE" | "DEFLATE";
  compressionLevel?: number;
}

export function isSupportedImage(file: Blob, filename?: string): boolean {
  const name = filename ?? fileName(file);
  return supportedInputFormats.some((format) => name.toLowerCase().endsWith(`.${format}`)) ||
    /image\/(hei[cf]|jpeg|png|webp|gif|bmp)/i.test(file.type);
}

export async function convertImage(source: Blob, options: ConvertOptions = {}): Promise<ConvertedImage> {
  assertBrowser();
  throwIfAborted(options.signal);
  const format = options.format ?? "jpg";
  const quality = normalizeQuality(options.quality ?? 0.9);
  const sourceName = fileName(source);
  if (!isSupportedImage(source, sourceName)) throw new TypeError(`Unsupported image format: ${sourceName}`);

  const bitmap = isHeic(source, sourceName) ? await decodeHeic(source) : await decodeBrowserImage(source);
  throwIfAborted(options.signal);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D rendering is unavailable in this browser.");
  if (format === "jpg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvasToBlob(canvas, format, quality);
  return {
    blob,
    filename: options.filename ?? replaceExtension(sourceName, format),
    width: canvas.width,
    height: canvas.height,
    source
  };
}

export async function convertImages(sources: Iterable<Blob>, options: BatchOptions = {}): Promise<ConvertedImage[]> {
  const items = Array.from(sources);
  const maxFiles = Math.max(1, options.maxFiles ?? 50);
  if (items.length > maxFiles) throw new RangeError(`Received ${items.length} files; maxFiles is ${maxFiles}.`);
  const converted: ConvertedImage[] = [];
  for (const source of items) {
    throwIfAborted(options.signal);
    converted.push(await convertImage(source, options));
    options.onProgress?.(converted.length, items.length, fileName(source));
  }
  return converted;
}

export async function createZip(images: Iterable<ConvertedImage>, options: ZipOptions = {}): Promise<Blob> {
  const zip = new JSZip();
  for (const image of images) zip.file(image.filename, image.blob);
  return zip.generateAsync({
    type: "blob",
    compression: options.compression ?? "DEFLATE",
    compressionOptions: { level: Math.min(9, Math.max(1, options.compressionLevel ?? 6)) }
  });
}

export function download(blob: Blob, filename: string): void {
  assertBrowser();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function fileName(file: Blob): string {
  return file instanceof File && file.name ? file.name : "image";
}

function isHeic(file: Blob, name: string): boolean {
  return /\.(heic|heif)$/i.test(name) || /image\/hei[cf]/i.test(file.type);
}

async function decodeHeic(file: Blob): Promise<ImageBitmap> {
  const decoder = new libheif.HeifDecoder();
  const image = decoder.decode(new Uint8Array(await file.arrayBuffer()))?.[0];
  if (!image) throw new Error("The HEIC or HEIF image could not be decoded.");
  const canvas = document.createElement("canvas");
  canvas.width = image.get_width();
  canvas.height = image.get_height();
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D rendering is unavailable in this browser.");
  const imageData = context.createImageData(canvas.width, canvas.height);
  await new Promise<void>((resolve, reject) => image.display(imageData, (result) => {
    if (result) resolve(); else reject(new Error("HEIC pixel decoding failed."));
  }));
  context.putImageData(imageData, 0, 0);
  return createImageBitmap(canvas);
}

async function decodeBrowserImage(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return await createImageBitmap(image);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, format: OutputFormat, quality: number): Promise<Blob> {
  const mime = format === "jpg" ? "image/jpeg" : `image/${format}`;
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error(`This browser could not encode ${format.toUpperCase()}.`)),
    mime,
    quality
  ));
}

function replaceExtension(name: string, format: OutputFormat): string {
  const stem = name.replace(/\.[^.]+$/, "") || "converted";
  return `${stem}.${format}`;
}

function normalizeQuality(quality: number): number {
  if (!Number.isFinite(quality)) throw new TypeError("quality must be a finite number.");
  return Math.min(1, Math.max(0, quality));
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason ?? new DOMException("Conversion aborted", "AbortError");
}

function assertBrowser(): void {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
    throw new Error("crestconvert runs in browsers and requires Canvas and createImageBitmap support.");
  }
}
