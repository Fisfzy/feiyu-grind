// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork.tsx.
import type { ComponentType } from '../../runtime/index.js';
import { CeScope } from './benchwork-cescope.js';
import { GateHazard } from './benchwork-gatehazard.js';
import { Kmap } from './benchwork-kmap.js';
import { NetFold } from './benchwork-netfold.js';
import { NodeWalk } from './benchwork-nodewalk.js';
import { RectCap } from './benchwork-rectcap.js';
import { RippleCount } from './benchwork-ripplecount.js';
import { ShiftChain } from './benchwork-shiftchain.js';
import { SourcePort } from './benchwork-sourceport.js';
import type { SceneProps } from './paper.js';
import { circuitry } from './paper.js';
export const views: Record<string, ComponentType<SceneProps>> = { netfold: NetFold, nodewalk: NodeWalk, sourceport: SourcePort, cescope: circuitry(CeScope), rectcap: RectCap, kmap: Kmap, gatehazard: GateHazard, shiftchain: ShiftChain, ripplecount: RippleCount };
