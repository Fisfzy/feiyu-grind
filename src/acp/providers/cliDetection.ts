import { execFile } from 'node:child_process';
import { accessSync, constants, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, win32 } from 'node:path';

export type CliResolutionSource = 'custom-path' | 'path' | 'not-found';

export interface CliResolution {
  readonly command: string | null;
  readonly configuredPath: string;
  readonly source: CliResolutionSource;
  readonly binaryNames: readonly string[];
  readonly searchedDirs: readonly string[];
}

export interface CliResolveOptions {
  readonly binaryNames: readonly string[];
  readonly cliPath?: string | undefined;
  readonly extraSearchDirs?: readonly string[] | undefined;
  readonly envPath?: string | undefined;
  readonly homeDir?: string | undefined;
  readonly platform?: NodeJS.Platform | undefined;
}

export function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1).trim();
    }
  }
  return trimmed;
}

export function expandHomePath(value: string, homeDir: string = homedir()): string {
  const cleaned = stripSurroundingQuotes(value);
  if (cleaned === '~') return homeDir;
  if (cleaned.startsWith('~/') || cleaned.startsWith('~\\')) {
    return `${homeDir.replace(/[\\/]+$/, '')}/${cleaned.slice(2)}`;
  }
  return cleaned;
}

export function isExecutableFile(candidate: string, platform: NodeJS.Platform = process.platform): boolean {
  if (!candidate || !isAbsolute(candidate)) return false;
  try {
    if (!statSync(candidate).isFile()) return false;
    if (platform !== 'win32') accessSync(candidate, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function childDirsMatching(parent: string, prefix: string, suffix: string): string[] {
  try {
    return readdirSync(parent)
      .filter((entry) => entry.startsWith(prefix))
      .sort()
      .reverse()
      .map((entry) => join(parent, entry, suffix));
  } catch {
    return [];
  }
}

/** GUI-launched Obsidian often has a minimal PATH, so well-known user binary dirs are appended. */
export function defaultCliSearchDirs(
  envPath: string = process.env.PATH ?? '',
  homeDir: string = homedir(),
  platform: NodeJS.Platform = process.platform,
): string[] {
  const entries = envPath
    .split(delimiter)
    .map((entry) => stripSurroundingQuotes(entry))
    .filter((entry) => entry.length > 0 && isAbsolute(entry));

  const versionsRoot = join(homeDir, '.nvm', 'versions', 'node');
  let nvmBinDirs: string[] = [];
  try {
    nvmBinDirs = readdirSync(versionsRoot)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .map((entry) => join(versionsRoot, entry, 'bin'));
  } catch {
    nvmBinDirs = [];
  }

  const homeExtras = [
    join(homeDir, '.local', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    join(homeDir, '.npm-global', 'bin'),
    join(homeDir, '.volta', 'bin'),
    join(homeDir, '.bun', 'bin'),
    join(homeDir, '.fnm', 'aliases', 'default', 'bin'),
    join(homeDir, '.asdf', 'shims'),
    join(homeDir, '.local', 'share', 'mise', 'shims'),
    join(homeDir, 'Library', 'pnpm'),
    join(homeDir, '.cargo', 'bin'),
    join(homeDir, '.nodenv', 'shims'),
    ...childDirsMatching(join(homeDir, '.local', 'share'), 'node-', 'bin'),
    ...nvmBinDirs,
  ];

  const seen = new Set<string>();
  const result: string[] = [];
  for (const dir of [...entries, ...homeExtras]) {
    const clean = platform === 'win32' ? win32.normalize(dir) : dir.replace(/\/+$/, '');
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

/** A CLI found by absolute path may still use /usr/bin/env to find its interpreter. */
export function cliLaunchPath(command: string, envPath?: string, homeDir?: string): string {
  const dirs = defaultCliSearchDirs(envPath, homeDir);
  if (isAbsolute(command)) dirs.unshift(dirname(command));
  return [...new Set(dirs)].join(delimiter);
}

export function findBinaryInDirs(
  binaryNames: readonly string[],
  dirs: readonly string[],
  platform: NodeJS.Platform = process.platform,
): string | null {
  for (const dir of dirs) {
    if (!dir || !isAbsolute(dir)) continue;
    for (const name of binaryNames) {
      const candidates = platform === 'win32' ? [`${name}.exe`, `${name}.cmd`, name] : [name];
      for (const fileName of candidates) {
        const candidate = join(dir, fileName);
        if (isExecutableFile(candidate, platform)) return candidate;
      }
    }
  }
  return null;
}

export function resolveCliBinary(options: CliResolveOptions): CliResolution {
  const platform = options.platform ?? process.platform;
  const homeDir = options.homeDir ?? homedir();
  const searchedDirs = [
    ...defaultCliSearchDirs(options.envPath ?? process.env.PATH ?? '', homeDir, platform),
    ...(options.extraSearchDirs ?? []).map((dir) => expandHomePath(dir, homeDir)).filter((dir) => isAbsolute(dir)),
  ];
  const dedupedDirs = [...new Set(searchedDirs)];
  const configuredRaw = stripSurroundingQuotes(options.cliPath ?? '');
  const configured = configuredRaw ? expandHomePath(configuredRaw, homeDir) : '';

  if (configured) {
    const hasSeparator = configured.includes('/') || configured.includes('\\');
    if (hasSeparator) {
      if (!isAbsolute(configured)) {
        return { command: null, configuredPath: configured, source: 'custom-path', binaryNames: options.binaryNames, searchedDirs: dedupedDirs };
      }
      const ok = isExecutableFile(configured, platform);
      return { command: ok ? configured : null, configuredPath: configured, source: ok ? 'custom-path' : 'not-found', binaryNames: options.binaryNames, searchedDirs: dedupedDirs };
    }
    const found = findBinaryInDirs([configured], dedupedDirs, platform);
    return {
      command: found,
      configuredPath: configured,
      source: found ? 'custom-path' : 'not-found',
      binaryNames: options.binaryNames,
      searchedDirs: dedupedDirs,
    };
  }

  const found = findBinaryInDirs(options.binaryNames, dedupedDirs, platform);
  return {
    command: found,
    configuredPath: '',
    source: found ? 'path' : 'not-found',
    binaryNames: options.binaryNames,
    searchedDirs: dedupedDirs,
  };
}

export type CliVersionRunner = (command: string, args: readonly string[]) => Promise<string>;

export const defaultCliVersionRunner: CliVersionRunner = (command, args) =>
  new Promise<string>((resolve, reject) => {
    execFile(command, [...args], {
      env: { ...process.env, PATH: cliLaunchPath(command) },
      shell: false, timeout: 8_000, windowsHide: true, maxBuffer: 1024 * 1024,
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve((stdout || stderr).trim());
    });
  });

export async function probeCliVersion(
  command: string,
  runner: CliVersionRunner = defaultCliVersionRunner,
): Promise<string | null> {
  try {
    const output = await runner(command, ['--version']);
    return output.split('\n').map((line) => line.trim()).filter(Boolean)[0] ?? null;
  } catch {
    return null;
  }
}
