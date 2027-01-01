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
    const clock = (): number => {
      if (context.held ?? context.turn?.waiting) return 0;
      const elapsed = context.elapsedMs;
      const duration = context.durationMs;
      if (!Number.isFinite(elapsed) || duration <= 0) return end;
      return Math.max(0, Math.min(1, elapsed / duration)) * end;
    };
    const bench = createLabBench(container, {
      name: action.model,
      params,
      zh,
      clock: clock(),
      lesson: context,
      ...(context.onPauseLesson ? { onPauseLesson: context.onPauseLesson } : {}),
      ...(action.focus ? { focus: action.focus } : {}),
    });
    const off = context.onFrame?.(() => bench.followLesson(clock()));
    if (off) context.owner.register(off);
    return () => bench.destroy();
  };
}

export const renderExperimentPort: ExperimentRenderPort = createExperimentRenderPort();
