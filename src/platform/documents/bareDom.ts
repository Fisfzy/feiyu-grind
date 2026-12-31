import { runInThisContext } from 'node:vm';

class Blank {}

const scope = runInThisContext('globalThis') as Record<string, unknown>;
for (const name of ['DOMMatrix', 'ImageData', 'Path2D']) scope[name] ??= Blank;
