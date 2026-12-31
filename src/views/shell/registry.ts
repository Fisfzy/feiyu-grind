import type { ShellRouteKind } from './routes';
import type { PartialShellRouteRenderers, RouteRenderer } from './types';

export class RouteRegistry {
  private readonly renderers = new Map<ShellRouteKind, RouteRenderer>();

  constructor(initial?: PartialShellRouteRenderers) {
    if (initial) {
      for (const [kind, renderer] of Object.entries(initial) as [ShellRouteKind, RouteRenderer | undefined][]) {
        if (renderer) this.renderers.set(kind, renderer);
      }
    }
  }

  get(kind: ShellRouteKind): RouteRenderer | undefined {
    return this.renderers.get(kind);
  }

  set(kind: ShellRouteKind, renderer: RouteRenderer): () => void {
    const previous = this.renderers.get(kind);
    this.renderers.set(kind, renderer);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      if (this.renderers.get(kind) !== renderer) return;
      if (previous) this.renderers.set(kind, previous);
      else this.renderers.delete(kind);
    };
  }

  clear(): void {
    this.renderers.clear();
  }
}
