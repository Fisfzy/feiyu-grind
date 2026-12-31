// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/electric.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {RC,RLC} from "./p18-circuits.js";
import {Field} from "./p18-field.js";
import {Meter} from "./p18-meter.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = { rcflow: RC, rlcprobe: RLC, currentprobe: Meter, gaussball: Field };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */