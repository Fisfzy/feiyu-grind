import { z } from 'zod';

import { MAX_STEPS, StepSchema, TeachArgsSchema } from '../model/lecture/schema';
import { unwrap } from './tool-spec';

// Retain all of the model's Zod limits in the MCP descriptor. Only the host
// accepts semantic frame names and a ticket to replace steps in a rejected draft.
interface JsonSchemaNode {
  [key: string]: unknown;
  properties?: Record<string, JsonSchemaNode>;
  items?: JsonSchemaNode;
  oneOf?: JsonSchemaNode[];
  required?: string[];
}

const flat = 'Flat fields only. Use number, boolean, string (≤256), number[] or string[] (≤128 items, ≤96 chars each).';

function describe(node: JsonSchemaNode, notes: Record<string, string>) {
  const fields = node.properties;
  if (!fields) return;
  for (const [name, description] of Object.entries(notes)) {
    const field = fields[name];
    if (field) fields[name] = { description, ...field };
  }
}

export function teachParameters() {
  const form = z.toJSONSchema(TeachArgsSchema, { io: 'input' }) as JsonSchemaNode & { properties: Record<string, JsonSchemaNode> };
  delete form.$schema;
  const cardRequired = form.properties.card?.required;
  if (cardRequired && !cardRequired.includes('see')) cardRequired.push('see');
  // A header-only repair has an empty steps array.
  form.properties.steps!.minItems = 0;
  form.allOf = [{ if: { required: ['repair'] }, else: { properties: { steps: { minItems: 1 } } } }];
  form.properties.repair = {
    type: 'string',
    description: 'Only after rejection. Copy the ticket and step numbers. Replace just those steps.',
  };
  describe(form, {
    kind: `lesson ≤${MAX_STEPS.lesson} steps. answer ≤${MAX_STEPS.answer} for a pending reply or hand, no ask.`,
    title: 'Title ≤60 chars.',
    steps: 'One part. Draw at first use. Keep givens, show conversions. Reuse visible IDs for follow-ups. Example shows syntax only.',
    replyTo: 'Copy pending reply IDs.',
    covers: '1-based points taught (1–8).',
    missed: '1-based points missed in writing.',
    lesson: 'Lesson ID from state.',
  });
  const card = form.properties.card?.properties;
  const terms = card?.words?.items;
  if (terms)
    describe(terms, {
      en: 'Required for Chinese terms.',
      plain:
        'Beginners use it before naming it. Unless already named or direct/book, keep new terms out of the title, questions and first 4 steps. Defer names, never pad.',
    });
  const goals = card?.see?.items;
  if (goals)
    describe(goals, {
      with: 'Action type or exact model key.',
      id: 'Board id of the drawing.',
    });
  const steps = form.properties.steps!;
  steps.examples = [
    [
      {
        say: 'For example, take stops A and B.',
        do: {
          type: 'chalk',
          id: 'g',
          domain: 'graph',
          example: true,
          parts: [
            { id: 'A', kind: 'vertex' },
            { id: 'B', kind: 'vertex' },
          ],
        },
      },
      { say: 'Link both ways.', do: { type: 'revise', target: 'g', add: [{ id: 'e', kind: 'edge', from: 'A', to: 'B' }] } },
      { say: 'Now only A to B.', do: { type: 'revise', target: 'g', set: [{ id: 'e', directed: true }] } },
      { say: 'What changed?', do: { type: 'ask', question: 'Can you still go from B to A?' } },
    ],
  ];
  const step = steps.items!;
  describe(step, {
    say: `1–3 sentences, ≤${StepSchema.shape.say.maxLength} chars. Math in $…$.`,
    do: 'One optional action per step as do.type. Never nest actions such as table or ask in parts. Fresh board id [A-Za-z][A-Za-z0-9_-]{0,31}. target reuses one.',
  });
  for (const action of step.properties!.do!.oneOf!) {
    const type = action.properties?.type?.const;
    if ((type === 'chalk' || type === 'revise') && action.properties?.at)
      action.properties.at = { oneOf: [action.properties.at, { type: 'string' }] };
    switch (type) {
      case 'chalk':
        describe(action, {
          domain: 'Follow domain kinds and units.',
          parts: '1–80 parts. Unique id and domain kind. ' + flat,
          focus: 'Local part IDs.',
          at: '0-based. Default last.',
          example: 'Only for your explicit example.',
        });
        break;
      case 'revise':
        describe(action, {
          target: 'Existing chalk board id, never a part id.',
          add: 'New local parts with id and kind. ' + flat,
          set: 'Part id + edits. Omit kind. ' + flat,
          drop: 'List every ID to remove, including incident links.',
          at: 'Seconds with a clock or capacitor, else 0-based step. Or start, end, visit:n (BFS/DFS), settle:n (Dijkstra). n≥1. Omit to stay.',
        });
        break;
      case 'scene':
      case 'grow': {
        const list = action.properties?.[type === 'scene' ? 'parts' : 'add'];
        if (list?.items) describe(list.items, { sides: 'Polygons only, 3–12. Omit for circles.' });
        break;
      }
      case 'physics':
        describe(action, {
          model: 'Match setup, keys and units.',
          guess: 'Only for a model listing “guess:”. Use ask for other questions.',
        });
        break;
      case 'light':
      case 'fill':
        describe(action, { row: '1-based row.', col: '1-based column.' });
        break;
      case 'ask':
        describe(action, {
          question: 'Lesson final step only.',
          point: '1-based point.',
          replies: 'One reply per option in order, then a skip reply. Close both ask and step.',
        });
        if (action.properties?.fixes) action.properties.fixes = {
          description: 'For graded questions, one targeted branch for a likely wrong option.',
          type: 'array', items: { type: 'object', additionalProperties: true, properties: {
            for: { description: 'Wrong option, copied exactly.', type: 'string' },
            say: { description: 'Short correction before the fresh question.', type: 'string' },
            follow: { description: 'Fresh question on the same misunderstanding.', type: 'object', additionalProperties: true, properties: {
              question: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, answer: { type: 'string' },
              replies: { description: 'One line per option and one skip line.', type: 'array', items: { type: 'string' } },
            } },
          } },
        };
    }
  }
  return form;
}

// The registry checks routing fields before execution. Full validation runs
// after reconstructing any repaired draft, so invalid steps can get a ticket.
export const TeachInputSchema = z
  .strictObject({
    ...TeachArgsSchema.shape,
    steps: z.preprocess(unwrap, z.array(z.unknown()).max(MAX_STEPS.lesson)),
    card: z.unknown().optional(),
    wonder: z.unknown().optional(),
    notes: z.unknown().optional(),
    repair: z.string().max(48).optional(),
  })
  .meta(teachParameters());

export type TeachInput = z.infer<typeof TeachInputSchema>;
