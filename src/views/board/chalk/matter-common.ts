import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';
export function Name({ zh, cn, en }: { zh: boolean; cn: string; en: string }) {
  return _jsx(_Fragment, {
    children: zh
      ? _jsxs(_Fragment, { children: [cn, ' ', _jsx('span', { lang: 'en', className: 'mat-en', children: en })] })
      : en,
  });
}
interface ScalarProps {
  zh: boolean;
  value: number;
  label: string;
  min: number;
  max: number;
  change: (value: number) => void;
  precision?: number;
  step?: number;
  skipZero?: boolean;
}
export function Scalar({ zh, value, label, min, max, change, precision = 0, step = 1, skipZero }: ScalarProps) {
  const [draft, set] = useState<string>();
  const parsed = draft === undefined ? value : Number(draft);
  const valid =
    draft === undefined ||
    (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(draft) &&
      parsed >= min &&
      parsed <= max &&
      (!skipZero || parsed !== 0) &&
      Math.round(parsed * 10 ** precision) / 10 ** precision === parsed);
  function commit() {
    if (valid && draft !== undefined && value !== parsed) change(parsed);
    if (valid) set(undefined);
  }
  const adjust = (offset: number) => {
    const n = Math.round((value + offset) * 10 ** precision) / 10 ** precision;
    return skipZero && n === 0 ? offset : n;
  };
  return _jsxs('span', {
    className: 'mat-quantity',
    children: [
      _jsx('button', {
        type: 'button',
        'aria-label': label + (zh ? ' 减少' : ' decrease'),
        disabled: adjust(-step) < min,
        onClick: () => {
          set(undefined);
          change(adjust(-step));
        },
        children: '\u2212',
      }),
      _jsx('input', {
        type: 'text',
        autoComplete: 'off',
        'aria-label': label,
        inputMode: min < 0 ? 'text' : precision ? 'decimal' : 'numeric',
        'aria-invalid': !valid,
        value: draft ?? value,
        onFocus: (e) => e.currentTarget.select(),
        onChange: (e) => set(e.currentTarget.value),
        onBlur: commit,
        onKeyDown: (e) => {
          if (e.key === 'Escape') {
            set(undefined);
            e.stopPropagation();
          } else if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = adjust(e.key === 'ArrowUp' ? step : -step);
            if (next >= min && next <= max) {
              set(undefined);
              change(next);
            }
          }
        },
      }),
      _jsx('button', {
        type: 'button',
        'aria-label': label + (zh ? ' 增加' : ' increase'),
        disabled: adjust(step) > max,
        onClick: () => {
          set(undefined);
          change(adjust(step));
        },
        children: '+',
      }),
      !valid &&
        _jsxs('small', {
          role: 'status',
          children: [
            zh ? '请填 ' : 'Use ',
            min,
            '\u2026',
            max,
            precision ? '' : zh ? ' 的整数' : ' integer',
            skipZero ? (zh ? '，不含 0' : ' except 0') : '',
          ],
        }),
    ],
  });
}
export function clickKey(onClick: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick,
    onKeyDown: (e: { key: string; preventDefault: () => void }) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick();
      }
    },
  };
}
export type Props = ChalkViewProps;
