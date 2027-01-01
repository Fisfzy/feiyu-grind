import { check } from '@/core/model/lecture/chalk/matter';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { EnergyView } from './matter-energy';
import { Equation } from './matter-equation';
import { Structure } from './matter-structure';
export function View(props: ChalkViewProps) {
  const errors = check(props.scene);
  if (errors.length)
    return _jsx('div', {
      role: 'status',
      children: props.hidden ? (props.zh ? '请核对题设。' : 'Check the inputs.') : errors.join(' '),
    });
  const kind = props.scene.parts[0]?.kind;
  return _jsxs(
    'div',
    {
      className: 'dt2-matter',
      children: [
        kind === 'species'
          ? _jsx(Equation, { ...props })
          : kind === 'energy'
            ? _jsx(EnergyView, { ...props })
            : _jsx(Structure, { ...props }),
      ],
    },
    props.scene.id,
  );
}
