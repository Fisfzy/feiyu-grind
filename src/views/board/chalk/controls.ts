import { spanOf } from '@/core/model/lecture/chalk/moment';
import { readable } from '@/core/model/lecture/chalk/readable';
import type { Chalk, Change, Knob, Part, Reading } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useState } from '@/views/board/native';
/** A number typed off the slider grid keeps all its digits. */
export function Numeric({
  label,
  value,
  change,
  unit,
  clear,
}: {
  label: string;
  value: number | undefined;
  change: (n: number) => void;
  unit?: string | undefined;
  clear?: (() => void) | undefined;
}) {
  const [draft, write] = useState<string>();
  return _jsxs('span', {
    children: [
      _jsx('input', {
        className: 'dt2-chalk-field',
        'aria-label': label,
        'aria-invalid': draft !== undefined && (!draft.trim() || !Number.isFinite(Number(draft))),
        inputMode: 'decimal',
        value: draft ?? String(value ?? ''),
        onFocus: (e) => e.currentTarget.select(),
        onBlur: () => write(undefined),
        onChange: (e) => {
          const v = e.currentTarget.value.replace(/−/g, '-');
          write(v);
          if (v.trim() && Number.isFinite(Number(v))) change(Number(v));
          else clear?.();
        },
        onKeyDown: (e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          e.stopPropagation();
        },
      }),
      unit && ' ' + unit,
    ],
  });
}
export function Parameter({ k, change }: { k: Knob; change: (n: number) => void }) {
  const label = k.label ?? k.name;
  return _jsxs('label', {
    children: [
      _jsx('span', { children: label }),
      _jsx('input', {
        type: 'range',
        'aria-label': label,
        min: k.min,
        max: k.max,
        step: k.step,
        value: k.value,
        'aria-valuetext': k.value + (k.unit ? ' ' + k.unit : ''),
        onChange: (e) => change(Number(e.currentTarget.value)),
      }),
      _jsx(Numeric, { label: label, unit: k.unit, change: change, value: k.value }),
    ],
  });
}
export function Prediction({
  p,
  zh,
  guess,
  set,
}: {
  p: Reading;
  zh: boolean;
  guess: number | undefined;
  set: (n: number | undefined) => void;
}) {
  if (p.choices)
    return _jsx('div', {
      className: 'dt2-chalk-choices',
      role: 'group',
      'aria-label': p.label,
      children: p.choices.map((v, i) =>
        _jsx(
          'button',
          {
            type: 'button',
            className: 'dt2-chalk-op',
            'aria-pressed': guess === i,
            onClick: () => set(i),
            children: v,
          },
          i,
        ),
      ),
    });
  return _jsxs('div', {
    className: 'dt2-chalk-answers',
    children: [
      _jsxs('span', { children: [zh ? '我猜' : 'I expect', ' \u00B7 ', p.label] }),
      _jsx(Numeric, { label: p.label, value: guess, unit: p.unit, change: set, clear: () => set(undefined) }),
    ],
  });
}
export function Scrub({
  at,
  end,
  text,
  seek,
  zh,
}: {
  at: number;
  end: number;
  text: string;
  seek: (to: number) => void;
  zh: boolean;
}) {
  const [running, play] = useState(false);
  const [slow, speed] = useState(false);
  useEffect(() => {
    if (!running) return;
    if (at >= end) {
      play(false);
      return;
    }
    const next = window.setTimeout(
      () => seek(Math.min(end, Math.floor(at) + 1)),
      Math.max(22, Math.min(750, 5600 / end)) * (slow ? 2 : 1),
    );
    return () => window.clearTimeout(next);
  }, [at, end, slow, running, seek]);
  const change = (n: number) => {
    play(false);
    seek(n);
  };
  const run = () => {
    if (at >= end) seek(0);
    play(!running);
  };
  return _jsxs('div', {
    className: 'dt2-chalk-time',
    children: [
      _jsx('button', {
        type: 'button',
        className: 'dt2-chalk-op',
        'data-chalk-run': true,
        onClick: run,
        children: running ? (zh ? '暂停' : 'Pause') : at >= end ? (zh ? '重播' : 'Replay') : zh ? '播放' : 'Play',
      }),
      _jsx('button', {
        type: 'button',
        className: 'dt2-chalk-op',
        onClick: () => change(Math.ceil(at) - 1),
        disabled: at <= 0,
        'aria-label': zh ? '上一步' : 'Previous step',
        children: '\u2039',
      }),
      _jsx('input', {
        type: 'range',
        'aria-label': zh ? '演示进度' : 'Demonstration step',
        min: 0,
        max: end,
        step: 1,
        value: at,
        onChange: (e) => change(Number(e.currentTarget.value)),
      }),
      _jsx('button', {
        type: 'button',
        className: 'dt2-chalk-op',
        onClick: () => change(Math.floor(at) + 1),
        disabled: at >= end,
        'aria-label': zh ? '下一步' : 'Next step',
        children: '\u203A',
      }),
      _jsx('span', { children: text }),
      _jsx('button', {
        type: 'button',
        className: 'dt2-chalk-op',
        'aria-label': zh ? '慢放' : 'Slow playback',
        'aria-pressed': slow,
        onClick: () => speed(!slow),
        children: slow ? '0.5×' : '1×',
      }),
    ],
  });
}
function short(p: Change | Part): string {
  return [p.id, ...Object.entries(p).flatMap(([key, v]) => (key === 'id' ? [] : [key + '=' + String(v)]))].join(' ');
}
function stopped(scene: Chalk, zh: boolean) {
  const span = spanOf(scene),
    at = scene.at ?? 0,
    end = scene.domain === 'motion' ? Number(scene.parts.find((p) => p.kind === 'clock')?.steps ?? 120) : 100;
  return span === undefined
    ? zh
      ? '停在第 ' + at + ' 步'
      : 'step ' + at
    : zh
      ? '停在第 ' + readable((at / end) * span) + ' 秒'
      : 'at ' + readable((at / end) * span) + ' s';
}
/** Describe the exact changes in the learner's own copy, never rewrite the planned lecture. */
export function changes(before: Chalk, after: Chalk, zh: boolean): string {
  const lines: string[] = [];
  for (const k of after.vars ?? [])
    if (before.vars?.find((v) => v.name === k.name)?.value !== k.value)
      lines.push((k.label ?? k.name) + '=' + k.value + (k.unit ?? ''));
  const initial = new Map(before.parts.map((p) => [p.id, p]));
  for (const p of after.parts) {
    const base = initial.get(p.id);
    if (!base) lines.push((zh ? '添加 ' : 'add ') + short(p));
    else {
      const change: Change = { id: p.id };
      for (const [key, value] of Object.entries(p))
        if (JSON.stringify(base[key]) !== JSON.stringify(value)) change[key] = value;
      if (Object.keys(change).length > 1) lines.push(p.kind === 'use' ? short(change).slice(p.id.length + 1) : short(change));
      initial.delete(p.id);
    }
  }
  for (const key of initial.keys()) lines.push((zh ? '去掉 ' : 'remove ') + key);
  if (after.at !== undefined && after.at !== before.at) lines.push(stopped(after, zh));
  if (!lines.length) return '';
  const message =
    (zh ? '我在图 ' + before.id + ' 里改了这些条件，' : 'I changed these conditions in ' + before.id + ', ') +
    lines.join(zh ? '，' : ', ') +
    (zh ? '。为什么会这样变化？' : '. Why does that change the result?');
  return message.length <= 300
    ? message
    : zh
      ? '这几处一起改了，为什么结果会变？'
      : 'Why did these changes affect the result?';
}
export function Rewrite({ zh, apply }: { zh: boolean; apply: (request: string) => void }) {
  const [text, write] = useState('');
  const submit = () => {
    if (text.trim()) apply(text.trim());
  };
  const hint = zh ? '写出图里的名字和新条件' : 'Name the object and its new value';
  return _jsxs('div', {
    className: 'dt2-chalk-inline',
    children: [
      _jsx('input', {
        autoFocus: true,
        value: text,
        onChange: (e) => write(e.currentTarget.value),
        maxLength: 400,
        placeholder: hint,
        'aria-label': hint,
        onKeyDown: (e) => {
          e.stopPropagation();
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            submit();
          }
        },
      }),
      _jsx('button', {
        className: 'dt2-chalk-op',
        type: 'button',
        onClick: submit,
        disabled: !text.trim(),
        children: zh ? '改这一处' : 'Apply edit',
      }),
      _jsx('small', {
        children: zh ? '在本机试算，原来的板书保留。' : 'Calculated locally. The original board stays intact.',
      }),
    ],
  });
}
