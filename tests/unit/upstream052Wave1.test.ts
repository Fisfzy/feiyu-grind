import { gzipSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { shortName } from '@/core/model/book/types';
import { wrongCalculus, wrongRoots, wrongUnits } from '@/core/model/sums/calculus';
import { isVideoSite, linkOf, probe, readSite, SiteError, topicOf, videoOf } from '@/core/web';
import { linkIn } from '@/views/web/WebCoursesComponent';

describe('Upstream v0.5.0–v0.5.2 Wave 1 updates', () => {
  it('cleans filenames into readable course names without cutting English words in half', () => {
    expect(shortName('The.Princeton.Companion.to.Mathematics.pdf', 24)).toBe('The Princeton Companion to Mathematics');
    expect(shortName('01_why_parallelism.md', 24)).toBe('01 why parallelism');
    expect(shortName('node.js', 24)).toBe('node.js');
    expect(shortName('Understanding Distributed Consensus Algorithms Clearly.pdf', 14)).toMatch(/^Understanding Distributed…$/);
  });

  it('extracts Bilibili multi-part episode catalog and rejects single videos or garbled HTML', async () => {
    const html = `<html><head><title>x</title></head><body><script>window.__INITIAL_STATE__=${JSON.stringify({
      videoData: {
        bvid: 'BV1xx411c7mD',
        title: '操作系统精讲 &amp; 实验',
        desc: '覆盖进程、内存与文件系统',
        owner: { name: '测试老师' },
        pages: [
          { page: 1, part: '进程与线程', duration: 900 },
          { page: 2, part: '虚拟内存', duration: 1200 },
        ],
      },
    })};(function(){})();</script></body></html>`;

    const parsed = videoOf(html, new URL('https://www.bilibili.com/video/BV1xx411c7mD'));
    expect(parsed).toBeDefined();
    expect(parsed?.title).toBe('操作系统精讲 & 实验');
    expect(parsed?.episodes).toBe(2);
    expect(parsed?.rows.map((r) => r.text).join('\n')).toContain('P1 进程与线程（15 分钟）');
    expect(parsed?.rows.map((r) => r.text).join('\n')).toContain('视频里讲的话没有读到');

    expect(isVideoSite(new URL('https://www.bilibili.com/video/BV1xx411c7mD'))).toBe(true);
    expect(isVideoSite(new URL('https://www.bilibili.com/read/cv12345'))).toBe(false);

    // Single Bilibili video without season episodes is rejected as web-video
    const singleHtml = `<html><script>window.__INITIAL_STATE__=${JSON.stringify({
      videoData: {
        bvid: 'BV1aa411c7mD',
        title: '短片',
        desc: '简介',
        owner: { name: 'A' },
        pages: [{ page: 1, part: 'P1', duration: 30 }],
      },
    })};(function(){})();</script></html>`;
    await expect(
      readSite(linkOf('https://www.bilibili.com/video/BV1aa411c7mD')!, new AbortController().signal, {
        read: async () => ({ url: 'https://www.bilibili.com/video/BV1aa411c7mD', text: singleHtml, bytes: null }),
      }),
    ).rejects.toBeInstanceOf(SiteError);

    // Garbled responses are rejected instead of saved as course material
    const garbledText = '\ufffd'.repeat(50);
    await expect(
      readSite(linkOf('https://example.com/course')!, new AbortController().signal, {
        read: async () => ({ url: 'https://example.com/course', text: garbledText, bytes: null }),
      }),
    ).rejects.toMatchObject({ code: 'web-closed' });
  });

  it('decompresses gzipped public web pages when upstream ignores Accept-Encoding: identity', async () => {
    const html = '<html><head><title>Compressed Course</title></head><body><p>Hello gzipped web course content.</p></body></html>';
    const gz = gzipSync(Buffer.from(html, 'utf8'));
    const result = await probe('https://example.com/course', {
      resolve: async () => ['93.184.216.34'],
      read: async () => ({
        status: 200,
        data: gz,
        type: 'text/html; charset=utf-8',
        encoding: 'gzip',
      }),
    });
    expect(result.text).toContain('Compressed Course');
  });

  it('extracts URLs from pasted Bilibili share text and recognizes everyday learner questions for textbooks', () => {
    expect(linkIn('【MIT 操作系统】 https://www.bilibili.com/video/BV1xx411c7mD?p=1')).toBe(
      'https://www.bilibili.com/video/BV1xx411c7mD?p=1',
    );
    expect(topicOf('SN1 和 SN2 差在哪')).toBe('organic');
    expect(topicOf('死锁是怎么发生的')).toBe('os');
    expect(topicOf('行列式的几何意义')).toBe('linear');
  });

  it('catches wrong calculus derivatives, definite integrals, unit arithmetic, and equation roots', () => {
    expect(wrongCalculus(['f(x) = x^3', "f'(x) = 2x^2"]).length).toBeGreaterThan(0);
    expect(wrongCalculus(['f(x) = x^3', "f'(x) = 3x^2"])).toEqual([]);
    expect(wrongCalculus(['\\int_0^2 x dx = 5']).length).toBeGreaterThan(0);
    expect(wrongCalculus(['\\int_0^2 x dx = 2'])).toEqual([]);
    expect(wrongUnits('3 \\mathrm{m} + 4 \\mathrm{m} = 9 \\mathrm{m}').length).toBeGreaterThan(0);
    expect(wrongUnits('3 \\mathrm{m} + 4 \\mathrm{m} = 7 \\mathrm{m}')).toEqual([]);
    expect(wrongRoots([{ tex: '2x + 3 = 11' }, { tex: 'x = 5' }]).length).toBeGreaterThan(0);
    expect(wrongRoots([{ tex: '2x + 3 = 11' }, { tex: 'x = 4' }])).toEqual([]);
  });
});
