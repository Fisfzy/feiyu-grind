const zh = {
  open: '手写 / 拍照识题', close: '收起手写板', pad: '手写板', hint: '在这里用笔、手指或鼠标写。写在纸上的，可以放张照片。',
  pen: '笔', erase: '橡皮', undo: '撤销', redo: '重做', clear: '清空', photo: '放照片', photoOf: '你放的照片', back: '换回手写板',
  drop: '也能直接拖进来，或者粘贴截图', opening: '正在打开照片…',
  read: '认成文字', by: (name: string) => `由 ${name} 识别，可能消耗你的额度。认好后先核对，再提交。`,
  unavailable: '当前没有可用的图片识别服务。你可以先手动输入。',
  reading: '正在认…', stop: '取消识别', done: '已放进框里。对照原稿核对一下，尤其是分数、下标和划掉的数。', more: '认过的变淡了，接着写，只认新写的。',
  trouble: {
    faint: '没认出字来。字写大一点，或者照片拍清楚一点。', 'no-picture': '没能把写的变成图，请再试一次。',
    heic: '这台电脑打不开 HEIC 或 HEIF 照片。请先转成 JPG 或 PNG，或者粘贴截图。',
    'bad-photo': '这张图打不开，请换一张。', 'too-big': '这张照片太大了，换小一点的。',
    left: '还有没认成文字的笔迹或照片。请先识别，不需要的可以清空或收起手写板。',
    failed: '识别失败，写的都还在。请再试一次。',
  },
};

const en: typeof zh = {
  open: 'Handwrite / Photo', close: 'Close the writing pad', pad: 'Writing pad',
  hint: 'Write here with a pen, a finger or the mouse. For work on paper, add a photo.',
  pen: 'Pen', erase: 'Eraser', undo: 'Undo', redo: 'Redo', clear: 'Clear', photo: 'Add a photo', photoOf: 'Your photo', back: 'Back to the pad',
  drop: 'Drop a photo here or paste a screenshot', opening: 'Opening the photo…',
  read: 'Recognize', by: name => `${name} will read the image and may use your quota. Check the text before submitting.`,
  unavailable: 'Image recognition is unavailable. You can still type your steps.',
  reading: 'Recognizing…', stop: 'Cancel', done: 'Check the text against your work, especially fractions, subscripts and crossed-out numbers.',
  more: 'Recognized writing is faded. Only new strokes will be read next time.',
  trouble: {
    faint: 'No writing was found. Write larger or take a sharper photo.', 'no-picture': 'Could not turn the writing into a picture. Please try again.',
    heic: 'This computer cannot open HEIC or HEIF photos. Save as JPG or PNG, or paste a screenshot.',
    'bad-photo': 'Could not open this picture. Try another one.', 'too-big': 'This photo is too large. Try a smaller one.',
    left: 'Some writing or a photo still needs recognition. Recognize it first, or clear or close the pad to leave it out.',
    failed: 'Recognition failed. Your work is still here. Try again.',
  },
};

export type HandTrouble = keyof typeof zh.trouble;
export const writeText = (locale: 'zh' | 'en'): typeof zh => locale === 'zh' ? zh : en;
