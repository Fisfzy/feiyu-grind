// @vitest-environment jsdom
import { Component } from 'obsidian';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWorkSection } from '@/views/course/WorkView';
import { HandDeskComponent, type HandDeskOptions, pictureOf, strokeOf, writtenOn } from '@/views/write';

let parent: HTMLElement;
let owner: Component;
let png: File;
let nextUrl = 0;
const revoke = vi.fn();
const url = vi.fn(() => 'blob:preview-' + String(++nextUrl));

beforeEach(async () => {
  owner = new Component();
  owner.load();
  parent = document.body.appendChild(document.createElement('div'));
  nextUrl = 0;
  vi.clearAllMocks();
  vi.stubGlobal('URL', class extends URL {
    static override createObjectURL = url;
    static override revokeObjectURL = revoke;
  });
  const bytes = await pictureOf([strokeOf([{ x: 5, y: 8 }])]);
  png = new File([new Uint8Array(bytes)], 'work.png', { type: 'image/png' });
});

afterEach(() => {
  owner.unload();
  parent.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

function mount(opts: Partial<HandDeskOptions> = {}) {
  const onText = vi.fn();
  const onLeft = vi.fn();
  const recognize = vi.fn<NonNullable<HandDeskOptions['recognizeHandwriting']>>(async () => [' x = 2 ', '  ', 'y = x\n y = 2']);
  const desk = owner.addChild(new HandDeskComponent(parent, {
    locale: 'en', recognizeHandwriting: recognize, onLeft, onText, ...opts,
  }));
  return { desk, onText, onLeft, recognize };
}

const tool = (name: string): HTMLButtonElement => parent.querySelector('[data-dt2-hand="' + name + '"]')!;
const action = (name: string): HTMLButtonElement => parent.querySelector('[data-action="work-' + name + '"]')!;
const sheet = (): SVGElement => parent.querySelector('[data-dt2-pad]')!;
const count = (): number => Number(sheet().getAttribute('data-dt2-pad'));

function point(type: string, x: number, y: number, pointerType = 'mouse', pointerId = 1): void {
  const event = new MouseEvent('pointer' + type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  sheet().dispatchEvent(Object.assign(event, { pointerId, pointerType }));
}

function draw(y = 10, kind = 'mouse'): void {
  point('down', 10, y, kind);
  point('move', 40, y, kind);
  point('up', 70, y, kind);
}

function transfer(el: HTMLElement, type: 'paste' | 'drop', file?: File): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, type === 'drop' ? 'dataTransfer' : 'clipboardData', { value: { files: file ? [file] : [] } });
  el.dispatchEvent(event);
  return event;
}

describe('HandDesk', () => {
  it('uses the native canvas when available and falls back safely when the context is missing', async () => {
    const pen = { fillRect: vi.fn(), setTransform: vi.fn(), stroke: vi.fn() };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as CanvasRenderingContext2D);
    vi.stubGlobal('Path2D', class {});
    const encoded = Uint8Array.of(137, 80, 78, 71);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => {
      done({ size: encoded.length, arrayBuffer: async () => encoded.buffer } as Blob);
    });
    const strokes = [strokeOf([{ x: 20, y: 15 }]), { ...strokeOf([{ x: 3, y: 9 }]), read: true as const }];
    expect(await pictureOf(strokes, document)).toEqual(encoded);
    expect(pen.fillRect).toHaveBeenCalledWith(0, 0, 96, 96);
    expect(pen.stroke).toHaveBeenCalledOnce();
    getContext.mockReturnValue(null);
    expect((await pictureOf(strokes, document)).length).toBeGreaterThan(57);
  });

  it('decodes a JPEG locally and sends only the re-encoded PNG to OCR', async () => {
    const bitmap = { width: 32, height: 24, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
    const pen = {
      fillRect: vi.fn(), drawImage: vi.fn(),
      getImageData: () => ({ data: new Uint8ClampedArray(32 * 24 * 4).fill(255) }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as CanvasRenderingContext2D);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(png));
    const { desk, recognize } = mount();
    await desk.take(new File([Uint8Array.of(255, 216, 255)], 'photo.jpg', { type: 'image/jpeg' }));
    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(pen.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 32, 24);
    expect(encode).toHaveBeenCalledWith(expect.any(Function), 'image/png');
    expect(recognize).not.toHaveBeenCalled();
    tool('recognize').click();
    expect([...recognize.mock.calls[0]![0].slice(0, 4)]).toEqual([137, 80, 78, 71]);
  });

  it('draws, grows the sheet, erases, undoes, redoes, clears and discards canceled input', () => {
    const { onLeft } = mount();
    point('down', 1, 1);
    point('cancel', 1, 1);
    expect(count()).toBe(0);
    draw(200, 'pen');
    expect(Number(sheet().getAttribute('height'))).toBeGreaterThan(210);
    expect(onLeft).toHaveBeenLastCalledWith(true);
    draw(80, 'touch');
    expect(count()).toBe(1);
    tool('eraser').click();
    point('down', 20, 200);
    point('cancel', 20, 200);
    expect(count()).toBe(1);
    draw(200);
    expect(count()).toBe(0);
    tool('undo').click();
    expect(count()).toBe(1);
    tool('redo').click();
    expect(count()).toBe(0);
    tool('edit').click();
    draw();
    tool('trash').click();
    expect(count()).toBe(0);
    expect(onLeft).toHaveBeenLastCalledWith(false);
    tool('undo').click();
    expect(count()).toBe(1);
  });

  it('draws with one finger and cancels the stroke for a two-finger pan', () => {
    mount();
    draw(10, 'touch');
    point('down', 10, 20, 'touch', 1);
    point('down', 15, 21, 'touch', 2);
    point('up', 10, 20, 'touch', 1);
    point('up', 15, 21, 'touch', 2);
    expect(count()).toBe(1);
  });

  it('waits for an explicit request, keeps recognized ink visible and only exports new strokes', async () => {
    const { desk, onText, onLeft, recognize } = mount({ handDeskAvailable: () => ({ ready: true, via: 'Desktop reader' }) });
    expect(parent.textContent).toContain('Desktop reader');
    expect(tool('recognize').disabled).toBe(true);
    draw();
    expect(desk.nudge()).toBe(true);
    expect(parent.querySelector('[data-dt2-hand-trouble="left"]')).toBeTruthy();
    expect(recognize).not.toHaveBeenCalled();
    tool('recognize').click();
    expect(tool('undo').disabled).toBe(true);
    await vi.waitFor(() => expect(onText).toHaveBeenCalledWith(['x = 2', 'y = x', 'y = 2']));
    expect(recognize).toHaveBeenCalledWith(expect.any(Uint8Array), expect.any(AbortSignal));
    expect(sheet().querySelectorAll('[data-read]')).toHaveLength(1);
    expect(tool('recognize').disabled).toBe(true);
    expect(onLeft).toHaveBeenLastCalledWith(false);
    expect(desk.nudge()).toBe(false);
    draw(100);
    tool('recognize').click();
    await vi.waitFor(() => expect(onText).toHaveBeenCalledTimes(2));
    expect(recognize.mock.calls[0]?.[0]).toEqual(recognize.mock.calls[1]?.[0]);
    expect(count()).toBe(2);
  });

  it('disables the reader when unavailable and retains the original ink', () => {
    mount({ locale: 'zh', handDeskAvailable: () => ({ ready: false }) });
    draw();
    expect(tool('recognize').textContent).toBe('认成文字');
    expect(tool('recognize').disabled).toBe(true);
    expect(count()).toBe(1);
  });

  it('handles a file input, replacement via paste, drop, back and unload without leaking preview URLs', async () => {
    const { recognize, onText } = mount();
    const input = parent.querySelector('input')!;
    Object.defineProperty(input, 'files', { value: [png] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(url).toHaveBeenCalledOnce());
    expect(transfer(parent.querySelector('.dt2-hand')!, 'paste', png).defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(url).toHaveBeenCalledTimes(2));
    expect(revoke).toHaveBeenCalledWith('blob:preview-1');
    expect(recognize).not.toHaveBeenCalled();
    tool('recognize').click();
    await vi.waitFor(() => expect(onText).toHaveBeenCalledOnce());
    expect(parent.querySelector('img')?.getAttribute('src')).toBe('blob:preview-2');
    expect(tool('recognize').disabled).toBe(true);
    tool('back').click();
    expect(revoke).toHaveBeenCalledWith('blob:preview-2');
    expect(transfer(parent.querySelector('.dt2-hand')!, 'drop', png).defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(url).toHaveBeenCalledTimes(3));
    owner.unload();
    expect(revoke).toHaveBeenCalledWith('blob:preview-3');
    expect(revoke).toHaveBeenCalledTimes(3);
  });

  it('reports HEIC conversion failures, converts HEIF on request, and ignores late photos', async () => {
    const file = new File(['photo'], 'photo.HEIC');
    const first = mount();
    await first.desk.take(file);
    expect(parent.querySelector('[role="alert"]')?.textContent).toContain('HEIC');
    owner.removeChild(first.desk);
    const pending = deferred<Blob>();
    const convertHeic = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValueOnce(png);
    const { desk, recognize } = mount({ convertHeic });
    const opening = desk.take(file);
    await desk.take(new File([], 'photo.heif'));
    pending.resolve(png);
    await opening;
    expect(convertHeic).toHaveBeenCalledTimes(2);
    expect(url).toHaveBeenCalledOnce();
    expect(desk.unread).toBe(true);
    expect(recognize).not.toHaveBeenCalled();
  });

  it('aborts in-flight recognition on cancel and unload and ignores stale provider responses', async () => {
    const pending = deferred<readonly string[]>();
    const read = vi.fn<NonNullable<HandDeskOptions['recognizeHandwriting']>>(() => pending.promise);
    const { desk, onText } = mount({ recognizeHandwriting: read });
    await desk.take(png);
    tool('recognize').click();
    tool('stop').click();
    expect(read.mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(desk.unread).toBe(true);
    tool('recognize').click();
    owner.unload();
    expect(read.mock.calls[1]?.[1]?.aborted).toBe(true);
    pending.resolve(['late']);
    await pending.promise;
    expect(onText).not.toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledOnce();
  });

  it('keeps a failed or unreadable photo for retry', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(['  ']);
    const { desk, onText } = mount({ recognizeHandwriting: read });
    await desk.take(png);
    tool('recognize').click();
    await vi.waitFor(() => expect(parent.querySelector('[data-dt2-hand-trouble="failed"]')).toBeTruthy());
    tool('recognize').click();
    await vi.waitFor(() => expect(parent.querySelector('[data-dt2-hand-trouble="faint"]')).toBeTruthy());
    expect(desk.unread).toBe(true);
    expect(onText).not.toHaveBeenCalled();
    expect(parent.querySelector('img')).toBeTruthy();
  });

  it('samples visible board pen paths and notes and keeps the board problem separate', () => {
    const item = parent.appendChild(document.createElement('div'));
    item.setAttribute('data-at', '1');
    item.setAttribute('data-problem', 'Solve the system');
    const text = item.appendChild(document.createElement('p'));
    text.className = 'dt2-jot-text';
    text.setAttribute('data-jot', '');
    text.textContent = 'x = 3';
    const group = item.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
    group.setAttribute('data-jot', '');
    const path = group.appendChild(document.createElementNS(group.namespaceURI, 'path'));
    path.setAttribute('class', 'dt2-jot-stroke');
    path.setAttribute('data-kind', 'pen');
    Object.assign(path, { getTotalLength: () => 10, getPointAtLength: (x: number) => ({ x, y: 0 }) });
    const note = writtenOn(parent);
    expect(note).toMatchObject({ text: 'x = 3', problem: 'Solve the system' });
    expect(note?.strokes).toHaveLength(1);
    expect(writtenOn(null)).toBeNull();
  });
});

function homework() {
  const drafts = new Map<string, string>();
  const submitWork = vi.fn(async () => undefined);
  const onChanged = vi.fn(async () => undefined);
  const recognizeHandwriting = vi.fn(async () => ['x = 2', 'y = 3']);
  const signal = new AbortController().signal;
  const controls = {
    button(host: HTMLElement, component: Component, options: { text: string; onClick: () => void }) {
      const el = host.appendChild(document.createElement('button'));
      el.textContent = options.text;
      component.registerDomEvent(el, 'click', options.onClick);
      return { el, setDisabled: (off: boolean) => { el.disabled = off; }, setText: (text: string) => { el.textContent = text; } };
    },
  };
  renderWorkSection({
    parent, drafts, onChanged,
    ctx: { component: owner, signal, controls, service: { submitWork }, recognizeHandwriting, i18n: { getLocale: () => 'en' } },
    model: { courseId: 'course', locale: 'en', topic: 'Math' },
    work: { lessonId: 'lesson', question: 'Solve', turns: [] },
  } as unknown as Parameters<typeof renderWorkSection>[0]);
  const input = parent.querySelector<HTMLTextAreaElement>('[data-work-input]')!;
  return { input, drafts, submitWork, onChanged, recognizeHandwriting, signal };
}

describe('WorkView handwriting integration', () => {
  it('toggles the desk, nudges before submission, saves OCR at the cursor and submits once', async () => {
    const { input, drafts, submitWork, onChanged, signal } = homework();
    input.value = 'A\nD';
    input.setSelectionRange(1, 1);
    input.dispatchEvent(new Event('input'));
    action('hand').click();
    draw();
    action('hand').click();
    expect(parent.querySelector('.dt2-hand')).toBeNull();
    action('hand').click();
    expect(count()).toBe(1);
    action('submit').click();
    expect(parent.querySelector('[data-dt2-hand-trouble="left"]')).toBeTruthy();
    expect(submitWork).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
    tool('recognize').click();
    await vi.waitFor(() => expect(input.value).toBe('A\nx = 2\ny = 3\nD'));
    expect([...drafts.values()]).toEqual([input.value]);
    action('submit').click();
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    expect(submitWork).toHaveBeenCalledWith('course', 'lesson', ['A', 'x = 2', 'y = 3', 'D'], false, signal);
    expect(drafts.size).toBe(0);
  });

  it.each(['paste', 'drop'] as const)('opens for image %s and leaves normal text alone', async type => {
    const { input, recognizeHandwriting, submitWork } = homework();
    expect(transfer(input, type).defaultPrevented).toBe(false);
    expect(transfer(input, type, png).defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(parent.querySelector('.dt2-hand-photo img')).toBeTruthy());
    expect(recognizeHandwriting).not.toHaveBeenCalled();
    action('submit').click();
    action('stuck').click();
    expect(submitWork).not.toHaveBeenCalled();
    expect(parent.querySelector('[data-dt2-hand-trouble="left"]')).toBeTruthy();
    tool('recognize').click();
    await vi.waitFor(() => expect(input.value).toBe('x = 2\ny = 3'));
    expect(action('submit').disabled).toBe(false);
  });

  it('keeps overlong recognition editable and validates it before submission', async () => {
    const { input, recognizeHandwriting } = homework();
    recognizeHandwriting.mockResolvedValueOnce(['x'.repeat(10000)]);
    action('hand').click();
    draw();
    tool('recognize').click();
    await vi.waitFor(() => expect(input.value).toHaveLength(10000));
    expect(action('submit').disabled).toBe(true);
    expect(action('stuck').disabled).toBe(true);
  });

  it('allows stuck with an empty typed draft', async () => {
    const { submitWork, signal } = homework();
    expect(action('submit').disabled).toBe(true);
    action('stuck').click();
    expect(submitWork).toHaveBeenCalledWith('course', 'lesson', [], true, signal);
  });
});
