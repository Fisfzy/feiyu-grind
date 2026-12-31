// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/limits.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Tail} from "./limits-m17.js";
import {AreaRate,Limit} from "./m17-calculus.js";
import {Regression,Series} from "./m17-series-fit.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = {
    epsilon: Limit, series: Series, movinglimit: AreaRate, leverage: Regression, testtail: Tail,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */