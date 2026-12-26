// jsdom's Uint8Array is from a different realm than Node Buffers and WASM.
import { TextDecoder, TextEncoder } from "util";
Object.assign(globalThis, {
  Uint8Array: Object.getPrototypeOf(Buffer.prototype).constructor,
  TextEncoder, TextDecoder,
});

Object.defineProperty(window, "matchMedia", {
  value: (media: string) => ({
    matches: false, media, addListener: jest.fn(), removeListener: jest.fn(),
    addEventListener: jest.fn(), removeEventListener: jest.fn(),
  }),
});
