import { build } from 'esbuild';
import { readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const srcDir = join(rootDir, 'src');
const outDir = join(rootDir, '.tmp-tests');

function findTests(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findTests(fullPath));
    } else if (/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const entryPoints = findTests(srcDir);
if (entryPoints.length === 0) {
  console.log('No frontend tests found.');
  process.exit(0);
}

rmSync(outDir, { recursive: true, force: true });

const ignoreCssPlugin = {
  name: 'ignore-css',
  setup(buildCtx) {
    buildCtx.onResolve({ filter: /\.css$/ }, (args) => ({
      path: args.path,
      namespace: 'ignore-css',
    }));
    buildCtx.onLoad({ filter: /.*/, namespace: 'ignore-css' }, () => ({
      contents: '',
      loader: 'js',
    }));
  },
};

try {
  const result = await build({
    absWorkingDir: rootDir,
    entryPoints,
    outbase: srcDir,
    outdir: outDir,
    bundle: true,
    splitting: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    packages: 'external',
    plugins: [ignoreCssPlugin],
    loader: {
      '.jpg': 'dataurl',
      '.jpeg': 'dataurl',
      '.png': 'dataurl',
      '.svg': 'dataurl',
      '.webp': 'dataurl',
    },
    define: { 'import.meta.env': '{}' },
    outExtension: { '.js': '.mjs' },
    metafile: true,
  });

  const builtFiles = Object.keys(result.metafile.outputs)
    .filter((f) => /\.(test|spec)\.mjs$/.test(f))
    .map((f) => resolve(rootDir, f));
  const run = spawnSync(process.execPath, ['--test', ...builtFiles], {
    cwd: rootDir,
    stdio: 'inherit',
  });
  process.exit(run.status ?? 1);
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
