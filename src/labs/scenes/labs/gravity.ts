// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/gravity.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Compact} from "./p18-compact-star.js";
import {Points} from "./p18-lagrange.js";
import {Background} from "./p18-lastscatter.js";
import {Strain} from "./p18-strain.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    compactstar: Compact, lastscatter: Background, strain: Strain, lagrange: Points,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */