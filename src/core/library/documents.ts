import { GrindError } from '../../contracts/errors';
import type { LibraryDocumentBackend, OcrConfirmation, OcrRequest } from './types';

export class LibraryDocumentBackendRegistry {
  private backend: LibraryDocumentBackend | undefined;

  constructor(initial?: LibraryDocumentBackend) {
    this.backend = initial;
  }

  get current(): LibraryDocumentBackend | undefined {
    return this.backend;
  }

  register(backend: LibraryDocumentBackend): () => void {
    this.backend = backend;
    return () => {
      if (this.backend === backend) this.backend = undefined;
    };
  }

  dispose(): void {
    const active = this.backend;
    this.backend = undefined;
    if (active?.dispose) void Promise.resolve(active.dispose()).catch(() => undefined);
  }
}

export function assertOcrConfirmed(confirmation: OcrConfirmation): void {
  if (confirmation.confirmed !== true) {
    throw new GrindError('permission_denied', 'OCR 识别需要学习者先确认页数、识别引擎与额度消耗');
  }
}

export function ocrRequestPages(request: OcrRequest): readonly number[] | undefined {
  return request.confirmation.pageNumbers ?? request.pageNumbers;
}
