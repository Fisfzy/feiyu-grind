import type {Example,Pair} from '../../fixtures/tools/lessons/labs/cases.js'
import {crankLesson} from './mechanisms-crank.js'
import {pitotLesson} from './mechanisms-pitot.js'
import {shaftLesson} from './mechanisms-shaft.js'
import {trussLesson} from './mechanisms-truss.js'

export const subject:Pair=['机械与工程力学','Machines and engineering mechanics']
export const examples:Record<string,Example>={slidercrank:crankLesson,jointtruss:trussLesson,shafttwist:shaftLesson,pitothead:pitotLesson}
