declare module 'virtual:pdfjs-assets' {
  export const ASSETS_HASH: string;
  export const ASSETS_B64: string;
  export const ASSETS_INDEX: Record<string, readonly [number, number]>;
}

declare module 'virtual:grind-pdf-reader' {
  export const PDF_READER_BROTLI_BASE64: string;
  export const PDF_READER_HASH: string;
}
