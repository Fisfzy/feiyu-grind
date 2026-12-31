import type {Collection} from './definitions.js'
import {bjtload} from './silicon-bjtload.js'
import {doping} from './silicon-doping.js'
import {logiccmos} from './silicon-logiccmos.js'
import {mostube} from './silicon-mostube.js'
import {pnfield} from './silicon-pnfield.js'

export const models:Collection={doping,pnfield,mostube,bjtload,logiccmos}
