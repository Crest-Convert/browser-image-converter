export declare const supportedInputFormats: readonly ["heic", "heif", "jpg", "jpeg", "png", "webp", "gif", "bmp"];
export declare const supportedOutputFormats: readonly ["jpg", "png", "webp"];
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
export declare function isSupportedImage(file: Blob, filename?: string): boolean;
export declare function convertImage(source: Blob, options?: ConvertOptions): Promise<ConvertedImage>;
export declare function convertImages(sources: Iterable<Blob>, options?: BatchOptions): Promise<ConvertedImage[]>;
export declare function createZip(images: Iterable<ConvertedImage>, options?: ZipOptions): Promise<Blob>;
export declare function download(blob: Blob, filename: string): void;
