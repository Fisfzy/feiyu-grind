import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  raster:{lecture:[
    ['4 乘 4 的格子里选中第 9 号像素。先画深度 0.25 的三角形，4 个采样点有 3 个落在里面，边上也算。','In this four by four image, look at pixel nine. The triangle at depth 0.25 covers three of its four samples, counting the edge.','first','blue'],
    ['矩形后画，深度 0.75，更远。只有原来空着的那个点能通过深度检查。','The rectangle comes later at depth 0.75. It passes at the one previously empty sample.','second','red'],
    ['平均 4 个点，三角形占 75%，矩形占 25%。','Averaging four samples gives 75 percent triangle and 25 percent rectangle.','end','blue'],
    ['改成只查中心。中心恰好落在斜边上，这个像素全给了三角形。','Test just the center. It lies on the included edge, so the triangle gets the entire pixel.','end','blue',{multi:0}],
    ['再关掉深度检查。矩形最后画，这回确实把前面的盖掉了。','Turn off depth testing. Now the rectangle drawn last really does replace the triangle.','end','red',{test:0,multi:1}],
  ]},
  lightpath:{lecture:[
    ['灯在竖直线左边 40°，从右边 40° 看。视线射向球面。先看反射箭头朝哪里。','The light is forty degrees left of vertical. We view from forty degrees right. Trace a ray to the sphere and follow the reflection.',1.7,'angle'],
    ['球顶法线竖直，反射方向正对观察方向。这里镜面项等于 1。','At the top the normal is vertical. Reflection points at the viewer. The specular term reaches one.','peak','i'],
    ['灯不动，观察方位从 40° 改成 20°，高光法线从 0° 转到 −10°。','Keep the light fixed. Move the view from forty to twenty degrees. The peak normal shifts from zero to minus ten.','peak','peak',{view:20}],
    ['把指数改大，亮区会变窄，最高点的法线仍是 −10°。','A larger exponent narrows the bright region while the peak normal stays at minus ten.','peak','peak',{shine:96}],
  ]},
  testcut:{lecture:[
    ['达到 10 就算通过。9 不通过，11 通过，两条分支都跑到了。第 8 版的这两个例子也全对。','The rule is at least ten. Nine fails and eleven passes. Both branches ran. Revision eight gets both examples right.','end','cover'],
    ['补测 10。第 8 版却判成不通过，正好卡在等号上。','Add ten. Revision eight rejects it. The defect sits on the equality boundary.','found','fails',{edge:1}],
    ['从通过的 0 到失败的 8 取中间版本 4。这个版本还正确。','Between passing zero and failing eight, revision four still passes.',2,'fails'],
    ['6 失败，5 也失败。通过的 4 和失败的 5 已经相邻，首次出错就是第 5 版。','Six fails and five fails too. Passing four and failing five are adjacent. Five is the first bad revision.','end','first'],
  ]},
  gitgraph:{lecture:[
    ['从 A 分开。topic 改第 1 个文件，走到 C。main 改第 2 个文件，走到 D。两位数字记录各文件的版本。','Starting at A, topic changes the first file through C. Main changes the second at D. Two digits describe the file versions.','split','head'],
    ['在 topic 合并 main，M 有 C 和 D 两个父提交。文件版本是 21。','Merge main into topic. M has two parents C and D. The two file versions are 21.','end','work'],
    ['改成在 D 后重放 B、C 的改动，得到新提交 E、F。文件同样是 21，F 只有 E 这一个父提交。','Replay B and C on top of D as E and F. Files still read 21. F has just one parent E.','end','work',{action:1}],
    ['再从分叉那一刻看 mixed reset 到 B。topic 和暂存区回到 B 的 10，工作区仍是 20。','Start from the fork again. A mixed reset to B moves topic and the index to 10. Files remain at 20.','end','index',{action:3}],
  ]},
}
