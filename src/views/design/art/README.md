# 插画的出处和授权

这个文件夹里的画是二次创作，**不适用**仓库的 MIT 授权。

| 谁 | 做了什么 |
| --- | --- |
| B 站 UP 主 上善无形 | 原创角色「溟月」 |
| B 站 UP 主 ZipZipPipe（<https://space.bilibili.com/4168597>） | DeepSeek 女仆鲸鱼娘的设计 |
| 本项目 | 二次创作的导师和主题封面，用 Codex 的生图功能绘制 |

授权：[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)

- 要写上两位原作者的名字，说明是二次创作。
- 不能商用。
- 分享这些画，或者拿它们再创作，要用同样的授权。

授权看的是两位作者自己写的话（2026-12-24 核对）：

- 上善无形：<https://www.bilibili.com/opus/1231977657712771073>
- ZipZipPipe：主页公告，<https://space.bilibili.com/4168597>

本项目和深度求索公司没有隶属关系，这些画也不是官方形象。

## 换图、加图

- 封面是 8:5 的 `webp`，宽 880（后来加的十四张宽 760）；头像是 176 见方，三张表情的头要对齐；`tutor.webp` 是抠掉背景的导师全身，用在选择题那一页。
- `tutor.webp` 和主页上的三张 `cheer-*.webp` 都是大图，照 ZipZipPipe 原图的画法（暖肤色、柔和阴影），不用版画：版画的皮肤是纸白的，放在白底上发白。站着的两张只画到裙摆，会站在卡片后面。
- `react-*.webp` 是上课时的五种反应，也用原图的画法。`think`、`aha` 摆在控制条里，只截头和手；`right`、`miss` 在猜完的那句话上面；`bye` 在讲完的卡片上。
- `thing-*.webp` 是关系图方框里的小图：科普书插图的样子，东西不画脸，人是普通大人；用 DeepSeek 的蓝（接近 `#4D6BFE`），小鲸鱼放在本来就会有图案的地方，不用官方标志。加一张：放图，在 `../things.tsx` 和 `model/lecture/things.ts` 各加一行。月相、箭头、数量由程序画，不放图。
- 图会原样写进 `client.js`，加起来不要超过 2.6 MB（`tests/art.test.tsx` 会查）。
- 加一个学科：放一张图，在 `../cover.tsx` 的 `Subject` 和 `PICTURES` 里各加一行，再给 `study/text.ts` 的 `subjects` 补上名字。规则从上往下认，名字越专门的越靠前（「强化学习」要排在「化学」前面）。
