import type {Collection} from './definitions.js'
import {cmosgate} from './devices-cmos.js'
import {diodeload} from './devices-diode.js'
import {opamp} from './devices-opamp.js'

export const models:Collection={opamp,diodeload,cmosgate}
