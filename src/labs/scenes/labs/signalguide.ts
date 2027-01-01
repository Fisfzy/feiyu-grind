// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/signalguide.tsx.
import type { ComponentType } from '../../runtime/index.js';
import type { SceneProps } from './paper.js';
import { SignalGuide } from './signalguide-guide.js';
import { HalfRect } from './signalguide-half.js';
import { InvAmp } from './signalguide-inv.js';
export const views = { halfrect: HalfRect, invamp: InvAmp, signalguide: SignalGuide } satisfies Record<string, ComponentType<SceneProps>>;
