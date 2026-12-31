import type { StudyTopic } from './study.js'

/** 学完了没有。只看事实：课都上完了、讲到头了、复习的路线确认了。 */
export const isDone = ({ mode, course, teach, review }: StudyTopic): boolean =>
  (course ? course.phase === 'finished' : mode === 'teach' ? teach?.finished === true : review?.phase === 'confirmed')
