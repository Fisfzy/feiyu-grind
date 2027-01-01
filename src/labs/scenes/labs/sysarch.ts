// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/sysarch.tsx.
import type { ComponentType } from '../../runtime/index.js';
import type { SceneProps } from './paper.js';
import { Bypass } from './sysarch-bypass.js';
import { PageClock } from './sysarch-clock.js';
import { Iic } from './sysarch-iic.js';
import { Lock } from './sysarch-lock.js';
import { Packets } from './sysarch-packets.js';
export const views: Record<string, ComponentType<SceneProps>> = { bypassmux: Bypass, prioritylock: Lock, clockpage: PageClock, packettrain: Packets, iicwrite: Iic };
