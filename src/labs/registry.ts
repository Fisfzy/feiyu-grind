import { subjects } from '@/core/model/lecture/labs/catalog';
import type { LessonLab } from '@/core/model/lecture/labs/definitions';
import { extra } from '@/core/model/lecture/physics/extra';
import { fluids } from '@/core/model/lecture/physics/fluids';
import { mechanics } from '@/core/model/lecture/physics/mechanics';
import {
  boardSpec,
  checkModel,
  decimal,
  measured,
  modelOf,
  MODELS,
  reading,
  settings,
  stopTime,
  studies,
} from '@/core/model/lecture/physics/registry';
import type { Params, PhysicsSpec, Study } from '@/core/model/lecture/physics/types';
import { waves } from '@/core/model/lecture/physics/waves';
import type { PhysicsAction } from '@/core/model/lecture/types';

import { scenes as subjectScenes } from './scenes/labs/catalog.js';
import { Hand } from './scenes/physics/drag.js';
import { ExtraScene } from './scenes/physics/extra.js';
import { FluidsScene } from './scenes/physics/fluids.js';
import { MechanicsScene } from './scenes/physics/mechanics.js';
import { WavesScene } from './scenes/physics/waves.js';

export { boardSpec, checkModel, decimal, measured, modelOf, MODELS, reading, settings, stopTime, studies };
export { snapToScale } from './scenes/physics/drag.js';
export { subjects } from '@/core/model/lecture/labs/catalog';
export { playbackRate, rulerFor } from '@/core/model/lecture/physics/controls';
export { moments } from '@/core/model/lecture/physics/moments';
export { Hand };

export type LabFamily = 'fluids' | 'mechanics' | 'waves' | 'extra' | 'subject';

export interface LabDescriptor {
  readonly name: string;
  readonly title: string;
  readonly en: string;
  readonly family: LabFamily;
  readonly spec: PhysicsSpec;
  readonly study?: Study | undefined;
  readonly lab?: LessonLab | undefined;
}

// Reference scene components are precompiled from untyped JS output; keep the public type strict.
export type SceneComponent = (props: Record<string, unknown>) => unknown;

export const PHYSICAL_COUNT = 24;
export const SUBJECT_COUNT = 436;
export const LAB_COUNT = PHYSICAL_COUNT + SUBJECT_COUNT;

function castScene(component: unknown): SceneComponent {
  return component as SceneComponent;
}

const baseScene = (name: string): SceneComponent => {
  if (Object.hasOwn(fluids, name)) return castScene(FluidsScene);
  if (Object.hasOwn(mechanics, name)) return castScene(MechanicsScene);
  if (Object.hasOwn(waves, name)) return castScene(WavesScene);
  return castScene(ExtraScene);
};

function familyOf(name: string): LabFamily {
  if (Object.hasOwn(fluids, name)) return 'fluids';
  if (Object.hasOwn(mechanics, name)) return 'mechanics';
  if (Object.hasOwn(waves, name)) return 'waves';
  if (Object.hasOwn(extra, name)) return 'extra';
  return 'subject';
}

function sceneOf(name: string): SceneComponent | undefined {
  if (!modelOf(name)) return undefined;
  const subject = Object.hasOwn(subjectScenes, name) ? (subjectScenes as Record<string, unknown>)[name] : undefined;
  if (subject) return castScene(subject);
  if (Object.hasOwn(fluids, name) || Object.hasOwn(mechanics, name) || Object.hasOwn(waves, name) || Object.hasOwn(extra, name)) {
    return baseScene(name);
  }
  return undefined;
}

const subjectEntries: LabDescriptor[] = Object.entries(subjects).map(([name, lab]) => ({
  name,
  title: lab.spec.title,
  en: lab.spec.en,
  family: 'subject',
  spec: lab.spec,
  study: studies[name],
  lab,
}));

const physicalEntries: LabDescriptor[] = Object.entries(MODELS).map(([name, spec]) => ({
  name,
  title: spec.title,
  en: spec.en,
  family: familyOf(name),
  spec,
  study: studies[name],
}));

export const LAB_CATALOG: readonly LabDescriptor[] = Object.freeze([...physicalEntries, ...subjectEntries]);
export const LAB_NAMES: readonly string[] = Object.freeze(LAB_CATALOG.map((entry) => entry.name));
export const EXPECTED_LAB_COUNT = 460;

const descriptors = new Map<string, LabDescriptor>(LAB_CATALOG.map((entry) => [entry.name, entry]));
const scenesByName = new Map<string, SceneComponent>();

export function listLabs(filter?: { family?: LabFamily; query?: string }): readonly LabDescriptor[] {
  const query = filter?.query?.trim().toLowerCase();
  return LAB_CATALOG.filter((entry) => {
    if (filter?.family && entry.family !== filter.family) return false;
    if (!query) return true;
    return entry.name.toLowerCase().includes(query)
      || entry.title.toLowerCase().includes(query)
      || entry.en.toLowerCase().includes(query);
  });
}

export function getLab(name: string): LabDescriptor | undefined {
  return descriptors.get(name);
}

export function getLabScene(name: string): SceneComponent | undefined {
  if (!descriptors.has(name)) return undefined;
  let scene = scenesByName.get(name);
  if (!scene) {
    scene = sceneOf(name);
    if (scene) scenesByName.set(name, scene);
  }
  return scene;
}

export function initialParams(name: string): Params | undefined {
  const spec = modelOf(name);
  if (!spec) return undefined;
  return settings(spec, { type: 'physics', id: `lab-${name}`, model: name });
}

export function defaultAction(name: string, params?: Params, at?: number | string): PhysicsAction {
  const spec = modelOf(name);
  const given = params ?? (spec ? settings(spec, { type: 'physics', id: `lab-${name}`, model: name }) : {});
  return {
    type: 'physics',
    id: `lab-${name}`,
    model: name,
    params: Object.entries(given).map(([key, value]) => ({ key, value })),
    ...(at !== undefined ? { at } : {}),
  };
}

/** Checks registration completeness; returns human-readable issues (empty when healthy). */
export function verifyLabRegistry(): string[] {
  const problems: string[] = [];
  if (LAB_CATALOG.length !== EXPECTED_LAB_COUNT) {
    problems.push(`Expected ${EXPECTED_LAB_COUNT} labs, found ${LAB_CATALOG.length}`);
  }
  if (Object.keys(MODELS).length !== PHYSICAL_COUNT) problems.push(`Expected ${PHYSICAL_COUNT} physical models, found ${Object.keys(MODELS).length}`);
  if (Object.keys(subjects).length !== SUBJECT_COUNT) problems.push(`Expected ${SUBJECT_COUNT} subjects, found ${Object.keys(subjects).length}`);
  const seen = new Set<string>();
  for (const entry of LAB_CATALOG) {
    if (seen.has(entry.name)) problems.push(`Duplicate lab key: ${entry.name}`);
    seen.add(entry.name);
    if (!entry.title || !entry.en) problems.push(`${entry.name} missing title/en`);
    if (entry.spec !== modelOf(entry.name)) problems.push(`${entry.name} spec mismatch with modelOf`);
    if (!getLabScene(entry.name)) problems.push(`${entry.name} has no scene component`);
    for (const control of entry.spec.controls) {
      if (!(control.min <= control.max)) problems.push(`${entry.name}.${control.key} min > max`);
      if (!(control.initial >= control.min && control.initial <= control.max)) {
        problems.push(`${entry.name}.${control.key} initial outside [min,max]`);
      }
      if (!(control.step > 0)) problems.push(`${entry.name}.${control.key} non-positive step`);
    }
  }
  for (const key of Object.keys(subjectScenes)) {
    if (!subjects[key]) problems.push(`Scene ${key} has no subject model`);
  }
  return problems;
}
