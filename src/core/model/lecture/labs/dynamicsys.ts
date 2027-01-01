import type {Collection} from './definitions.js'
import {foldsum} from './dynamicsys-fold.js'
import {iqdecision} from './dynamicsys-iq.js'
import {pidclamp} from './dynamicsys-pid.js'
import {pulseconv} from './dynamicsys-pulse.js'

export const models:Collection={pidclamp,foldsum,pulseconv,iqdecision}
