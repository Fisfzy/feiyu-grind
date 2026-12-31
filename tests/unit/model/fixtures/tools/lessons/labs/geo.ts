import type { Example,Pair } from './cases.js'
export const subject:Pair=['地理天文','Earth and sky']
export const examples:Record<string,Example>={
  seasons:{setup:['想象在北纬 40° 过一天。6 月至日，太阳直射北纬 23.44°。','Imagine a day at 40° north. At June solstice the Sun is overhead at 23.44° north.'],
    ask:['6 月至日，北纬 40° 能晒到几小时太阳？在下面标一下。','Mark the number of daylight hours at 40° N on the June solstice.'],
    lecture:[
      ['从纬圈上看，亮弧超过半圈。按这个模型，北纬 40° 的白天约 14.84 小时。','More than half of the latitude ring is lit. At 40° N that gives about 14.84 hours of daylight.',undefined,'day'],
      ['还是这一天，移到南纬 40°。亮弧缩短了，白天只有约 9.16 小时。','Move to 40° S on the same day. Its shorter lit arc gives about 9.16 hours.','june','day',{lat:-40}],
      ['到 12 月至日再看南纬 40°，亮弧反过来超过半圈了。','At the December solstice the lit arc at 40° S extends beyond half the ring.','december','day'],
    ]},
  moonPhase:{lecture:[
    ['太阳从右边照，月球在上方。从地球望去，月面右半边亮着，地球没有挡在光路里。','Light comes from the right. With the Moon above Earth in the orbit view, its right half is lit. Earth does not block the light.','first','lit'],
    ['到满月的方向，受光的那一面对着我们。这里只画相位，不判断月食。','At full phase the illuminated side faces us. This view models phase alone, without eclipses.','full','lit'],
    ['再绕四分之一圈，月面还是一半亮，这次换成了左边。','A quarter turn later the disk is half lit again, now on the left.','last','lit'],
  ]},
  contours:{lecture:[
    ['剖面穿过山顶。上图每跨一圈，海拔差 160 米。看下面，靠得近的两个点之间坡更陡。','The section crosses the summit. Each contour step is 160 m. Closer crossings mean a steeper slope.','ridge','high'],
    ['斜着看同一座山。圆点是剖面线穿过等高线的地方，上下两幅图都能找到。','Tilt the same hill. Locate the contour crossings in both views.','ridge','high',{tilt:45}],
    ['只缩短东西方向的距离，山顶还是 800 米，坡面却陡了。','Compress the east–west scale. The peak stays at 800 m while the slope steepens.','ridge','high',{width:.4}],
  ]},
  longitude:{lecture:[
    ['圆点在东经 30°。它转到正午时，方块所在的 0° 经线才到 10 点。','The dot at 30° E reaches noon. At 0° longitude the square shows 10:00.','local','shift'],
    ['地球又转了 2 小时，0° 到正午，东经 30° 已经是下午 2 点。相差还是 2 小时。','After 2 more hours it is noon at 0° and 14:00 at 30° E. Both clocks advanced by the same amount.','base','shift'],
    ['同一时刻看西经 30°，这里的地方平太阳时是上午 10 点。','Look west to 30° W at the same instant. Local mean solar time there is 10 am.','base','shift',{east:-30}],
  ]},
  eclipse:{lecture:[
    ['大圆是地球本影。满月从上方经过，离影心最近的时候，两个圆也没碰到。','The big circle is Earth’s umbra. At closest approach the full Moon still passes above it.','nearest','cover'],
    ['把路径往下移。偏离影心 2 个月球半径时，只有部分月面进入本影。','Lower the path. When the centers miss by 2 lunar radii, only part of the Moon enters the umbra.','nearest','cover',{offset:2}],
    ['再把路径移到影心，这次整个月面都进去了。','Pass through the center. Now the whole lunar disk enters the umbra.','nearest','cover',{offset:0}],
  ]},
}
