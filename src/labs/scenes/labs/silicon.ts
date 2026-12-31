// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/silicon.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import type {SceneProps} from "./paper.js";
import {BjtLoad} from "./silicon-bjtload.js";
import {Doping} from "./silicon-doping.js";
import {LogicCmos} from "./silicon-logiccmos.js";
import {MosTube} from "./silicon-mostube.js";
import {PnField} from "./silicon-pnfield.js";
export const views: Record<string, ComponentType<SceneProps>> = { doping: Doping, pnfield: PnField, mostube: MosTube, bjtload: BjtLoad, logiccmos: LogicCmos };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */