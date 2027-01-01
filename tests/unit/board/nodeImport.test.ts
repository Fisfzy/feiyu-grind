import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import { expect, it } from 'vitest';

it('loads lecture and quiz renderers in a plain Node process without a DOM', () => {
  const source = execFileSync(
    resolve('node_modules/.bin/esbuild'),
    [
      '--bundle',
      '--platform=node',
      '--format=cjs',
      '--loader:.webp=dataurl',
      '--alias:obsidian=./tests/obsidian/mock.ts',
      '--sourcefile=node-board-check.ts',
    ],
    {
      input: `import {renderQuestionFigure} from '@/views/course/QuestionFigure';
      import {WhiteboardClassroomView} from '@/views/board/WhiteboardView';
      import {renderItem} from '@/views/board/render';
      if (typeof window !== 'undefined' || typeof document !== 'undefined') throw Error('Expected Node');
      process.stdout.write([typeof renderQuestionFigure,typeof renderItem,typeof WhiteboardClassroomView].join(','));`,
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  const result = execFileSync(process.execPath, ['--input-type=commonjs'], { input: source, encoding: 'utf8' });
  expect(result).toBe('function,function,function');
}, 30000);
