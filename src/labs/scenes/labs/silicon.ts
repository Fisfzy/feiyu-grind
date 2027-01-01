// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/silicon.tsx.
import type { ComponentType } from '../../runtime/index.js';
import type { SceneProps } from './paper.js';
import { circuitry } from './paper.js';
import { BjtLoad } from './silicon-bjtload.js';
import { Doping } from './silicon-doping.js';
import { LogicCmos } from './silicon-logiccmos.js';
import { MosTube } from './silicon-mostube.js';
import { PnField } from './silicon-pnfield.js';
export const views: Record<string, ComponentType<SceneProps>> = { doping: Doping, pnfield: PnField, mostube: circuitry(MosTube), bjtload: circuitry(BjtLoad), logiccmos: LogicCmos };
