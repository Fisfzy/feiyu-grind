// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/rigid.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {CartRun,Response} from "./p18-energy.js";
import {Turn} from "./p18-frames.js";
import {Race,SpinWork} from "./p18-inertia.js";
import {Orbit} from "./p18-orbit.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = { rollrace: Race, spinwork: SpinWork, energytrack: CartRun, forceddrive: Response, equalarea: Orbit, turntable: Turn };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */