// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bioenergetics.tsx.
import type { ComponentType } from '../../runtime/index.js';
import { Chain } from './bioenergetics-chain.js';
import { Coupling } from './bioenergetics-coupling.js';
import { Cycle } from './bioenergetics-cycle.js';
import { Glycolysis } from './bioenergetics-glycolysis.js';
import { Rotor } from './bioenergetics-rotor.js';
import type { SceneProps } from './paper.js';
export const views: Record<string, ComponentType<SceneProps>> = {
    atpcoupling: Coupling,
    glycolysis: Glycolysis,
    citriccycle: Cycle,
    respchain: Chain,
    atprotor: Rotor,
};
