declare module "libraw-wasm" {
  export default class LibRaw {
    open(data: Uint8Array, settings?: Record<string, unknown>): Promise<void>;
    imageData(): Promise<{ width: number; height: number; data: Uint8Array }>;
    dispose(): void;
  }
}
