import type { Circuit } from '@/core/model/circuit/plan';
import { num } from '@/core/model/circuit/plan';
import type { Solved } from '@/core/model/circuit/solve';
import { junction } from '@/core/model/circuit/solve';
import { tex } from '@/labs/native/shims';

import { html } from './svg';

function mathSpan(doc: Document, texSource: string): HTMLElement {
  const span = doc.createElement('span');
  const parsed = new DOMParser().parseFromString(tex(texSource), 'text/html');
  for (const node of Array.from(parsed.body.childNodes)) span.appendChild(doc.importNode(node, true));
  return span;
}

/** KCL inflow = outflow panel for one circuit junction. */
export function renderJunction(doc: Document, opts: { d: Circuit; s: Solved; at: string; close?: () => void; signal?: AbortSignal }, locale: 'zh' | 'en' = 'zh'): HTMLElement | null {
  const zh = locale === 'zh';
  const { d, s, at, close, signal } = opts;
  const node = d.nodes?.find((n) => n.at === at)?.name ?? at;
  const arms = junction(d, s, at);
  if (!arms.length) return null;
  const names = zh ? { left: '左', right: '右', up: '上', down: '下' } : { left: 'left', right: 'right', up: 'top', down: 'bottom' };
  const max = Math.max(...arms.map((a) => Math.abs(a.incoming)));
  const [factor, unit] = !max || max >= 0.1 ? [1, 'A'] as const : max >= 1e-4 ? [1e3, 'mA'] as const : [1e6, 'μA'] as const;
  const label = (side: string, input: boolean): string => zh ? `${input ? '从' : '向'}${side}` : `${input ? 'from ' : 'to '}${side}`;

  function side(input: boolean) {
    const values = arms.filter((a) => (input ? a.incoming > 0 : a.incoming < 0));
    const terms = values.map((a) => {
      const x = num(Math.abs(a.incoming) * factor, 5);
      const captionText = label(names[a.side], input);
      const value = x.replace(/e([+-]?\d+)$/, String.raw`\times 10^{$1}`);
      return { x: Number(x), value, caption: captionText, text: `${captionText} ${x} ${unit}` };
    });
    const sumEl = doc.createElement('span');
    sumEl.className = 'dt2-dc-sum';
    if (!terms.length) {
      sumEl.appendChild(mathSpan(doc, '0'));
    } else {
      terms.forEach((t, i) => {
        if (i) sumEl.appendChild(mathSpan(doc, '+'));
        const wrap = doc.createElement('span');
        wrap.className = 'dt2-dc-term';
        const mathBox = doc.createElement('span');
        mathBox.appendChild(mathSpan(doc, t.value));
        const small = doc.createElement('small');
        small.textContent = t.caption;
        wrap.append(mathBox, small);
        sumEl.appendChild(wrap);
      });
    }
    return { shown: sumEl, sum: terms.reduce((acc, t) => acc + t.x, 0), words: terms.map((t) => t.text) };
  }

  const left = side(true);
  const right = side(false);
  const equal = Math.abs(left.sum - right.sum) <= Math.max(left.sum, right.sum) * 1e-12;
  const zero = arms.filter((a) => !a.incoming).map((a) => names[a.side]).join(zh ? '、' : ', ');
  const name = zh ? `${node} 点 · 流入与流出（${unit}）` : `Node ${node} · in and out (${unit})`;

  const root = html(doc, 'div', { class: 'dt2-dc-why', 'data-dc-kcl': at, 'aria-live': 'polite' });
  const row = html(doc, 'div', { class: 'dt2-dc-row' }, [html(doc, 'strong', { textContent: name })]);
  if (close && signal) {
    const btn = html(doc, 'button', { class: 'dt2-dc-btn', type: 'button' }, [zh ? '收起' : 'Hide']);
    btn.addEventListener('click', close, { signal });
    row.appendChild(btn);
  }
  const eq = html(doc, 'div', { class: 'dt2-dc-eq', role: 'img', 'aria-label': [...left.words, ...right.words].join(zh ? '，' : ', ') || (zh ? '没有电流' : 'No current') });
  const line = html(doc, 'div', { class: 'dt2-dc-sum' });
  line.appendChild(left.shown);
  line.appendChild(mathSpan(doc, equal ? '=' : String.raw`\approx`));
  line.appendChild(right.shown);
  eq.appendChild(line);
  root.append(row, eq);
  if (zero) root.appendChild(html(doc, 'span', { class: 'dt2-dc-counter', textContent: zh ? `${zero}侧没有电流。` : `No current on the ${zero} side.` }));
  return root;
}
