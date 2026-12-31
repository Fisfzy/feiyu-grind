// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/thermo.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Capillary} from "./p18-capillary.js";
import {HeatFlow} from "./p18-contact.js";
import {Carnot} from "./p18-engine.js";
import {Entropy} from "./p18-entropy.js";
import {Planck} from "./p18-spectrum.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    carnot: Carnot, entropy: Entropy, contactheat: HeatFlow, planck: Planck, capillary: Capillary,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */