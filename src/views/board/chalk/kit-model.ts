// Standalone 0.5.2 builds only have the original domains. Once the core Kit
// lands, redirect these imports to @/core/model/lecture/chalk and remove kit-local.
export { wording } from './kit-local/kit-axes';
export { type Dial, type Frame, type Ink, Kit, type Mark, type Pt } from './kit-local/kit-build';
export { shown } from './kit-local/kit-expr';
export { shared } from './kit-local/kit-fit';
export { type Panel, place, type Sheet } from './kit-local/kit-place';
export { coveredReads, partOver, toldStep } from './kit-local/kit-said';
