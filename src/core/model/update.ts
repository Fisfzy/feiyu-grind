/** `restart`：装好了，但要重开 DSH 才换上。`gone`：新旧都没装上，要去「插件」页重装。 */
export type UpdatePhase = 'idle' | 'running' | 'restart' | 'failed' | 'gone'
export interface UpdateView {
  readonly current: string
  readonly latest: string | null
  readonly phase: UpdatePhase
  /** DSH 里能不能直接更新。不能就给步骤。 */
  readonly able: boolean
}
