import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,inputs,listControls,type Page} from './step-film.js'

type Tree={key:number;red:boolean;l:Tree|null;r:Tree|null}
type Vertex={key:number;parent:number|null;red:boolean;level:number;balance:number}
type Scene=Page&{nodes:Vertex[];used:number;active:number[];rotations:number;reason:Text}
const height=(q:Tree|null):number=>q?1+Math.max(height(q.l),height(q.r)):0
const tilt=(q:Tree)=>height(q.l)-height(q.r)
const red=(tree:Tree|null)=>tree?.red===true

// The pointer to the whole subtree changes before each snapshot, including
// the intermediate position of a double rotation. Its middle branch stays attached.
export function growTree(p:Params) {
  const rb=!!p.method,steps:Scene[]=[],keys=inputs(p,7).slice(0,p.take)
  const tree:{root:Tree|null}={root:null}
  let used=0,rotations=0
  function snap(active:number[],reason:Text,line:Text,mark?:Page['mark']){
    const nodes:Vertex[]=[]
    function walk(q:Tree|null,parent:number|null,level:number){
      if(!q)return
      walk(q.l,q.key,level+1)
      nodes.push({key:q.key,parent,level,red:q.red,balance:tilt(q)})
      walk(q.r,q.key,level+1)
    }
    walk(tree.root,null,0)
    steps.push({nodes,used,active,rotations,line,reason,...(mark?{mark}:{})})
  }
  function insert(a:Tree|null,key:number,put:(v:Tree)=>void){
    let q=a
    if(!q){
      put({key,l:null,r:null,red:rb})
      snap([key],['插入','Insert'],[`把 ${key} 接在查找落空的位置。`,`Insert ${key} in the empty search slot.`])
      return
    }
    if(key===q.key){
      snap([key],['重复键','Duplicate'],['这个键已在树中，保留原节点。','This key is already present. Keep the original node.'])
      return
    }
    if(key<q.key)insert(q.l,key,v=>{q!.l=v})
    else insert(q.r,key,v=>{q!.r=v})
    function rotate(old:Tree,left:boolean,link:(v:Tree)=>void){
      const d=left?'r':'l',opp=left?'l':'r',pivot=old[d]!,mid=pivot[opp]
      if(!rotations)snap([old.key,pivot.key],rb?['检查红边','Inspect red links']:['检查高度差','Check heights'],
        [`先按左、根、右读一遍。接下来让 ${pivot.key} 上移。`,`Read inorder before lifting ${pivot.key}.`],['before','旋转前','Before rotation'])
      old[d]=mid;pivot[opp]=old;link(pivot)
      if(rb){pivot.red=old.red;old.red=true}
      rotations++
      snap([old.key,pivot.key],left?['左旋','Rotate left']:['右旋','Rotate right'],[
        `${pivot.key} 上移，${old.key} 成为它的${left?'左':'右'}孩子。`+(mid?`中间的 ${mid.key} 跟着 ${old.key}。`:'中序没变。'),
        `Lift ${pivot.key}. Node ${old.key} becomes its ${left?'left':'right'} child. `+(mid?`Middle subtree ${mid.key} goes to ${old.key}.`:'Inorder is unchanged.'),
      ],rotations===1?['after','第一次旋转','First rotation']:undefined)
      return pivot
    }
    if(rb){
      if(red(q.r)&&!red(q.l))q=rotate(q,true,put)
      if(red(q.l)&&red(q.l!.l))q=rotate(q,false,put)
      if(red(q.l)&&red(q.r)){
        q.red=!q.red;q.l!.red=false;q.r!.red=false
        snap([q.key],['翻色','Flip colors'],['两条红边一起变黑，向上转移红色。键的位置没动。','Both red links turn black. Pass red upward without moving keys.'])
      }
    }else if(Math.abs(tilt(q))>1){
      const left=tilt(q)<0,d=left?'r':'l'
      if(tilt(q[d]!)*(left?1:-1)>0)rotate(q[d]!,!left,v=>{q![d]=v})
      rotate(q,left,put)
    }
  }
  snap([],['空树','Empty tree'],['从左到右插入上面的键。','Insert the keys from left to right.'])
  for(const key of keys){
    used++
    insert(tree.root,key,v=>{tree.root=v})
    if(tree.root?.red){
      tree.root.red=false
      snap([tree.root.key],['根染黑','Black root'],['根没有通向父节点的边，最后把它标黑。','The root has no incoming link. Color it black.'])
    }
  }
  snap([],['中序核对','Check inorder'],[rotations?'旋转换了父子，按左、根、右读出的次序相同。':'这组输入没有触发旋转。试试连续插 3 个递增的键。',
    rotations?'Parents changed. Left, root, right still gives the same order.':'No rotation needed. Try three increasing keys.'],completion('读中序','Read inorder'))
  return steps
}
export const rotationFilm=film(growTree)
export const balanced:Collection={
  rotations:lab({
    title:['AVL 与红黑树的旋转','AVL and red-black tree rotations'],
    cue:/平衡二叉树|平衡树|红黑树|树的?旋转|\bAVL(?:树)?|red[- ]black trees?|balanced (?:binary )?trees?|tree rotations?/i,
    why:['把一棵树的根转到下面，原来的大小次序还在吗？','If the root rotates down, do the keys stay in order?'],
    controls:[pick('method','平衡方式','Method',[['AVL','AVL'],['左倾红黑树','LLRB']]),
      ctl('take','插入几个','Insertions',1,7,7,1,'',true),...listControls([30,10,20,50,40,35,45])],
    compare:['method',0,1],...rotationFilm.clock,
    fields:[['root','根','Root'],['turns','旋转次数','Rotations'],['order','中序','Inorder'],['height','层数','Levels']],
    data:(p,t)=>{const a=rotationFilm.at(p,t).now;return [a.nodes.find(n=>!n.level)?.key??'∅',a.rotations,a.nodes.map(n=>n.key).join(' ')||'∅',Math.max(0,...a.nodes.map(n=>n.level+1))]},
    inline:['root','turns','order','height'],
    hint:['点上排的键停在它插入后，再拨时间看哪一棵子树换了根。','Pick an input, then scrub to see which subtree changes root.'],
    assume:['AVL 按左右高度差旋转。左倾红黑树（LLRB）用双线标出红边，插入结束前允许短暂失衡。相同的键只存 1 个。','AVL uses subtree heights. Left-leaning red-black insertion marks red links with double lines. Intermediate states may be unbalanced. Unique keys.'],
    source:'MIT 6.006 lecture 7, AVL trees. Princeton Algorithms, 3.3, RedBlackBST insertion.',
  }),
}
