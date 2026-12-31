// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/embedded.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Gpio} from "./embedded-gpio.js";
import {Irq} from "./embedded-irq.js";
import {Pwm} from "./embedded-pwm.js";
import type {SceneProps} from "./paper.js";
export const views: Record<string, ComponentType<SceneProps>> = { pwm: Pwm, gpio: Gpio, irq: Irq };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */