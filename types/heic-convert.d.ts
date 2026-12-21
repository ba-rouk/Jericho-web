declare module "heic-convert" {
  export type HeicConvertOptions = {
    buffer: Buffer | Uint8Array;
    format: "JPEG" | "PNG";
    quality?: number;
  };
  export default function convert(options: HeicConvertOptions): Promise<Buffer | Uint8Array>;
}
