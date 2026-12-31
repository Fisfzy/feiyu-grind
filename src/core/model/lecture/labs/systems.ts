import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,type Page} from './step-film.js'
import {cpus} from './systems-cpu.js'

type FS=Page&{i:number;A:boolean;B:boolean;n:number;fd:boolean;exists:boolean;journal:string;reboot:boolean}
export function directories(p:Params){
  const out:FS[]=[]
  function snap(A:boolean,B:boolean,n:number,fd:boolean,line:Text,mark?:Page['mark'],journal='—',reboot=false){
    out.push({i:out.length,A,B,n,fd,exists:n>0||fd,line,journal,reboot,...(mark?{mark}:{})})
  }
  if(!p.crash){
    snap(true,false,1,false,['目录中的 A 指向 inode 37。','Name A refers to inode 37.'])
    snap(true,true,2,!!p.open,['B 是同一个 inode 的硬链接。现在有 2 个名字。','B is a hard link to the same inode. Two names.'],['both','两个名字','Two names'])
    snap(false,true,1,!!p.open,['删掉 A，B 仍然能找到原来的内容。','After unlinking A, name B still finds the same data.'],['one','只剩 B','Only B'])
    snap(false,false,0,!!p.open,p.open?['两个名字都没了，已经打开的描述符仍能读。','The names are gone. The open descriptor can still read.']:
      ['没有名字也没有打开的描述符，空间可以回收。','No names or open descriptors. Space is reclaimable.'],['unlink','删最后的名字','Last unlink'])
    snap(false,false,0,false,['最后一个引用消失，空间可回收。数据未必已被擦除。','No references remain. Blocks can be reused without first erasing every byte.'],completion('关闭','Close'))
  }else{
    const k=p.cut!,committed=k>=2,dir=k>=3,meta=k>=4
    snap(true,true,2,false,['演示删除 A。目标目录应只剩 B，链接数应降到 1。','Unlink A. The new directory should keep B and the link count should become one.'])
    if(k>=1)snap(true,true,2,false,['先写两项修改的日志，提交标记还没落盘。','Log both metadata edits. No durable commit marker yet.'],undefined,'B · n=1')
    if(committed)snap(true,true,2,false,['日志提交标记已经落盘，允许把修改写回原位置。','The log commit is durable. Checkpointing may start.'],undefined,'B · n=1 ✓')
    if(dir)snap(false,true,2,false,['目录已经写回，inode 的链接数还没写回。','The directory is home. The old inode count is still on disk.'],undefined,'B · n=1 ✓')
    if(meta)snap(false,true,1,false,['目录和计数都已写回。','Both metadata blocks are home.'],undefined,'B · n=1 ✓')
    snap(!dir,true,meta?1:2,false,['在这一步断电。只保留持久化内容。','Power loss here. Only durable state survives.'],['cut','断电','Crash'],k?committed?'B · n=1 ✓':'B · n=1':'—',true)
    snap(!committed,true,committed?1:2,false,committed?['重放已提交的两项新值。即使目录已经写过，再写一次结果也一样。','Redo both committed after-images. Rewriting an already installed value is harmless.']:
      ['没有提交标记，忽略残缺日志，两项保留旧值。','No commit marker. Ignore the incomplete log. Both old values remain.'],completion('恢复','Recover'),'—',true)
  }
  return out
}
export const fileFilm=film(directories)

export function isolation(p:Params){
  const vm=!!p.vm,event=p.event!,host=event!==2
  const kernelA=host&&event!==1,kernelB=host&&(vm||event!==1)
  const status=vm?[kernelA,kernelB]:[kernelA]
  return {vm,event,host:vm?host:kernelA,kernelA,kernelB,status,a:kernelA&&event!==0,b:kernelB,
    pidA:1,pidB:1,outer:vm?['VM A','VM B']:['4101','4102']}
}
export function isolateSteps(p:Params){
  const a=isolation(p)
  const snap=(i:number,line:Text,mark?:Page['mark'])=>({i,line,...(mark?{mark}:{})})
  return [
    snap(0,a.vm?['两台虚拟机分别启动一个客体内核。','Two VMs boot separate guest kernels.']:['两个原生 Linux 容器向同一个宿主内核发系统调用。','Two native Linux containers make system calls to the same host kernel.']),
    snap(1,['两边内部的第一个进程都叫 PID 1。这个编号只在各自的范围内有意义。','Each environment has PID 1. The number belongs to its own process space.'],['pid','看 PID','Local PIDs']),
    snap(2,a.event===0?['只让 A 的主进程退出。','Exit only the main process in A.']:a.event===1?
      ['让直接服务 A 的内核停机。跟着两边的系统调用线找影响范围。','Stop the kernel serving A directly. Follow the system-call links.']:
      ['关闭承载这两份工作负载的物理主机。','Power off the physical host.'],['event','发生故障','Event']),
    snap(3,a.b?['B 的进程和内核都还在，B 能继续工作。','B retains its process and kernel. It can keep running.']:
      ['B 也失去了执行所需的内核或主机，不能继续工作。','B also lost its kernel or host. It cannot continue.'],completion('核对影响','Inspect effects')),
  ]
}
export const containerFilm=film(isolateSteps)
export const models:Collection={
  ...cpus,
  inode:lab({
    title:['inode、硬链接与日志恢复','Inodes, hard links and journal recovery'],
    cue:/\binodes?\b|硬链接|文件系统日志|日志文件系统|文件系统.{0,7}恢复|hard links?|journaling file systems?|file system journaling|journal recovery/i,
    why:['最后一个文件名删掉以后，已经打开的文件还能读吗？','Can an open file still be read after the last name is removed?'],
    controls:[pick('crash','看哪个过程','Trace',[['硬链接','Links'],['断电恢复','Crash']]),
      pick('open','删除前打开','Opened first',[['没有','No'],['已打开','Yes']],1),ctl('cut','断电时的落盘步数','Durable writes before crash',0,4,3,1,'',true)],
    compare:p=>p.crash?{...p,cut:p.cut===1?3:1}:{...p,open:1-p.open!},...fileFilm.clock,inline:['link'],
    fields:[['names','名字数','Names'],['link','链接计数','Link count'],['fd','打开数','Open descriptors'],['alive','仍需保留内容','Retained'],['journal','日志','Log']],
    data:(p,t)=>{const a=fileFilm.at(p,t).now;return [Number(a.A)+Number(a.B),a.n,Number(a.fd),Number(a.exists),a.journal]},
    hint:['保留一个打开的描述符再删 A、B。切到断电模式，选提交前后，核对文件名和链接数。','Keep a descriptor while unlinking A and B. Crash before or after commit. Compare names and link count.'],
    assume:['普通文件，最多 1 个打开引用。恢复是另一条独立轨迹，初始 A 和 B 都在，只删 A。元数据日志先持久化新值，再原子提交，之后才写回。断电画面展示磁盘中间态。','Regular file, at most one descriptor. Separate recovery trace starts with A and B, unlinks A only. Ordered metadata after-images, atomic commit, then checkpoint. Partial disk states are shown.'],
    source:'Linux unlink(2). OSTEP, crash consistency and journaling.',
  }),
  container:lab({
    title:['容器与虚拟机的内核','Containers and virtual machines'],
    cue:/虚拟机与容器|容器.{0,5}虚拟机|容器隔离|容器的?内核|Linux 容器|\bDocker\b|(?<![液体气])容器(?:的?原理|是|怎么|$)|虚拟机(?:是|怎么|$)|containers? and (?:VMs?|virtual machines?)|virtual machines? and containers?|linux containers?|container isolation|^(?:containers?|virtual machines?)$|explain (?:a )?(?:containers?|virtual machines?) please/i,
    why:['两边都能看到 PID 1，就一定各自运行了一个内核吗？','If each side sees PID 1, must each have its own kernel?'],
    controls:[pick('vm','运行方式','Environment',[['容器','Containers'],['虚拟机','VMs']]),
      pick('event','故障范围','Stop',[['进程 A','Process A'],['服务 A 的内核','Kernel A'],['宿主断电','Host power']],1)],
    compare:['vm',0,1],...containerFilm.clock,inline:['a','b','kernels'],
    fields:[['a','A 运行','A running'],['b','B 运行','B running'],['kernels','直接服务应用的运行内核数','Active application kernels']],
    data:(p,t)=>{const a=isolation(p);return t<2?[1,1,a.vm?2:1]:[Number(a.a),Number(a.b),a.status.filter(Boolean).length]},
    hint:['让 A 的进程、它用的内核、整台宿主分别停一次。哪一次会影响 B？','Stop A’s process, its kernel, or the host. When does B stop?'],
    assume:['单台宿主。原生 Linux 容器带独立 PID 命名空间和共享内核。对照是两台带各自客体内核的虚拟机（VM）。无自动重启。桌面容器可能运行在额外的虚拟机内。','One host. Native Linux containers with PID namespaces share a kernel. VMs have separate guest kernels. No restart. A desktop runtime may itself use a VM.'],
    source:'Docker, What is a container? Linux pid_namespaces(7).',
  }),
}
