import { checkModel, modelOf, settings, stopTime } from '@/core/model/lecture/physics/registry';
import type { ExperimentRenderContext, ExperimentRenderPort } from '@/views/board/ports';

import { createLabBench } from './LabBench';

/** Port consumed by WhiteboardView's `integrations.renderExperiment` slot. */
export function createExperimentRenderPort(): ExperimentRenderPort {
  return (container: HTMLElement, context: ExperimentRenderContext): (() => void) => {
    const { action, zh } = context;
    const spec = modelOf(action.model);
    const issues = checkModel(action);
    if (!spec || issues.length > 0) {
      const p = container.ownerDocument.createElement('p');
      p.setAttribute('role', 'alert');
      p.className = 'dsh-grind-lab-error';
      p.textContent = issues.join(' ') || (zh ? '找不到这个实验模型。' : 'Unknown experiment model.');
      container.appendChild(p);
      return () => p.remove();
    }
    const params = settings(spec, action);
    const end = stopTime(action, params, spec);
    const duration = spec.duration(params);
    const clock = action.guess
      ? 0
      : context.durationMs > 0
        ? (context.elapsedMs / context.durationMs) * duration
        : end;
    const bench = createLabBench(container, {
      name: action.model,
      params,
      zh,
      clock: Number.isFinite(clock) ? Math.max(0, clock) : 0,
      ...(action.focus ? { focus: action.focus } : {}),
    });
    return () => bench.destroy();
  };
}

export const renderExperimentPort: ExperimentRenderPort = createExperimentRenderPort();
