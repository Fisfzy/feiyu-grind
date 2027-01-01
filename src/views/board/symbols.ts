import type { Component } from 'obsidian';

import type { Locale } from '@/core/model/lecture/types';
import { SymbolPad } from '@/views/shared/symbolPad';

export function attachSymbolPad(
  owner: Component,
  row: HTMLElement,
  input: HTMLTextAreaElement,
  locale: Locale,
  topic = '',
): void {
  input.rows = 1;
  owner.addChild(new SymbolPad(row, input, { locale, topic }));
}
