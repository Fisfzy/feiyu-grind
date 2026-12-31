// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/starlight.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Expansion} from "./p18-expansion.js";
import {HR} from "./p18-hr.js";
import {Rotation} from "./p18-rotation.js";
import type {SceneProps} from "./paper.js";
import {Band,Junction} from "./starlight-carriers.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    bandflow: Band, junction: Junction, hrtrack: HR, rotationdata: Rotation, expanding: Expansion,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */