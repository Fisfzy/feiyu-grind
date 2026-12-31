// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mechanics-pendula.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Coupled} from "./p18-modes.js";
import {Double} from "./p18-twins.js";
import type {SceneProps} from "./paper.js";
export const pendulumViews: Record<string, ComponentType<SceneProps>> = { doublebob: Double, normalmodes: Coupled };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */