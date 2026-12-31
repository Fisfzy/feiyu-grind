export interface GptSovitsHardwareProfile {
  readonly platform: 'darwin' | 'win32' | 'linux';
  readonly arch: string;
  readonly memoryGb: number;
  readonly freeDiskGb: number;
  readonly gpus?: readonly { readonly name: string; readonly memoryGb: number }[] | undefined;
  readonly hasGit: boolean;
  readonly hasUv?: boolean | undefined;
  readonly pythonVersion?: string | undefined;
  readonly hasCompiler?: boolean | undefined;
  readonly version?: 'v2Pro' | 'v2ProPlus' | 'v4' | 'v5turbo' | undefined;
}

export interface GptSovitsSetupCheck {
  readonly device: 'cuda' | 'mps' | 'cpu';
  readonly supported: boolean;
  readonly blocked?: 'intel-mac' | 'disk' | 'memory' | 'gpu-too-small' | undefined;
  readonly missing: readonly ('git' | 'python' | 'compiler')[];
  readonly downloadGb: number;
  readonly diskGb: number;
  readonly notes: readonly string[];
}

const SIZE_TABLE: Record<string, { downloadGb: number; diskGb: number; minMem: number }> = {
  v2Pro: { downloadGb: 4.5, diskGb: 12, minMem: 12 },
  v2ProPlus: { downloadGb: 5.2, diskGb: 14, minMem: 16 },
  v4: { downloadGb: 6.5, diskGb: 18, minMem: 16 },
  v5turbo: { downloadGb: 6.8, diskGb: 18, minMem: 16 },
};

/** Preflight check shown before any local GPT-SoVITS setup. Never downloads or runs installers. */
export function checkGptSovitsSetup(profile: GptSovitsHardwareProfile): GptSovitsSetupCheck {
  const version = profile.version ?? 'v2Pro';
  const size = SIZE_TABLE[version] ?? SIZE_TABLE.v2Pro!;
  const cuda = profile.gpus?.find((gpu) => /nvidia|rtx|geforce/i.test(gpu.name));
  const device: 'cuda' | 'mps' | 'cpu' = cuda ? 'cuda' : profile.platform === 'darwin' && profile.arch === 'arm64' ? 'mps' : 'cpu';
  const missing: ('git' | 'python' | 'compiler')[] = [];
  if (!profile.hasGit) missing.push('git');
  const pyOk = profile.pythonVersion ? /^3\.(10|11|12)(\.|$)/.test(profile.pythonVersion) : Boolean(profile.hasUv);
  if (!pyOk) missing.push('python');
  if (!profile.hasCompiler && device === 'cpu') missing.push('compiler');

  const notes: string[] = [
    `预计下载约 ${size.downloadGb} GB，安装后占用约 ${size.diskGb} GB 磁盘（不含后续音色权重）。`,
    '安装前需用户明确确认；插件只连接已有服务或以无 shell 参数启动已有安装，不自动执行 pip/git 脚本。',
  ];
  if (profile.platform === 'darwin' && profile.arch !== 'arm64') {
    return { device, supported: false, blocked: 'intel-mac', missing, downloadGb: size.downloadGb, diskGb: size.diskGb, notes: ['Intel Mac 不受支持：缺少稳定 MPS/CUDA 加速，建议使用远程 GPT-SoVITS 或云端音色。', ...notes] };
  }
  if (profile.freeDiskGb < size.diskGb) {
    return { device, supported: false, blocked: 'disk', missing, downloadGb: size.downloadGb, diskGb: size.diskGb, notes: [`剩余磁盘 ${profile.freeDiskGb} GB 不足 ${size.diskGb} GB。`, ...notes] };
  }
  if (profile.memoryGb < size.minMem) {
    return { device, supported: false, blocked: 'memory', missing, downloadGb: size.downloadGb, diskGb: size.diskGb, notes: [`内存 ${profile.memoryGb} GB 低于建议的 ${size.minMem} GB，本机推理可能不可用。`, ...notes] };
  }
  return { device, missing, downloadGb: size.downloadGb, diskGb: size.diskGb, supported: missing.length === 0, ...(missing.length ? { notes: [...notes, `缺少本机工具：${missing.join(', ')}`] } : { notes }) };
}
