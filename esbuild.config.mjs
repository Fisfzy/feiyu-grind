import esbuild from 'esbuild';
import { builtinModules } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import process from 'process';

import { pdfReaderEmbedPlugin } from './src/platform/documents/pdfBundle.ts';

export const externals = [
  'obsidian',
  'electron',
  ...builtinModules,
  'node:*',
];

export const buildOptions = {
  entryPoints: {
    main: 'src/main.ts',
    styles: 'src/style/index.css',
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'es2022',
  charset: 'utf8',
  loader: {
    '.webp': 'dataurl',
    '.woff2': 'dataurl',
  },
  external: externals,
  outdir: '.',
  sourcemap: false,
  treeShaking: true,
  metafile: true,
  minify: false,
  logLevel: 'warning',
};

const manifestPlugin = {
  name: 'verify-manifest',
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length > 0) return;
      const manifestPath = 'manifest.json';
      if (!existsSync(manifestPath)) {
        throw new Error('manifest.json is missing from the plugin root');
      }
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
      if (manifest.version !== pkg.version || manifest.minAppVersion !== '1.13.0' || manifest.isDesktopOnly !== true) {
        throw new Error('manifest.json does not match package.json version and desktop baseline');
      }
      const written = Object.keys(result.metafile?.outputs ?? {});
      const allowed = new Set(['main.js', 'styles.css']);
      for (const out of written) {
        const name = out.replace(/^.*[\\/]/, '');
        if (!allowed.has(name)) {
          throw new Error(`Unexpected build artifact: ${name}`);
        }
      }
    });
  },
};

const mode = process.argv[2] ?? 'production';

if (mode === 'watch') {
  const context = await esbuild.context({ ...buildOptions, plugins: [pdfReaderEmbedPlugin(), manifestPlugin], logLevel: 'info' });
  await context.watch();
} else {
  await esbuild.build({
    ...buildOptions,
    minify: mode === 'production',
    plugins: [pdfReaderEmbedPlugin(), manifestPlugin],
  });
}
