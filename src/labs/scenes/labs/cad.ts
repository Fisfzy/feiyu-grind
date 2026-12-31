// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/cad.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { BoreDepth } from "./cad-depth.js";
import { HoleOffset } from "./cad-offset.js";
import { SketchLock } from "./cad-sketch.js";
import type { SceneProps } from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = { holeoffset: HoleOffset, boredepth: BoreDepth, sketchlock: SketchLock };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */