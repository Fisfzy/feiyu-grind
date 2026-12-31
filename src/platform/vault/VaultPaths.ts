import type { Vault } from 'obsidian';
import { FileSystemAdapter, normalizePath, TFolder } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import type { VaultPaths } from '../../contracts/paths';
import { createVaultPaths, DEFAULT_VAULT_ROOT, isAbsolutePathString, normalizeAbsolutePath, normalizeVaultPath } from '../../contracts/paths';

export type { VaultPaths } from '../../contracts/paths';
export { createVaultPaths, DEFAULT_VAULT_ROOT, normalizeVaultPath, normalizeVaultRoot } from '../../contracts/paths';

export function normalizeVaultFilePath(path: string): string {
  if (!path || isAbsolutePathString(path)) {
    throw new GrindError('validation', `需要 Vault 相对路径: ${path}`);
  }
  const relative = normalizeVaultPath(path);
  if (!relative) throw new GrindError('validation', 'Vault 文件路径不能为空');
  const normalized = normalizePath(relative);
  if (!normalized || normalized === '/' || normalized.startsWith('..')) {
    throw new GrindError('validation', `非法的 Vault 路径: ${path}`);
  }
  return normalized;
}

export function resolveVaultPaths(input?: string | VaultPaths): VaultPaths {
  if (input === undefined) return createVaultPaths(DEFAULT_VAULT_ROOT);
  if (typeof input === 'string') return createVaultPaths(input);
  return input;
}

export async function ensureVaultFolder(vault: Vault, folderPath: string): Promise<void> {
  const normalized = normalizeVaultFilePath(folderPath);
  const segments = normalized.split('/');
  let current = '';
  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    const candidate = normalizePath(current);
    const existing = vault.getAbstractFileByPath(candidate);
    if (existing) {
      if (!(existing instanceof TFolder)) {
        throw new GrindError('storage', `Vault 路径被文件占用，无法作为目录: ${candidate}`);
      }
      continue;
    }
    try {
      await vault.createFolder(candidate);
    } catch (error) {
      const after = vault.getAbstractFileByPath(candidate);
      if (after instanceof TFolder) continue;
      throw new GrindError('storage', `创建 Vault 目录失败: ${candidate}`, { cause: error });
    }
  }
}

export function isDesktopFileSystemAdapter(adapter: unknown): adapter is FileSystemAdapter {
  if (adapter instanceof FileSystemAdapter) return true;
  return (
    typeof adapter === 'object' &&
    adapter !== null &&
    typeof (adapter as { getBasePath?: unknown }).getBasePath === 'function' &&
    typeof (adapter as { getFullPath?: unknown }).getFullPath === 'function'
  );
}

export function getDesktopVaultBasePath(vault: Vault): string {
  const adapter = vault.adapter as unknown;
  if (!isDesktopFileSystemAdapter(adapter)) {
    throw new GrindError('unsupported_capability', '当前 Vault 适配器不是桌面 FileSystemAdapter，无法解析绝对路径');
  }
  const base = adapter.getBasePath();
  if (!base || !isAbsolutePathString(base)) {
    throw new GrindError('storage', '桌面 Vault 根路径不是有效的绝对路径');
  }
  return normalizeAbsolutePath(base);
}

export function resolveVaultAbsolutePath(vault: Vault, relativePath: string): string {
  const base = getDesktopVaultBasePath(vault);
  const relative = normalizeVaultFilePath(relativePath);
  return normalizeAbsolutePath(`${base}/${relative}`);
}

export function resolveCourseWorkspaceCwd(vault: Vault, courseId: CourseId, rootOrPaths?: string | VaultPaths): string {
  const paths = resolveVaultPaths(rootOrPaths);
  const workspacePath = normalizeVaultFilePath(paths.workspaceDir(courseId));
  return resolveVaultAbsolutePath(vault, workspacePath);
}

export interface CourseWorkspaceOptions {
  readonly root?: string;
  readonly paths?: VaultPaths;
  readonly instructions?: string;
}

export function defaultWorkspaceInstructions(courseId: CourseId): string {
  return `# Course workspace (${courseId})\n\nThis directory is the working directory for course ${courseId}. Course state is owned by the plugin Vault repositories.\n`;
}

export async function ensureCourseWorkspaceCwd(
  vault: Vault,
  courseId: CourseId,
  options: CourseWorkspaceOptions = {},
): Promise<string> {
  const paths = options.paths ?? resolveVaultPaths(options.root);
  const dir = normalizeVaultFilePath(paths.workspaceDir(courseId));
  await ensureVaultFolder(vault, dir);
  const instructionsPath = normalizeVaultFilePath(paths.workspaceInstructionsFile(courseId));
  if (!vault.getAbstractFileByPath(instructionsPath)) {
    try {
      await vault.create(instructionsPath, options.instructions ?? defaultWorkspaceInstructions(courseId));
    } catch (error) {
      if (!vault.getAbstractFileByPath(instructionsPath)) {
        throw new GrindError('storage', '创建课程 AGENTS.md 失败', { cause: error });
      }
    }
  }
  return resolveCourseWorkspaceCwd(vault, courseId, paths);
}

export class DesktopVaultPathAdapter {
  readonly paths: VaultPaths;

  constructor(readonly vault: Vault, rootOrPaths?: string | VaultPaths) {
    this.paths = resolveVaultPaths(rootOrPaths);
  }

  normalize(path: string): string {
    return normalizeVaultFilePath(path);
  }

  absolute(relativePath: string): string {
    return resolveVaultAbsolutePath(this.vault, relativePath);
  }

  courseWorkspaceCwd(courseId: CourseId): string {
    return resolveCourseWorkspaceCwd(this.vault, courseId, this.paths);
  }

  ensureCourseWorkspace(courseId: CourseId, instructions?: string): Promise<string> {
    return ensureCourseWorkspaceCwd(this.vault, courseId, {
      paths: this.paths,
      ...(instructions !== undefined ? { instructions } : {}),
    });
  }
}
