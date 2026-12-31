// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mechanics.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {pendulumViews} from "./mechanics-pendula.js";
import {Action} from "./p18-action.js";
import {Noether} from "./p18-noether.js";
import {PhaseSpace} from "./p18-phase.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    actionpath: Action, phasespace: PhaseSpace, noether: Noether, ...pendulumViews,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */