/** Compatibility for callers that used to acquire and release a document stylesheet. */
export function mountLabStyles(_doc: Document): () => void {
  return () => { /* dsh-labs.css is bundled for the lifetime of the plugin. */ };
}
