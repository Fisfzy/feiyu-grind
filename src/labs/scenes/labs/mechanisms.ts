// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mechanisms.tsx.
import type { ComponentType } from '../../runtime/index.js';
import { SliderCrank } from './mechanisms-crank.js';
import { PitotHead } from './mechanisms-pitot.js';
import { ShaftTwist } from './mechanisms-shaft.js';
import { JointTruss } from './mechanisms-truss.js';
import type { SceneProps } from './paper.js';
export const views = { slidercrank: SliderCrank, jointtruss: JointTruss, shafttwist: ShaftTwist, pitothead: PitotHead } satisfies Record<string, ComponentType<SceneProps>>;
