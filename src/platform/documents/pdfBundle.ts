import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { brotliCompressSync, constants as zlibConstants } from 'node:zlib';

import type { Plugin } from 'esbuild';

export const PDF_READER_VIRTUAL_MODULE = 'virtual:grind-pdf-reader';
const PDFJS_CJS_CANVAS_CALL = 'require("@napi-rs/canvas")';

export function resolvePdfjsDir(explicit?: string): string {
  if (explicit) return explicit;
  try {
    const req = createRequire(join(process.cwd(), 'package.json'));
    return join(req.resolve('pdfjs-dist/package.json'), '..');
  } catch {
    return join(process.cwd(), 'node_modules/pdfjs-dist');
  }
}

/**
 * Strips @napi-rs/canvas loading from pdf.js so no native canvas addon is ever loaded
 * inside the Obsidian host or its child PDF reader process.
 */
export function noNativeCanvasPlugin(): Plugin {
  return {
    name: 'grind-no-native-canvas',
    setup(builder) {
      builder.onLoad({ filter: /pdf\.mjs$/ }, async (args) => {
        if (!/pdfjs-dist[\\/]legacy[\\/]build[\\/]pdf\.mjs$/.test(args.path)) return undefined;
        const code = await readFile(args.path, 'utf8');
        if (!code.includes(PDFJS_CJS_CANVAS_CALL)) {
          throw new Error('pdf.js @napi-rs/canvas loading pattern changed; update pdfBundle.ts review');
        }
        return { contents: code.replaceAll(PDFJS_CJS_CANVAS_CALL, 'undefined'), loader: 'js' };
      });
    },
  };
}

/** Packs CMaps, WASM and standard font metrics into one binary archive embedded in the reader bundle. */
export function pdfjsAssetsPlugin(pdfjsDir: string): Plugin {
  return {
    name: 'grind-pdfjs-embedded-assets',
    setup(builder) {
      builder.onResolve({ filter: /^virtual:pdfjs-assets$/ }, () => ({
        path: 'pdfjs-assets',
        namespace: 'grind-pdf-assets',
      }));
      builder.onLoad({ filter: /.*/, namespace: 'grind-pdf-assets' }, () => {
        const chunks: Buffer[] = [];
        const index: Record<string, readonly [number, number]> = {};
        let offset = 0;
        const addDir = (group: string, dir: string, filter: (name: string) => boolean): void => {
          for (const name of readdirSync(dir).sort()) {
            if (!filter(name)) continue;
            const bytes = readFileSync(join(dir, name));
            chunks.push(bytes);
            index[`${group}/${name}`] = [offset, bytes.byteLength];
            offset += bytes.byteLength;
          }
        };
        addDir('cmaps', join(pdfjsDir, 'cmaps'), (n) => n.endsWith('.bcmap'));
        addDir('wasm', join(pdfjsDir, 'wasm'), (n) => n.endsWith('.wasm'));
        addDir('standard_fonts', join(pdfjsDir, 'standard_fonts'), (n) => !n.endsWith('.txt') && !n.endsWith('LICENSE'));
        const blob = Buffer.concat(chunks);
        const hash = createHash('sha256').update(blob).digest('hex');
        const contents = [
          `export const ASSETS_HASH = ${JSON.stringify(hash)};`,
          `export const ASSETS_B64 = ${JSON.stringify(blob.toString('base64'))};`,
          `export const ASSETS_INDEX = ${JSON.stringify(index)};`,
        ].join('\n');
        return { contents, loader: 'js' };
      });
    },
  };
}

export interface BundlePdfReaderOptions {
  readonly entryPoint?: string;
  readonly pdfjsDistDir?: string;
  readonly minify?: boolean;
}

export interface BundledPdfReader {
  readonly source: string;
  readonly sourceBrotliBase64: string;
  readonly hash: string;
  readonly entryPoint: string;
}

/**
 * Builds PDF.js reader as ONE self-contained ESM script (pdf.js + worker + CMaps + WASM + fonts inlined).
 * Intended to be embedded into main.js at build time and materialized to an OS temp path at runtime.
 */
export async function bundlePdfReader(options: BundlePdfReaderOptions = {}): Promise<BundledPdfReader> {
  const { build } = await import('esbuild');
  const entryPoint = options.entryPoint ?? join(process.cwd(), 'src/platform/documents/pdfReaderEntry.ts');
  const pdfjsDir = resolvePdfjsDir(options.pdfjsDistDir);
  if (!existsSync(join(pdfjsDir, 'legacy/build/pdf.mjs'))) {
    throw new Error(`pdfjs-dist not found at ${pdfjsDir}; install pdfjs-dist@6.3.289 first`);
  }
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    charset: 'utf8',
    minify: options.minify ?? true,
    treeShaking: true,
    logLevel: 'warning',
    banner: { js: '/*! Contains PDF.js, Copyright Mozilla Foundation, Apache License 2.0. CMaps, fonts and WASM from pdfjs-dist. */' },
    plugins: [noNativeCanvasPlugin(), pdfjsAssetsPlugin(pdfjsDir)],
  });
  const output = result.outputFiles?.find((f) => f.path.endsWith('.mjs') || f.path.endsWith('.js')) ?? result.outputFiles?.[0];
  if (!output) throw new Error('pdf reader bundle produced no output');
  const source = output.text;
  const hash = createHash('sha256').update(source).digest('hex');
  return { source, sourceBrotliBase64: brotliCompressSync(Buffer.from(source, 'utf8'), { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 8 } }).toString('base64'), hash, entryPoint };
}

/**
 * esbuild plugin for the coordinator's main esbuild config:
 * lets src/main.ts `import { PDF_READER_SOURCE } from 'virtual:grind-pdf-reader'`
 * without emitting any extra release files (still only main.js, styles.css, manifest.json).
 */
export function pdfReaderEmbedPlugin(options: BundlePdfReaderOptions = {}): Plugin {
  let cached: Promise<BundledPdfReader> | undefined;
  return {
    name: 'grind-embed-pdf-reader',
    setup(builder) {
      builder.onResolve({ filter: /^virtual:grind-pdf-reader$/ }, () => ({
        path: 'pdf-reader-embedded',
        namespace: 'grind-pdf-embed',
      }));
      builder.onLoad({ filter: /.*/, namespace: 'grind-pdf-embed' }, async () => {
        cached ??= bundlePdfReader(options);
        const bundled = await cached;
        return {
          contents: `export const PDF_READER_BROTLI_BASE64 = ${JSON.stringify(bundled.sourceBrotliBase64)};\nexport const PDF_READER_HASH = ${JSON.stringify(bundled.hash)};\n`,
          loader: 'js',
        };
      });
    },
  };
}
