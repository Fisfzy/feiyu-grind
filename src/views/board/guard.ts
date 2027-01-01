/** A synchronous failure and its retry are confined to this card. */
export function mountGuarded(
  host: HTMLElement,
  render: (host: HTMLElement) => void,
  fallback: (host: HTMLElement, retry: () => void) => void,
): void {
  const draw = (): void => {
    host.replaceChildren();
    host.removeAttribute('data-dt2-wb-broken');
    try {
      render(host);
    } catch {
      host.replaceChildren();
      host.setAttribute('data-dt2-wb-broken', '');
      fallback(host, draw);
    }
  };
  draw();
}
