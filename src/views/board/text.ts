import type { Locale } from '@/core/model/lecture/types';
import { createContext, useContext } from '@/labs/runtime';

import { circleEn, circleZh } from './circle-text';
import { liveEn, liveZh } from './live-text';

const zh = {
  scene: {
    name: '主图',
    hint: '点空着的手，自己接着拼',
    attach: '在这里接一块',
    closed: (n: number) => `合上了！这一圈是 ${n} 块`,
    reset: '收起我拼的',
    earlier: '前面写过的',
  },
  turnFirst: '轮到你了。先试试，还是直接听，都行。',
  tryFirst: '我先试试',
  justListen: '直接听',
  always: '以后都这样，不用再问',
  drawHere: '从圆点按住，往右画到头',
  drawLabel: '画出你猜的样子',
  dragBars: '第一根是真的，后面几根你来拖',
  reveal: '看真的',
  redoGuess: '重来',
  giveUp: '不猜了，直接听',
  mineDrawn: '你画的',
  mineGuessed: '你猜的',
  aboutMine: '讲讲我哪里想错了',
  askMine: (what: string) => `刚才那张图我先猜了一下。${what}请讲讲我是哪里想错了。`,
  trying: '遇到能先猜的图',
  tryings: { ask: '每次问我', try: '先试试', listen: '直接听' },
  stickers: { key: '记住这一句', example: '看个例子', yours: '你来算', careful: '容易错' },
  plane: '坐标平面',
  area: (size: string) => `面积 ${size}`,
  slope: (value: string) => `斜率 ${value}`,
  dragHint: '自己拖拖看',
  dragFree: '自己拖拖看，上下左右都行',
  dragReset: '恢复原样',
  live: liveZh,
  ...circleZh,
};
const en: typeof zh = {
  scene: {
    name: 'Main picture',
    hint: 'Tap an open hand to keep building',
    attach: 'Attach a piece here',
    closed: (n) => `It closed! ${n} pieces in this ring`,
    reset: 'Clear mine',
    earlier: 'Written earlier',
  },
  turnFirst: 'Your turn. Try it first or just listen, whichever you like.',
  tryFirst: 'Let me try first',
  justListen: 'Just listen',
  always: 'Do this every time',
  drawHere: 'Press on the dot and draw to the right edge',
  drawLabel: 'Draw your guess',
  dragBars: 'The first bar is real. Drag the others.',
  reveal: 'Show the real one',
  redoGuess: 'Start over',
  giveUp: 'Skip, just listen',
  mineDrawn: 'Yours',
  mineGuessed: 'Your guess',
  aboutMine: 'Explain where I went wrong',
  askMine: (what) => `I tried to guess that picture first. ${what} Please explain where my thinking went wrong.`,
  trying: 'Pictures you can guess first',
  tryings: { ask: 'Ask me', try: 'Try first', listen: 'Listen' },
  stickers: { key: 'Keep this', example: 'Example', yours: 'Your turn', careful: 'Watch out' },
  plane: 'Coordinate plane',
  area: (size) => `area ${size}`,
  slope: (value) => `slope ${value}`,
  dragHint: 'Drag it yourself',
  dragFree: 'Drag it yourself, in any direction',
  dragReset: 'Reset',
  live: liveEn,
  ...circleEn,
};
export const Language = createContext<Locale>('zh');
export const useLocale = (): Locale => useContext(Language);
export const useText = () => (useLocale() === 'zh' ? zh : en);
