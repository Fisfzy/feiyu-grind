// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/devices.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {CmosGate} from "./devices-cmos.js";
import {DiodeLoad} from "./devices-diode.js";
import {OpAmp} from "./devices-opamp.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = { opamp: OpAmp, diodeload: DiodeLoad, cmosgate: CmosGate };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */