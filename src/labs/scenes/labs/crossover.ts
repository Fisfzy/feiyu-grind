// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/crossover.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {ErrorBars,Runs} from "./crossover-errors.js";
import {Plasma} from "./p18-plasma.js";
import {Earth} from "./p18-seismic.js";
import {Voltage} from "./p18-voltage.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    plasma: Plasma, channelvoltage: Voltage, seismic: Earth, longrun: Runs, uncertainty: ErrorBars,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */