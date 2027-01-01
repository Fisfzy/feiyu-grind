interface Shape { readonly what: string; readonly words: RegExp; readonly with: string }
/** 同一句里说到两样不一样的，才算在说它的样子。只提一嘴名字的不算。 */
const SHAPES: readonly Shape[] = [
  { what: 'how a circuit is connected', with: 'a scene or a diagram', words: /支路|节点|并接|并联|串联|回路|接地|电池|电源|负载|内阻|电阻|电容|二极管|运放|集电极|基极|发射极|\b(?:branch(?:es)?|node|loop|battery|resistor|capacitor|in parallel|in series|internal resistance|load)\b/gi },
  { what: 'which way the forces point', with: 'a scene or a diagram', words: /斜面|斜坡|支持力|压力|托力|推力|牵引力|阻力|摩擦力|拉力|张力|弹力|惯性力|浮力|电梯|体重秤|测力计|弹簧|滑轮|重力|分力|合力|受力|重心|力矩|力臂|转轴|支点|\b(?:incline|ramp|elevator|bathroom scale|spring scale|normal force|thrust|drag force|friction|tension|pulley|weight|net force|components?|cent(?:er|re) of (?:mass|gravity)|torque|lever arm|pivot)\b/gi },
  { what: 'what hangs below what', with: 'a scene or a diagram', words: /子树|左孩子|右孩子|父结点|根结点|叶子|中序|前序|后序|后继|前驱|邻接点?|入度|出度|\b(?:subtree|left child|right child|parent node|root node|leaf|in-?order|successor|predecessor|adjacent)\b/gi },
  { what: 'where the lines and points lie', with: 'a scene or a diagram', words: /三角形|四边形|圆心|半径|切线|对角线|垂足|平行线|棱|法向量|夹角|外接圆|内切圆|中垂线|\b(?:triangle|circle|radius|tangent line|diagonal|perpendicular|normal vector|midpoint)\b/gi },
  { what: 'where the rays go', with: 'a scene or a diagram', words: /透镜|光线|光心|焦点|像距|物距|焦距|入射角|折射角|反射角|法线|实像|虚像|\b(?:lens|rays?|focal point|image distance|object distance|incident|refracted|virtual image)\b/gi },
  { what: 'what the turned body looks like', with: 'a scene or a diagram', words: /旋转体|旋转一周|轴(?:旋转|转一圈)|圆盘|圆环|垫圈|截面|切片|薄片|外半径|内半径|\b(?:solid of revolution|revolved?|rotated about|disk method|washers?|cross-sections?|outer radius|inner radius)\b/gi },
  { what: 'how the curves run', with: 'plot with curve and area', words: /曲线|抛物线|图像|交点|围成|阴影|斜率|开口|极大值|极小值|拐点|渐近线|\b(?:curves?|parabola|intersections?|enclosed|slope|maximum|minimum|inflection|asymptote)\b/gi },
  { what: 'how a number moves from round to round', with: 'plot with fn "through(0,1, 1,2, 2,4, …)", the numbers of the table joined in order', words: /翻(?:了?一|上?一)?倍|加倍|减半|[上猛飞]涨|涨[到法成]|增长|衰减|下降|降[到为成回]|回落|越来越[快慢大小高低多少]|每(?:过完?|经过)?一?[个轮次年天代步][^，。；]{0,8}?(?:加|减|乘|涨|少)|指数|\b(?:doubl(?:es?|ing)|halv(?:es?|ing)|grows?|growth|decays?|drops? to|rises? to|climbs?|exponential(?:ly)?|(?:each|every|per) (?:round|year|step|day|epoch))\b/gi },
  { what: 'which piece of memory lands where', with: 'a diagram with this address split in two and an arrow through the table to its frame, or physics addressmap with these numbers', words: /页号|页表|页框|物理块|块号|页内偏移|逻辑地址|物理地址|虚拟地址|段表|段号|缓存行|组索引|栈顶|栈底|栈帧|堆区|\b(?:page (?:number|table)|frame(?: number)?|page offset|(?:logical|physical|virtual) address|cache line|stack (?:frame|pointer))\b/gi },
  { what: 'who runs when', with: 'a scene or a diagram', words: /到达时间|运行时间|等待时间|周转时间|先来先服务|短作业优先|时间片轮转|抢占|甘特图|\b(?:arrival time|burst time|waiting time|turnaround|first[- ]come|shortest job|round[- ]robin|preempt\w*|gantt)\b/gi },
  { what: 'which state leads to which', with: 'a diagram: one box per state, one named arrow per event', words: /就绪态?|运行态|阻塞态?|挂起|唤醒|状态转换|状态图|状态机|次态|\b(?:ready state|running state|blocked|suspended|state (?:diagram|machine|transition)|next state)\b/gi },
  { what: 'how the atoms are joined', with: 'a scene or a diagram', words: /苯环|单键|双键|三键|羟基|羧基|氨基|醛基|手性碳|中心原子|孤对电子|键角|离去基团|亲核试剂|碳正离子|\b(?:double bond|single bond|triple bond|hydroxyl|carboxyl|chiral carbon|central atom|lone pairs?|bond angle|leaving group|nucleophile|carbocation)\b/gi },
  { what: 'how the whole group splits into parts', with: 'a diagram: the whole group on top, one arrow to each part, its count in value', words: /患病率|真有病|没有?病|健康人|灵敏度|特异度|误报|漏报|[真假]阳性|[真假]阴性|报阳性|先验概率|后验概率|\b(?:prevalence|sensitivity|specificity|(?:false|true) (?:positives?|negatives?)|prior|posterior)\b/gi },
  { what: 'how the apparatus is put together', with: 'a scene made of ware parts, whose liquid changes colour or level as you speak', words: /指示剂|酚酞|石蕊|甲基橙|无色|粉红|褪色|变色|烧瓶|锥形瓶|烧杯|试管|量筒|冷凝管|温度计|水银球|支管|酒精灯|滴定管|漏斗|集气瓶|洗气瓶|导管|水槽|盐桥|电解槽|\b(?:flask|beaker|test tube|condenser|thermometer|burette|funnel|salt bridge|delivery tube)\b/gi },
  { what: 'where the parts of the cell are', with: 'a diagram, a scene or a picture', words: /细胞膜|细胞核|细胞壁|线粒体|叶绿体|染色体|染色单体|着丝[粒点]|纺锤[体丝]|赤道板|高尔基体|内质网|核糖体|突触|囊泡|\b(?:cell membrane|nucleus|mitochondri\w+|chloroplasts?|chromosomes?|chromatids?|centromeres?|spindle|golgi|ribosomes?|synap\w+|vesicles?)\b/gi },
]
/** 绕 $x$ 轴旋转：去掉算式以后「轴旋转」还连着。 */
const plain = (text: string): string => text.replace(/\s*\$[^$]*\$\s*/g, ' ')
const kinds = (text: string, words: RegExp): Set<string> => new Set([...text.matchAll(words)].map(([one]) => one.toLowerCase()))

/** 一道题说的是哪种有形状的东西：同一题里说到两样才算。 */
export const shapesIn = (text: string): Pick<Shape, 'what' | 'with'> | undefined => SHAPES.find(({ words }) => kinds(plain(text), words).size >= 2)
