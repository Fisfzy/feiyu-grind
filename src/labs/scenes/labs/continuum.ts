// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/continuum.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {waveViews} from "./continuum-waves.js";
import {Beam} from "./p18-beam.js";
import {Gyro} from "./p18-gyro.js";
import {Pipe} from "./p18-poiseuille.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    gyro: Gyro, beam: Beam, poiseuille: Pipe, ...waveViews,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */