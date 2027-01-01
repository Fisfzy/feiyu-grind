// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bjtguide.tsx.
import type { ComponentType } from '../../runtime/index.js';
import { CeEquiv, EmitterFollower } from './bjtguide-ac.js';
import { DiffPair } from './bjtguide-pair.js';
import { BjtGuide } from './bjtguide-principles.js';
import type { SceneProps } from './paper.js';
import { circuitry } from './paper.js';
export const views: Record<string, ComponentType<SceneProps>> = { bjtguide: circuitry(BjtGuide), ceequiv: circuitry(CeEquiv), emfollower: circuitry(EmitterFollower), diffpair: circuitry(DiffPair) };
