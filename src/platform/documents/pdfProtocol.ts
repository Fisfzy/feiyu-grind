import type { PdfTrouble } from '../../core/documents/types';
import type { Mark } from '../../core/model/book/outline';
import type { BookPage } from '../../core/model/book/types';

export interface ReaderSource {
  readonly file?: string;
  readonly data?: Uint8Array;
}

export type ReaderTask =
  | { readonly id: number; readonly op: 'extract'; readonly source: ReaderSource; readonly pages?: readonly number[] }
  | { readonly id: number; readonly op: 'plates'; readonly source: ReaderSource; readonly pages: readonly number[]; readonly longEdge: number }
  | { readonly id: number; readonly op: 'extractSubPdf'; readonly source: ReaderSource; readonly pages: readonly number[] }
  | { readonly id: number; readonly op: 'merge'; readonly datas: readonly Uint8Array[] };

export type ExtractDone = {
  readonly kind: 'extract';
  readonly ok: true;
  readonly total: number;
  readonly marks: readonly Mark[];
  readonly labels: readonly string[] | null;
  readonly stopped?: boolean;
};

export interface PlatesPayload {
  readonly pngs: readonly (readonly [number, Uint8Array])[];
  readonly rough: readonly (readonly [number, Uint8Array])[];
  readonly rest: readonly number[];
  readonly subPdf?: Uint8Array;
}

export type ReaderReply =
  | { readonly id: number; readonly type: 'opened'; readonly total: number; readonly marks: readonly Mark[]; readonly labels: readonly string[] | null }
  | { readonly id: number; readonly type: 'page'; readonly pageNo: number; readonly page: BookPage }
  | { readonly id: number; readonly type: 'done'; readonly result: ExtractDone }
  | { readonly id: number; readonly type: 'error'; readonly trouble: PdfTrouble; readonly afterOpened?: boolean; readonly total?: number; readonly marks?: readonly Mark[]; readonly labels?: readonly string[] | null }
  | { readonly id: number; readonly type: 'plates'; readonly plates: PlatesPayload }
  | { readonly id: number; readonly type: 'bytes'; readonly bytes: Uint8Array };
