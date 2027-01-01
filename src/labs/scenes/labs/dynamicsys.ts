// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/dynamicsys.tsx.
import type { ComponentType } from '../../runtime/index.js';
import { FoldSum } from './dynamicsys-fold.js';
import { IQDecision } from './dynamicsys-iq.js';
import { PidClamp } from './dynamicsys-pid.js';
import { PulseConv } from './dynamicsys-pulse.js';
import type { SceneProps } from './paper.js';
export const views: Record<string, ComponentType<SceneProps>> = { pidclamp: PidClamp, foldsum: FoldSum, pulseconv: PulseConv, iqdecision: IQDecision };
