// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mathlens.tsx.
import { ZeroCov } from './mathlens-cov.js';
import { HessianCut } from './mathlens-hessian.js';
import { Polar } from './mathlens-polar.js';
import { RankFiber } from './mathlens-rank.js';
import { JointSlice } from './mathlens-slice.js';
export const views = { polarcell: Polar, rankfiber: RankFiber, jointslice: JointSlice, hessiancut: HessianCut, zerocov: ZeroCov };
