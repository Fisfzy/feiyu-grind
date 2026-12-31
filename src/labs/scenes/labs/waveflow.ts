// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/waveflow.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Doppler} from "./p18-fronts.js";
import {Box} from "./p18-molecules.js";
import {Pipe} from "./p18-pipe.js";
import {Standing} from "./p18-string.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = { standing: Standing, doppler: Doppler, bernoulli: Pipe, kineticbox: Box };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */