/** DNS 和部分宿主的服务不接收取消信号。迟到的结果不再使用。 */
export async function raceAbort<T>(pending: Promise<T>, signal: AbortSignal): Promise<T> {
  let stop: () => void
  const timeout = new Promise<never>((_, reject) => {
    stop = () => reject(new Error('cancelled'))
    if (signal.aborted) stop()
    else signal.addEventListener('abort', stop, { once: true })
  })
  try { return await Promise.race([pending, timeout]) } finally { signal.removeEventListener('abort', stop!) }
}
