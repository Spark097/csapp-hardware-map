// =========================================================================
// CSAPP 硬件底图 · 课程图层数据（每课仅在末尾追加新对象）
// 格式约定见 SCHEMA.md：
// {
//   id: "L01",
//   title: "课程标题",
//   highlight: ["cpu.pc", "cache.l1i"],
//   arrows: [["cpu.pc", "cache.l1i", "取指"]],
//   notes: { "cache.l1i": "约 4 周期" },
//   explain: "200 字以内的说明",
//   terms: { "术语": "一两句解释" }, // 可选，右侧栏可折叠术语表 + 说明文字悬停提示
//   flows: [{ name: "流程名", steps: [{ from: "io.timer", to: "irq.ctrl", label: "", text: "说明", side: "副图节点名" }] }], // 可选，有先后顺序的过程写进 flows；能对应到副图节点就填 side
//   side: null // 或 { nodes: ["节点A", "节点B"], edges: [["节点A", "节点B", "关系"]], anchors: { "节点A": { name: "组名", ids: ["mem.dram"] } } }（兼容纯 ID 数组）
// }
// =========================================================================
const LAYERS = [
  {
    id: "L00",
    title: "总览：OS 三大核心抽象（1.7 节）",
    highlight: [
      "cpu.pc", "cpu.reg", "cpu.cu", "cpu.tlb", "cpu.mmu", "cache.l1d", "mem.dram",
      "io.timer", "irq.ctrl", "io.ssd", "io.nic", "io.periph"
    ],
    arrows: [
      ["io.timer", "irq.ctrl", "时钟中断"],
      ["irq.ctrl", "cpu.cu", "打断 → 进内核调度"],
      ["cpu.mmu", "cpu.tlb", "先查快表"],
      ["cpu.mmu", "cache.l1d", "物理地址"]
    ],
    notes: {
      "cpu.pc": "进程上下文：切换时保存/恢复",
      "cpu.reg": "进程上下文：切换时保存/恢复",
      "cpu.tlb": "页表项的缓存",
      "mem.dram": "页表也存在这里",
      "io.timer": "时间片的来源",
      "io.ssd": "设备统一抽象为「文件」"
    },
    explain: "为什么学：先知道操作系统替你管了什么，后面每课填一块。① 进程：让每个程序以为 CPU 是自己的，其实每次跑几毫秒就换人。② 虚拟内存：让每个程序以为内存是自己的，其实靠一张对照表隔开。③ 文件：让读写什么都一样，不用管硬件型号。④ 出场时机：纯计算时内核不参与，程序请求、硬件打断或出故障时才出场。",
    side: {
      nodes: ["进程", "处理器", "虚拟内存", "主存", "文件", "I/O 设备"],
      edges: [
        ["进程", "处理器", "抽象"],
        ["进程", "虚拟内存", "包含"],
        ["虚拟内存", "主存", "抽象"],
        ["虚拟内存", "文件", "包含"],
        ["文件", "I/O 设备", "抽象"]
      ],
      anchors: {
        "处理器": ["cpu.pc", "cpu.cu", "cpu.alu", "cpu.reg"],
        "主存": ["cpu.mmu", "cpu.tlb", "cache.l1d", "cache.l2", "cache.l3", "cpu.imc", "mem.dram"],
        "I/O 设备": ["io.ssd", "io.nic", "io.periph"]
      }
    }
  },
  {
    id: "L04",
    title: "存储层次与缓存",
    highlight: ["cpu.reg", "cache.l1d", "cache.l2", "cache.l3", "cpu.imc", "mem.dram", "cpu.core2"],
    arrows: [
      ["cpu.reg",   "cache.l1d", "① 查 L1"],
      ["cache.l1d", "cache.l2",  "② 未命中"],
      ["cache.l2",  "cache.l3",  "③ 未命中"],
      ["cache.l3",  "cpu.imc",   "④ 未命中"],
      ["cpu.imc",   "mem.dram",  "⑤ 取一整行 64B"],
      ["mem.dram",  "cache.l1d", "⑥ 整行逐级回填"]
    ],
    notes: {
      "cpu.reg":   "~1 周期 ≈ 0.3ns",
      "cache.l1d": "~4 周期 ≈ 1.3ns · 每核独有",
      "cache.l2":  "~12 周期 ≈ 4ns",
      "cache.l3":  "~40 周期 ≈ 13ns · 多核共享",
      "mem.dram":  "~200 周期 ≈ 70ns",
      "cpu.core2": "其他核心共享 L3"
    },
    explain: "为什么学：运算次数一样，换个循环顺序就能差几十倍，因为时间花在等数据上。① 为什么等：内存比 CPU 慢约 200 倍，所以中间放几层小而快的缓存。② 一次搬 64 字节：旁边的数一起搬来，挨着访问搬一次能用很多次，跳着访问搬一次只用一次。③ 写 Java 时：int[] 紧挨着最快，LinkedList 散在各处最慢。",
    terms: {
      "周期": "CPU 时钟的一拍，所有零件都按这个节拍推进。3GHz 主频下 1 个周期 ≈ 0.33ns。用周期衡量延迟，看的是 CPU 因此少干了多少拍活。内存延迟按纳秒算几十年变化不大，CPU 却越来越快，所以折算成周期越来越多，缓存也越来越重要。",
      "缓存行 64B": "缓存的搬运单位。太小：空间局部性用不上，标签开销大；太大：未命中代价高、浪费空间、容易伪共享。64B 正好等于 DDR 内存一次突发传输的数据量。"
    },
    flows: [
      {
        name: "读 a[0]：一级级往外找",
        group: "第一步：为什么要等",
        hint: "未命中一次有多贵",
        steps: [
          { at: ["cpu.reg", "mem.dram"], label: "场景：第一次读 a[0]", text: "要看什么过程：程序刚开始遍历数组，a[0] 从没读过，只在 DRAM 里。CPU 要等多久才能拿到，拿到之后 a[1] 又要多久" },
          { from: "cpu.reg", to: "cache.l1d", label: "查 L1：没有", text: "先查最近的 L1，约 4 周期。没有" },
          { from: "cache.l1d", to: "cache.l2", label: "查 L2：没有", text: "再查 L2，约 12 周期。也没有" },
          { from: "cache.l2", to: "cache.l3", label: "查 L3：没有", text: "再查所有核共用的 L3，约 40 周期。还是没有" },
          { from: "cache.l3", to: "mem.dram", label: "去 DRAM 取", text: "经内存控制器 IMC 去 DRAM，约 200 周期。这段时间够 CPU 算几百次加法" },
          { from: "mem.dram", to: "cache.l1d", label: "搬回一整行 64B", text: "不只搬 a[0] 的 4 字节，而是 a[0]～a[15] 整整 64 字节，沿路各级缓存也留一份（具体留在哪几级，各型号不同）" },
          { from: "cache.l1d", to: "cpu.reg", label: "a[1] 直接命中", text: "a[0] 交给寄存器。接着读 a[1]～a[15]，全在 L1 里，每个约 4 周期。一次贵的换来 15 次便宜的" }
        ]
      },
      {
        name: "按列遍历：几乎次次未命中",
        group: "第二步：按行走为什么快",
        hint: "同样的计算量，慢几十倍",
        steps: [
          { at: ["cache.l1d", "mem.dram"], label: "场景：按列求和", text: "接上一个流程：搬回来的 16 个数，按行走全用得上。要做什么：int[10000][10000] 求和，外层走列、内层走行。期望：计算量一样，时间也差不多。实际：慢几十倍。②–⑤ 看原因，⑥ 是修法" },
          { from: "mem.dram", to: "cache.l1d", label: "取 a[0][0] 那行", text: "搬回 a[0][0]～a[0][15]，这次只用第一个" },
          { from: "mem.dram", to: "cache.l1d", label: "取 a[1][0] 那行", text: "下一个是 a[1][0]，在 40KB 以外，刚才那行里没有，又要取一次，又只用 4 字节" },
          { at: ["cache.l1d"], label: "旧行被挤出去", text: "走完一列要取 10000 行，约 640KB，L1 只有几十 KB，早先取的都被挤掉了" },
          { from: "mem.dram", to: "cache.l1d", label: "a[0][1] 又得取", text: "回到第二列，a[0][1] 本来在第 ② 步搬过来了，现在已经不在 L1，又要往外找" },
          { at: ["cache.l1d", "mem.dram"], label: "修：交换两层循环", text: "这一步是修法，不是接着发生的事。让最里层的循环走连续的地址。实测 Java 从约 1800ms 降到约 35ms" }
        ]
      }
    ],
    side: {
      nodes: ["访问 a[0]", "未命中：取 a[0..15] 整行", "a[1..15] 全部命中", "按列：a[0][0] → a[1][0]", "跨 40KB，换一行", "几乎次次未命中"],
      edges: [
        ["访问 a[0]", "未命中：取 a[0..15] 整行", "空间局部性"],
        ["未命中：取 a[0..15] 整行", "a[1..15] 全部命中", "1 次未命中换 15 次命中"],
        ["按列：a[0][0] → a[1][0]", "跨 40KB，换一行", "步长 = 一整行"],
        ["跨 40KB，换一行", "几乎次次未命中", "缓存行没被利用"]
      ],
      anchors: {
        "未命中：取 a[0..15] 整行": ["cache.l1d", "mem.dram"],
        "几乎次次未命中": ["cache.l1d", "cache.l2", "cache.l3"]
      }
    }
  },
  {
    id: "L05a",
    title: "异常与上下文切换",
    highlight: ["io.timer", "irq.ctrl", "cpu.cu", "cpu.pc", "cpu.reg", "cpu.mmu", "mem.dram", "cache.l1d"],
    arrows: [
      ["io.timer", "irq.ctrl", "① 定时器响了"],
      ["irq.ctrl", "cpu.cu", "② 通知 CPU"],
      ["cpu.cu", "cpu.pc", "③ PC 改到内核代码"],
      ["cpu.reg", "mem.dram", "④ 存好 A 的进度"],
      ["mem.dram", "cpu.reg", "⑤ 装上 B 的进度"]
    ],
    notes: {
      "io.timer": "每隔几毫秒响一次",
      "cpu.pc": "被硬件直接改掉",
      "mem.dram": "异常表，和每个程序存好的进度"
    },
    explain: "为什么学：一个死循环的程序，内核没在运行，怎么把 CPU 抢回来。① 闹钟：定时器响时，硬件直接把 PC 改成内核代码的地址，不用程序同意。② 上下文切换：把这个程序的 PC 和寄存器存好，换上另一个的，就换了人。③ 系统调用：程序主动进内核办事，入口由内核规定。",
    terms: {
      "用户态 / 内核态": "CPU 的两种工作状态。普通程序在用户态，不能碰硬件、不能改页表；内核在内核态，什么都能做。只有发生异常时才会切到内核态。",
      "系统调用": "程序主动触发一次异常，请内核代办一件事，比如读文件。",
      "上下文": "一个程序接着跑所需要的东西：PC、寄存器，还有用哪张页表。",
      "时间片": "一个程序一次最多连续跑多久。Linux 没有固定的长度，会按各程序已经用掉的时间来调整。"
    },
    flows: [{
      name: "定时器中断 → 进程切换",
      group: "第一、二步：闹钟和换人",
      hint: "内核怎么把 CPU 抢回来",
      steps: [
        { at: ["cpu.pc", "io.timer"], label: "场景：A 是死循环", text: "要看什么过程：程序 A 在跑死循环，从不让出 CPU。内核自己没在运行，怎么把 CPU 抢回来，换成程序 B" },
        { from: "cpu.cu", to: "io.timer", label: "内核先定好闹钟", text: "开机时，内核就让定时器每隔几毫秒响一次。这一步早就做好了" },
        { from: "io.timer", to: "irq.ctrl", label: "闹钟响了", text: "时间到。这时 CPU 上跑的还是 A" },
        { from: "irq.ctrl", to: "cpu.cu", label: "通知 CPU", text: "中断控制器告诉 CPU：定时器响了。每种事件有一个编号" },
        { from: "cpu.cu", to: "mem.dram", label: "查异常表", text: "CPU 按编号去查内核登记好的那张表：发生这件事，该跳到哪里" },
        { from: "mem.dram", to: "cpu.pc", label: "PC 改到内核代码", text: "硬件直接改 PC，不问 A 同不同意。同时切到内核态，现在跑的是内核了" },
        { at: ["cpu.cu"], label: "内核决定换不换", text: "A 跑得够久了，而且有别人在等，就换。否则直接回到 A，下面几步都不会发生" },
        { from: "cpu.reg", to: "mem.dram", label: "存好 A 的进度", text: "把 PC 和寄存器抄到内存里。马上要放 B 的数，不存就丢了" },
        { from: "mem.dram", to: "cpu.mmu", label: "换成 B 的页表", text: "从此同一个地址指向 B 的内存（L06）。如果 A 和 B 是同一个进程的两个线程，页表相同，这一步省掉" },
        { from: "mem.dram", to: "cpu.reg", label: "装上 B 的进度", text: "把 B 上次存的 PC 和寄存器抄回来。B 从上次停下的地方接着跑，不知道自己停过" },
        { at: ["io.timer", "cpu.pc"], label: "等下一次响", text: "几毫秒后闹钟再响，又从第 ③ 步开始。所以谁也没法一直占着 CPU" }
      ]
    }],
    side: {
      nodes: ["进程 A（用户态）", "内核（内核态）", "调度器", "进程 B（用户态）"],
      edges: [
        ["进程 A（用户态）", "内核（内核态）", "中断 / 陷阱 / 故障"],
        ["内核（内核态）", "调度器", "保存 A 的上下文"],
        ["调度器", "进程 B（用户态）", "装入 B 的上下文，返回用户态"]
      ],
      anchors: {
        "内核（内核态）": ["irq.ctrl", "cpu.cu", "cpu.pc"],
        "调度器": ["cpu.reg", "mem.dram"]
      }
    }
  },
  {
    id: "L05b",
    title: "fork / exec / wait",
    highlight: ["cpu.pc", "cpu.reg", "mem.dram", "io.ssd", "cpu.mmu"],
    arrows: [["io.ssd", "mem.dram", "exec：载入程序文件"]],
    notes: {
      "cpu.reg": "fork 的返回值：父得到孩子编号，子得到 0",
      "mem.dram": "僵尸只剩一条记录",
      "io.ssd": "程序文件，如 ls",
      "cpu.mmu": "换成新程序的页表"
    },
    explain: "为什么学：你敲的每个命令、启动的每个 Java 进程，都是这样来的。① fork：复制一个自己，父子都从同一行往下走，靠返回值分清谁是谁。② exec：把内容换成另一个程序，进程编号不变，两步之间的空档用来做准备。③ wait：进程死后留一条记录等父进程来取，没人取就是僵尸。",
    terms: {
      "fork":     "复制当前进程。调用一次返回两次：父进程得到子进程 PID，子进程得到 0。依靠写时复制（L06）所以很快。",
      "execve":   "在当前进程里换成另一个程序：地址空间重建，PC 指向新程序入口，PID 不变；成功时不会返回。",
      "僵尸进程": "已经结束、但父进程还没有 wait 的进程，只剩一条 PID + 退出码的记录。",
      "孤儿进程": "父进程先退出的子进程，由 1 号进程 init 收养，并由 init 负责收尸。"
    },
    flows: [{
      name: "shell 执行 ls -l",
      group: "先看一个例子",
      hint: "复制、换内容、收结果",
      steps: [
        { at: ["cpu.pc", "cpu.reg"], label: "场景：敲下 ls -l", text: "要看什么过程：你在终端敲 ls -l。ls 是另一个程序，shell 怎么把它跑起来，跑完又怎么回到提示符。②–④ 复制，⑤–⑦ 换成 ls，⑧–⑩ 等它结束再收", side: "shell（PID 100）" },
        { at: ["cpu.pc", "cpu.cu"], label: "shell 调用 fork", text: "请内核复制一个自己，这是一次系统调用（L05a）", side: "shell（PID 100）" },
        { from: "cpu.reg", to: "mem.dram", label: "内核复制一份", text: "复制它跑到哪了、打开了哪些文件。内存先共用，谁写才复制哪一页（L06）", side: "shell（PID 100）" },
        { at: ["cpu.reg"], label: "fork 返回两次", text: "现在有两个 shell，都从 fork 的下一行接着跑。父进程得到孩子的编号，子进程得到 0，靠这个分清自己是谁", side: "子进程 101：shell 代码" },
        { at: ["cpu.pc"], label: "子进程调用 exec", text: "子进程看到自己得到 0，就去换成 ls。如果要把输出改到文件里，就在这之前改", side: "子进程 101：shell 代码" },
        { from: "io.ssd", to: "mem.dram", label: "换成 ls 的内容", text: "旧的代码和数据都不要了，换上 ls 的。只是登记，用到才从磁盘读（L03）", side: "子进程 101：ls 代码" },
        { from: "mem.dram", to: "cpu.pc", label: "从 ls 开头跑", text: "PC 指向 ls 的起始地址。进程编号没变，内容已经是另一个程序", side: "子进程 101：ls 代码" },
        { at: ["cpu.cu"], label: "父进程等着", text: "shell 调用 wait，让出 CPU，等孩子结束。所以 ls 没跑完时，提示符不会出来", side: "子进程 101：ls 代码" },
        { at: ["mem.dram"], label: "ls 结束变僵尸", text: "内存都释放了，只留一条记录：编号和退出码，等父进程来取", side: "僵尸 101" },
        { from: "mem.dram", to: "cpu.reg", label: "父进程取走结果", text: "shell 被叫醒，拿到退出码，那条记录才删掉。提示符又出来了", side: "消失" }
      ]
    }],
    side: {
      nodes: ["shell（PID 100）", "子进程 101：shell 代码", "子进程 101：ls 代码", "僵尸 101", "消失"],
      edges: [
        ["shell（PID 100）", "子进程 101：shell 代码", "fork"],
        ["子进程 101：shell 代码", "子进程 101：ls 代码", "exec（PID 不变）"],
        ["子进程 101：ls 代码", "僵尸 101", "exit"],
        ["僵尸 101", "消失", "父进程 waitpid"]
      ],
      anchors: {
        "子进程 101：shell 代码": { name: "复制来的上下文", ids: ["cpu.reg", "cpu.pc"] },
        "子进程 101：ls 代码":   { name: "程序文件 → 内存", ids: ["io.ssd", "mem.dram", "cpu.mmu"] },
        "僵尸 101":             { name: "只剩一条记录", ids: ["mem.dram"] }
      }
    }
  },
  {
    id: "L05c",
    title: "信号",
    highlight: ["io.periph", "irq.ctrl", "cpu.cu", "cpu.pc", "mem.dram"],
    arrows: [
      ["io.periph", "irq.ctrl", "① 按下 Ctrl+C"],
      ["irq.ctrl", "cpu.cu", "② 进内核"],
      ["cpu.cu", "mem.dram", "③ 打个勾"],
      ["mem.dram", "cpu.pc", "④ 有勾，先去处理"]
    ],
    notes: {
      "mem.dram": "每个进程的记录：有哪些信号要处理",
      "cpu.pc": "被内核改到处理信号的代码"
    },
    explain: "为什么学：停服务时，用哪个信号决定了手上的订单能不能处理完。① 怎么送到：内核先在目标进程的记录上打勾，等它从内核回到自己代码时再处理。② 能不能拦：TERM 可以拦，Java 会先执行 shutdown hook；KILL 谁都不能拦。③ 退出码：128 + 信号编号，143 是正常停止，137 是被强制杀掉。",
    terms: {
      "信号": "内核转交给进程的一个编号通知。发送就是在对方的记录上打勾，对方从内核回到自己代码时才处理。",
      "SIGTERM 与 SIGKILL": "TERM 可以拦截，用于优雅退出（会执行 shutdown hook）；KILL 由内核直接终止进程，进程的任何代码都不会运行。",
      "不排队": "同一种信号只有一个勾，短时间内来几次，可能只处理一次。"
    },
    flows: [{
      name: "Ctrl+C 让 Java 优雅退出",
      group: "第一、二步：送到和处理",
      hint: "一次按键怎么变成 shutdown hook",
      lanes: ["键盘 / 终端", "内核", "Java 进程"],
      steps: [
        { at: ["io.periph", "cpu.pc"], label: "场景：按 Ctrl+C 停掉 Java", text: "要看什么过程：Java 程序正在终端里跑，你按下 Ctrl+C。期望它先关连接、写完日志再退。一次按键，怎么变成 JVM 里的 shutdown hook" },
        { lane: 0, cross: 1, from: "io.periph", to: "irq.ctrl", label: "按下 Ctrl+C", text: "键盘打断 CPU，和定时器响是同一种机制（L05a）" },
        { lane: 1, from: "irq.ctrl", to: "cpu.cu", label: "内核认出来", text: "内核看到是 Ctrl+C，找到正在前台跑的程序，就是你的 Java" },
        { lane: 1, from: "cpu.cu", to: "mem.dram", label: "内核打个勾", text: "在 Java 进程的记录上打勾：有一个 SIGINT 要处理。这时 Java 还不知道" },
        { lane: 1, at: ["cpu.cu"], label: "回去前看一眼", text: "Java 要从内核回到自己代码时，内核先看有没有勾。有" },
        { lane: 1, cross: 2, from: "mem.dram", to: "cpu.pc", label: "PC 改到处理处", text: "JVM 早就说好了 SIGINT 由它自己处理，所以内核把 PC 改到那段代码" },
        { lane: 2, at: ["cpu.cu"], label: "执行 hook", text: "JVM 执行 shutdown hook：关连接池、写完日志。换成 kill -9，这一步不会发生" },
        { lane: 2, cross: 1, at: ["mem.dram"], label: "Java 退出", text: "退出码 130，也就是 128 + 2。shell 来取走它（L05b），提示符又出来了" }
      ]
    }],
    side: {
      nodes: ["内核（来自硬件异常）", "其他进程（kill 系统调用）", "待处理位图", "返回用户态前检查", "默认动作", "忽略", "自定义处理函数"],
      edges: [
        ["内核（来自硬件异常）", "待处理位图", "置 1"],
        ["其他进程（kill 系统调用）", "待处理位图", "置 1"],
        ["待处理位图", "返回用户态前检查", "等待时机"],
        ["返回用户态前检查", "默认动作", ""],
        ["返回用户态前检查", "忽略", "KILL、STOP 不行"],
        ["返回用户态前检查", "自定义处理函数", "KILL、STOP 不行"]
      ],
      anchors: {
        "待处理位图":     { name: "进程结构体", ids: ["mem.dram"] },
        "自定义处理函数": { name: "PC 被改写", ids: ["cpu.pc"] }
      }
    }
  },
  {
    id: "L09",
    title: "并发（一）：竞态与死锁",
    highlight: ["cpu.pc", "cpu.reg", "cpu.alu", "cache.l1d", "cache.l2", "cache.l3", "cpu.core2", "mem.dram"],
    arrows: [
      ["cpu.reg",   "cache.l1d", "写回 count"],
      ["cpu.core2", "cache.l3",  "另一核同时读写"],
      ["cache.l2",  "cache.l3",  "MESI：各核缓存保持一致"]
    ],
    notes: {
      "cpu.pc":    "一核一刻一个线程（超线程核是两套）",
      "cpu.reg":   "每个线程一份：count++ 各算各的",
      "cpu.alu":   "add 只改寄存器，不改内存",
      "cache.l1d": "每核独有",
      "cache.l3":  "多核共享",
      "cpu.core2": "另一核：自带寄存器+L1/L2，真并行",
      "mem.dram":  "堆共享；每个线程的栈各一份"
    },
    explain: "为什么学：线程池、定时任务天生多线程，共享变量出错不报错，只偶尔丢数。① 怎么丢：count++ 是读、加、写三步，别的线程从中间插进来，就会互相覆盖。② 怎么修：一种是上锁不让别人进，另一种是写之前确认没人动过，也就是 CAS。③ 最好的办法：不共享，用局部变量。④ 防死锁：两个线程各拿一把锁、互相等，就会永远停住，所以要按同一个顺序拿锁。",
    terms: {
      "核": "CPU 芯片里一套能独立执行指令的单元：CU、PC、寄存器、ALU 加自己的 L1/L2。多核共享 L3 和内存控制器。开了超线程（SMT）的核有两套 PC 和寄存器，能同时装两个线程，但共用 ALU 和缓存。",
      "线程": "一份执行进度：PC + 寄存器值 + 栈。不是硬件。线程比核多时，OS 用上下文切换（L05a）让它们轮流上核；等 I/O 的线程不占核。",
      "竞态": "结果取决于线程执行的先后顺序。典型是读-改-写被插入，导致丢失更新。",
      "死锁": "几个线程各拿着一把锁，又都在等对方手里的那把，谁也不放，永远停住。Java 不会自动解开，Oracle 会让其中一方报 ORA-00060。",
      "CAS": "比较并交换：'内存里还是旧值就改成新值，否则失败'，由一条不可分割的 CPU 指令完成（x86 的 lock cmpxchg）。AtomicInteger 失败就重试，属于乐观策略。",
      "MESI": "硬件缓存一致性协议：一个核要写某个缓存行，其他核里这行的副本先作废。它让各核缓存一致，但管不到写缓冲区和寄存器。"
    },
    flows: [
      {
        name: "先看懂：「其他核心」里有什么",
        group: "第一步：是怎么丢的",
        hint: "线程 A、B 分别在哪个核，各有什么",
        steps: [
          { at: ["cpu.cu", "cpu.reg", "cache.l2", "cpu.core2"], label: "场景", text: "要做什么：先认清图上「核 0」虚线框和「其他核心」长条分别是什么。为什么：后面的流程里线程 A 在核 0、线程 B 在其他核心，问题都出在两个核各有一套寄存器和缓存。②–⑦ 拆开看一个核，⑧ 回到并发", side: "地基：每核私有寄存器和写缓冲" },
          { at: ["cpu.cu", "cpu.pc", "cpu.reg", "cpu.alu"], label: "执行部分", text: "核 0 的执行部分：CU 译码、PC 指向下一条指令、寄存器放正在算的值、ALU 做运算。线程 A 的 PC 和寄存器值此刻就装在这里" },
          { at: ["cpu.tlb", "cpu.mmu"], label: "地址翻译", text: "核 0 自己的 MMU 和 TLB，负责把线程用的虚拟地址翻译成物理地址（L06 详讲）" },
          { at: ["cache.l1i", "cache.l1d", "cache.l2"], label: "私有缓存", text: "核 0 独有的 L1i、L1d、L2。别的核看不到这里面的内容，所以才需要 MESI 协议来协调" },
          { at: ["cache.l2", "cpu.cu", "cpu.pc", "cpu.reg", "cpu.alu", "cpu.tlb", "cpu.mmu", "cache.l1i", "cache.l1d"], label: "合起来=一个核", text: "以上 ②③④ 合起来才是一个完整的「核」，图中蓝色虚线框「核 0」框住的就是这一套" },
          { at: ["cpu.core2"], label: "其他核心", text: "「其他核心 (Core 1..N)」不是另一种零件：每个核都是 ⑤ 那一整套的完整复制，有自己的 PC、寄存器、ALU、MMU/TLB、L1i、L1d、L2。底图为了省空间，把核 1 到核 N 折叠成了这一个长条，它和核 0 一样，只通过 L3 与外界汇合。8 核 CPU 就是这样的 8 套" },
          { at: ["cache.l3", "cpu.imc", "mem.dram"], label: "大家共享", text: "从 L3 往右的部分才是所有核共用的：L3、内存控制器 IMC、DRAM。线程之间共享的数据（Java 的堆）最终在这里" },
          { at: ["cpu.reg", "cpu.core2"], label: "回到并发", text: "所以核 0 上的线程 A 和核 1 上的线程 B，各有一套寄存器和私有缓存、同时执行，只在 L3 / 内存处汇合。后面流程里的问题都出在这个「各有一套」上", side: "地基：每核私有寄存器和写缓冲" }
        ]
      },
      {
        name: "count++ 丢失更新（两个核）",
        group: "第一步：是怎么丢的",
        hint: "出错过程",
        lanes: ["核0 · 线程A", "共享的 count", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：两线程各做一次 count++", text: "接上一个流程：A、B 各在一个核上、各有一套寄存器。丢数就出在这里。要做什么：两个线程同时对共享变量 count 各做一次 count++。期望：count 从 5 变成 7。实际：可能只变成 6，少加了一次。②–⑦ 看原因，⑧ 是修法", side: "地基：线程交错或同时跑" },
          { lane: 1, cross: 0, from: "cache.l1d", to: "cpu.reg", label: "A load 5", text: "线程 A 把 count=5 读进核 0 的寄存器", side: "地基：每核私有寄存器和写缓冲" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B load 5", text: "几乎同时，核 1 上的线程 B 也读到 5（A 还没写回）。B 其实先查核 1 自己的 L1d/L2，没命中才到 L3，底图把这段折叠在长条里了", side: "读-改-写可被插入" },
          { lane: 0, at: ["cpu.alu", "cpu.reg"], label: "A add→6", text: "A 在自己的寄存器里算出 6，内存里仍是 5", side: "读-改-写可被插入" },
          { lane: 2, at: ["cpu.core2"], label: "B add→6", text: "B 在核 1 的寄存器里也算出 6", side: "读-改-写可被插入" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A store 6", text: "A 写回 6", side: "读-改-写可被插入" },
          { lane: 2, cross: 1, from: "cpu.core2", to: "cache.l3", label: "B store 6", text: "B 写回 6，覆盖了 A 的结果：加了两次，只多了 1", side: "竞态：丢失更新" },
          { at: ["cache.l1d", "cpu.core2"], label: "修：synchronized 或 CAS", text: "这一步是修法，不是接着发生的事。synchronized：让 ②④⑥ 连续执行，B 进不来（悲观）；AtomicInteger：用 CAS 一条指令完成比较并写入，失败就重试（乐观），下一个流程一步步看；volatile 无效，三步仍是三步。单核也会出这个问题：在 ② 和 ⑥ 之间被上下文切换即可", side: "修：synchronized / CAS" }
        ]
      },
      {
        name: "CAS 怎么做到不丢数",
        group: "第二步：怎么修",
        hint: "修好后怎么跑",
        lanes: ["核0 · 线程A", "共享的 count", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：换成 AtomicInteger 再跑", text: "接上一个流程：B 的结果覆盖了 A 的，少加了一次。这次换成 CAS 再跑一遍。要做什么：同样两个线程，把 count++ 换成 AtomicInteger 的 incrementAndGet()。期望：5 变成 7。这次确实是 7。②–⑦ 看 CAS 怎么做到", side: "修：synchronized / CAS" },
          { lane: 1, cross: 0, from: "cache.l1d", to: "cpu.reg", label: "A 读到 5", text: "A 读到 5，打算写成 6。先记住「我读到的是 5」", side: "修：synchronized / CAS" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 5", text: "B 也读到 5，也打算写成 6。到这里和出 bug 时一模一样", side: "修：synchronized / CAS" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A CAS 5→6", text: "A 执行 CAS：内存里还是 5 吗？是，那就写成 6。「比较 + 写入」是一条指令（x86 的 lock cmpxchg），执行时独占这条缓存行，别的核插不进来", side: "修：synchronized / CAS" },
          { lane: 2, cross: 1, from: "cpu.core2", to: "cache.l3", label: "B CAS 失败", text: "B 也执行 CAS：内存里还是 5 吗？不是，已经是 6 了。于是什么都不写，返回失败。B 算出的 6 被丢掉，没有覆盖 A 的结果，这就是和 bug 版的区别", side: "修：synchronized / CAS" },
          { lane: 1, cross: 2, at: ["cache.l3", "cpu.core2"], label: "B 重读 6", text: "B 失败后不放弃，重新读，这次读到 6，算出 7", side: "修：synchronized / CAS" },
          { lane: 2, cross: 1, at: ["cpu.core2", "cache.l3"], label: "B CAS 6→7", text: "B 再 CAS：内存里还是 6，写成 7，成功。两次加法都算上了。代价：竞争激烈时会反复失败重试，白白消耗 CPU；只计数的话可以换 LongAdder 分散竞争", side: "修：synchronized / CAS" }
        ]
      },
      {
        name: "死锁：互相等对方放手",
        group: "第四步：防死锁",
        hint: "锁用错了会怎样",
        lanes: ["核0 · 线程A", "两把锁", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：各要两把锁", text: "换一个问题：前面是没加锁会丢数，这里是加了锁却卡死。要做什么：A 先拿锁1 再拿锁2，B 先拿锁2 再拿锁1。期望：都能做完。实际：两个都停住，不报错。②–⑥ 看原因，⑦ 是修法" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 拿到锁1", text: "锁1 没人用，A 拿到了" },
          { lane: 2, cross: 1, from: "cpu.core2", to: "cache.l3", label: "B 拿到锁2", text: "几乎同时，B 拿到了锁2" },
          { lane: 0, at: ["cpu.reg"], label: "A 等锁2", text: "A 接着要锁2，在 B 手里，只能等。等的时候，锁1 还攥在手里不放" },
          { lane: 2, at: ["cpu.core2"], label: "B 等锁1", text: "B 接着要锁1，在 A 手里，也只能等，锁2 也不放" },
          { lane: 1, at: ["cpu.reg", "cpu.core2"], label: "谁也不放", text: "A 等 B，B 等 A，永远等下去。两个线程都不用 CPU，也不报错。jstack 会直接写出 Found one Java-level deadlock" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：按同一顺序拿", text: "这一步是修法，不是接着发生的事：两个线程都先拿锁1 再拿锁2。B 拿不到锁1 就在第一步等，手里没有锁2，A 就能做完并放手" }
        ]
      }
    ],
    side: {
      nodes: ["地基：线程交错或同时跑", "地基：每核私有寄存器和写缓冲", "地基：单线程结果不变就可改顺序", "读-改-写可被插入", "写方：写入晚到或被换序", "读方：JIT 只读一次", "竞态：丢失更新", "可见性：读到旧值或乱序", "修：synchronized / CAS", "修：volatile / 锁 / get"],
      edges: [
        ["地基：线程交错或同时跑", "读-改-写可被插入", "随时可插队"],
        ["地基：每核私有寄存器和写缓冲", "读-改-写可被插入", "各算各的"],
        ["地基：每核私有寄存器和写缓冲", "写方：写入晚到或被换序", "写先排队"],
        ["地基：单线程结果不变就可改顺序", "写方：写入晚到或被换序"],
        ["地基：每核私有寄存器和写缓冲", "读方：JIT 只读一次"],
        ["地基：单线程结果不变就可改顺序", "读方：JIT 只读一次", "读一次就够"],
        ["读-改-写可被插入", "竞态：丢失更新", "另一线程插进来"],
        ["写方：写入晚到或被换序", "可见性：读到旧值或乱序", "晚到、乱序"],
        ["读方：JIT 只读一次", "可见性：读到旧值或乱序", "永远不再读"],
        ["竞态：丢失更新", "修：synchronized / CAS", "互斥 或 一条指令"],
        ["可见性：读到旧值或乱序", "修：volatile / 锁 / get", "内存屏障 → happens-before"]
      ],
      anchors: {
        "地基：线程交错或同时跑": { name: "切换与多核", ids: ["io.timer", "cpu.core2"] },
        "地基：每核私有寄存器和写缓冲": { name: "核 0 私有", ids: ["cpu.reg", "cache.l1d"] },
        "地基：单线程结果不变就可改顺序": { name: "译码与执行", ids: ["cpu.cu"] },
        "读-改-写可被插入": { name: "读改写", ids: ["cpu.reg", "cpu.alu", "cache.l1d"] },
        "写方：写入晚到或被换序": { name: "写入路径", ids: ["cpu.reg", "cache.l1d"] },
        "读方：JIT 只读一次": { name: "B 的寄存器", ids: ["cpu.core2"] },
        "竞态：丢失更新": { name: "两核同写", ids: ["cpu.core2", "cache.l3"] },
        "可见性：读到旧值或乱序": { name: "另一核", ids: ["cpu.core2"] }
      }
    }
  },
  {
    id: "L09a",
    title: "并发（二）：可见性",
    highlight: ["cpu.reg", "cache.l1d", "cache.l3", "cpu.core2"],
    arrows: [
      ["cpu.reg",  "cache.l1d", "写：先进写缓冲，稍后才到"],
      ["cache.l3", "cpu.core2", "读：可能只读一次"]
    ],
    notes: {
      "cpu.reg":   "线程 A 在这里改",
      "cpu.core2": "线程 B 可能一直看自己寄存器里的旧值"
    },
    explain: "为什么学：一个线程改了变量，另一个线程可能一直看不到，程序就停不下来。① 看不到：JVM 只保证单线程的结果，所以可能只读一次，以后一直用寄存器里的旧值。② 修法：加 volatile，每次都真的去读，写完马上让别人看得到。③ 顺序：两行不相干的写可能被调换，两个线程之间要有交接点。",
    terms: {
      "写缓冲区": "夹在寄存器和 L1d 之间的队列：核写数据时先放这里，不用等写进缓存就继续往下执行。它还不算进了缓存，所以 MESI 管不到，别的核暂时看不到这次写入。底图没有单独元件，用 寄存器→L1d 的箭头表示。",
      "JIT": "Java 的即时编译器：把常跑的代码编译成机器码并优化。它只保证单线程结果不变，所以可能把循环里的读挪到循环外、只读一次。",
      "指令重排": "编译器或 CPU 为了跑得快，调换没有依赖关系的读写顺序。单线程看不出区别，另一个线程却可能看到「后写的先到」。",
      "内存屏障": "一条指令，要求屏障前的读写先完成、不得跨过屏障重排。volatile 写之前、volatile 读之后都会插入。",
      "happens-before": "Java 的可见性规则：A 在交接点（volatile 写、解锁、线程结束、Future 完成）之前做的事，B 在对应交接点（volatile 读、加锁、join、get）之后一定看得到。",
      "MESI": "硬件缓存一致性协议：一个核要写某个缓存行，其他核里这行的副本先作废。它让各核缓存一致，但管不到写缓冲区和寄存器。"
    },
    flows: [
      {
        name: "停止标志读不到（可见性）",
        group: "第一步：为什么看不到",
        hint: "出错过程",
        lanes: ["核0 · 线程A", "缓存 / 内存", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：A 想让 B 停下", text: "和 L09 不同：那里是两个线程同时改，这里是一个写、一个读。要做什么：主线程 A 想让后台线程 B 停下，B 跑 while (!stop) {}，A 过一会儿执行 stop = true。期望：B 看到 true 就退出循环。实际：B 可能永远停不下来，程序卡死。②–⑤ 看原因，⑥ 是修法" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 false", text: "线程 B 执行 while (!stop) {}，第一次读到 false。JIT 发现循环里没人改 stop，于是只读这一次，之后一直用寄存器里的 false" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 写 true", text: "线程 A 执行 stop = true；写入先进核 0 的写缓冲区。它在 L1d 之前，还不算进缓存，所以 MESI 也看不到，稍后才进 L1d" },
          { lane: 1, at: ["cache.l1d", "cache.l3"], label: "写入进 L1d", text: "写入落到 L1d 后 MESI 才开始起作用：让核 1 里这一行的旧副本作废。所以缓存是一致的，问题出在缓存前面（写缓冲区）和核里面（寄存器）" },
          { lane: 2, at: ["cpu.core2"], label: "B 只看寄存器", text: "A 的写入早已到了缓存，但 B 不再去缓存读 stop（所以这一步和缓存之间没有箭头），一直看自己寄存器里那份 false。B 并没有停，而是在原地空转，循环永不结束" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：给 stop 加 volatile", text: "这一步是修法，不是接着发生的事：回到 ② 之前，把 stop 声明为 volatile（private volatile boolean stop）。效果：写后插屏障，写缓冲先排空；读时必须真读、不许用寄存器缓存。下一个流程看加了以后怎么跑。或者读写两侧都在同一把锁里；submit→Future.get 的写法天然安全，因为 get 本身就是交接点" }
        ]
      },
      {
        name: "volatile 怎么让 B 停下",
        group: "第二步：加 volatile",
        hint: "修好后怎么跑",
        lanes: ["核0 · 线程A", "缓存 / 内存", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：stop 加了 volatile 再跑", text: "接上一个流程：B 只看寄存器，永远停不下来。这次给 stop 加上 volatile 再跑一遍。要做什么：同样的程序，只把声明改成 private volatile boolean stop。期望：A 写 true 后 B 很快退出。这次确实退出了。②–⑥ 看 volatile 改了哪两处" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 false", text: "B 第一轮读到 false，继续循环。因为 stop 是 volatile，JIT 不许把读挪出循环：改动一，读方每一轮都必须真的去读" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 每轮都读", text: "第二轮、第三轮……B 每次都伸手去缓存读，这根箭头一直都在。对比修之前：只有第一轮有箭头" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 写 true", text: "A 执行 stop = true。改动二，写方：volatile 写之后有一道屏障，写缓冲区必须先排空，这次写入马上进 L1d" },
          { lane: 1, at: ["cache.l1d", "cache.l3"], label: "写入进 L1d", text: "写入落到 L1d，MESI 让核 1 里这一行的旧副本作废，B 下次读会拿到新值" },
          { lane: 1, cross: 2, at: ["cpu.core2", "cache.l3"], label: "B 读到 true", text: "B 下一轮去读，拿到 true，退出循环。两处改动缺一不可：读方每轮真读（管 JIT），写方立刻排空（管写缓冲）" }
        ]
      },
      {
        name: "重排：先写的 data 后到",
        group: "第三步：顺序也可能变",
        hint: "同一个修法，还能管住先后顺序",
        lanes: ["核0 · 线程A", "缓存 / 内存", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：A 备好 data 再通知 B", text: "接上一个流程：volatile 让 B 读到了 stop 的新值。可如果要传的不止一个变量呢？要做什么：A 先写 data = 42，再写 ready = true；B 看到 ready 为 true 就去读 data。期望：B 读到 42。实际：B 可能读到 0。②–⑤ 看原因，⑥ 是修法" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 写两个值", text: "A 依次执行 data = 42、ready = true。这两条写互不依赖，单线程看先后无所谓，所以编译器或 CPU 可以调换它们" },
          { lane: 1, at: ["cache.l1d", "cache.l3"], label: "ready 先到", text: "结果 ready = true 先进了缓存，data = 42 还停在核 0 的写缓冲区里，或者被编译器排到了后面" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 ready", text: "B 读到 ready = true，以为数据准备好了" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读 data=0", text: "B 接着读 data，拿到的还是 0：ready 说准备好了，数据却还没到" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：给 ready 加 volatile", text: "这一步是修法，不是接着发生的事：把 ready 声明为 volatile。volatile 写之前的写（data = 42）不许挪到它后面；B 读到 ready = true 之后，A 在写 ready 之前做的所有事都看得到。这就是 happens-before：data 不用加 volatile，靠 ready 这个交接点捎带过去。解锁→加锁、Future.get 也是这样的交接点" }
        ]
      }
    ]
  },
  {
    id: "L09b",
    title: "线程成本：线程池与虚拟线程",
    highlight: ["cpu.pc", "cpu.reg", "cache.l1d", "cache.l2", "mem.dram", "io.timer", "irq.ctrl", "io.nic"],
    arrows: [
      ["cpu.reg",  "mem.dram", "切换：保存 / 装入上下文"],
      ["io.timer", "irq.ctrl", "时间片到"],
      ["io.nic",   "irq.ctrl", "网络响应到达"]
    ],
    notes: {
      "cpu.reg":   "一个核一刻只装一个线程的寄存器",
      "cache.l2":  "换上来的线程数据不在这里：缓存变冷",
      "mem.dram":  "平台线程栈约 1MB；虚拟线程栈放在堆上",
      "io.nic":    "调外部接口时大部分时间在等这里"
    },
    explain: "为什么学：线程开太多会拖垮机器，换成虚拟线程又可能把对方压垮。① 有成本：普通线程创建要进内核，切换后缓存变冷，所以用线程池反复用。② 开多大：一直在算就约等于核数，大部分在等可以更多，再看下游能承受多少。③ 虚拟线程：等待时让出线程，可以一个任务开一个，但限流要自己加 Semaphore。",
    terms: {
      "平台线程": "Java 传统的线程（new Thread、线程池里的线程），和 OS 线程一一对应，由内核调度。",
      "上下文切换": "内核把一个线程的 PC、寄存器存进内存，再把另一个线程的装进来（L05a）。要进内核态，单次是微秒级。",
      "缓存变冷": "新换上来的线程要用的数据不在这个核的 L1/L2 里，开头一段时间都在等内存。线程越多、切换越频繁，损耗越大。",
      "线程池": "预先建好固定数量的线程，反复从队列里取任务执行，避免每个任务都新建线程。",
      "虚拟线程": "JDK 21 正式提供的轻量线程，由 JVM 调度。阻塞时栈存回堆、让出载体线程，所以可以开几万个。",
      "载体线程": "真正在跑虚拟线程的 OS 线程，数量默认约等于核数。",
      "Semaphore": "计数信号量：最多允许 N 个线程同时通过。acquire 拿一个许可，用完在 finally 里 release。",
      "pinning": "虚拟线程卸不下来、一直占着载体线程。JDK 21–23 在 synchronized 块里阻塞会这样，JDK 24 起已修复；native/JNI 调用里阻塞仍会钉住。"
    },
    flows: [
      {
        name: "线程太多：一次切换要做什么",
        group: "第一步：线程的成本",
        hint: "为什么不是越多越快",
        steps: [
          { at: ["cpu.reg", "io.nic"], label: "场景：2000 个线程调接口", text: "要做什么：8 核机器开 2000 个平台线程同时调外部接口。期望：线程越多越快。实际：CPU 大量时间花在切换上，内存也被栈吃掉，吞吐反而下降。②–⑥ 看一次切换的开销，⑦ 是修法", side: "地基：Java 线程 = OS 线程" },
          { from: "io.timer", to: "irq.ctrl", label: "定时器到点", text: "线程 A 的时间片用完，定时器发中断（和 L05a 同一个过程）", side: "切换贵：进内核 + 缓存变冷" },
          { from: "irq.ctrl", to: "cpu.cu", label: "进内核", text: "CPU 停下 A，切到内核态，由调度器决定换谁上来", side: "切换贵：进内核 + 缓存变冷" },
          { from: "cpu.reg", to: "mem.dram", label: "保存 A 的上下文", text: "A 的 PC、寄存器存进内存里 A 的结构体", side: "切换贵：进内核 + 缓存变冷" },
          { from: "mem.dram", to: "cpu.reg", label: "装入 B 的上下文", text: "从 B 的结构体取出它上次的值装进寄存器，B 接着跑", side: "切换贵：进内核 + 缓存变冷" },
          { at: ["cache.l1d", "cache.l2"], label: "B 缓存未命中", text: "B 要的数据不在这个核的 L1/L2 里（刚才装的是 A 的数据），开头一段时间都在等内存。2000 个线程轮流上核，这一步反复发生", side: "切换贵：进内核 + 缓存变冷" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：线程池复用", text: "这一步是修法，不是接着发生的事：用固定数量的线程反复取任务。计算型任务约等于核数；等待型任务约等于 核数 ×（1 + 等待时间 / 计算时间），如 8 核、等 200ms、算 2ms，约 800。这是估算，实际以测量为准，还要看连接池和对方能承受多少并发", side: "线程池：少建、复用" }
        ]
      },
      {
        name: "虚拟线程阻塞时发生什么",
        group: "第三步：虚拟线程",
        hint: "等待时怎么不占线程",
        lanes: ["虚拟线程", "JVM 调度", "载体线程 C1"],
        steps: [
          { at: ["cpu.reg", "mem.dram"], label: "场景：每个任务一个虚拟线程", text: "要做什么：10000 个任务，每个开一个虚拟线程去调外部接口。期望：不用操心池大小。②–⑥ 看阻塞时载体线程怎么空出来，⑦ 是随之而来的新问题", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 0, cross: 2, from: "mem.dram", to: "cpu.reg", label: "V1 挂上 C1", text: "JVM 把虚拟线程 V1 挂到载体线程 C1 上。C1 是真正的 OS 线程，约等于核数那么多", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 2, from: "cpu.reg", to: "io.nic", label: "V1 发请求", text: "V1 调外部接口，要等网络响应。换成平台线程的话，C1 就这样干等着", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 1, cross: 0, from: "cpu.reg", to: "mem.dram", label: "V1 栈存回堆", text: "JDK 的 IO 方法发现当前是虚拟线程：把 V1 的栈帧拷到堆上，V1 挂起。全程在 JVM 里，不进内核，所以便宜", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 1, cross: 2, from: "mem.dram", to: "cpu.reg", label: "C1 改跑 V2", text: "C1 空出来，马上接着跑虚拟线程 V2。等待不再占用 OS 线程", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 1, from: "io.nic", to: "mem.dram", label: "V1 回队列", text: "对方返回，V1 被放回队列；某个空闲的载体线程把它的栈拷回来，从停下的地方继续", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { at: ["io.nic", "cpu.reg"], label: "修：Semaphore 限流", text: "这一步是修法，不是接着发生的事：用线程池时，池大小顺带限制了同时调外部接口的数量；换成虚拟线程，10000 个请求会同时打过去，触发对方的限流（429）或耗尽连接池。用 Semaphore(50)：acquire → 调用 → finally 里 release。另外，JDK 21–23 在 synchronized 里阻塞会钉住载体线程，用这些版本时改用 ReentrantLock", side: "限流没了：要加 Semaphore" }
        ]
      }
    ],
    side: {
      nodes: ["地基：Java 线程 = OS 线程", "创建贵：系统调用 + 约 1MB 栈", "切换贵：进内核 + 缓存变冷", "不能每个任务开一个线程", "线程池：少建、复用", "虚拟线程：阻塞时在 JVM 内卸下", "限流没了：要加 Semaphore"],
      edges: [
        ["地基：Java 线程 = OS 线程", "创建贵：系统调用 + 约 1MB 栈", "内核管"],
        ["地基：Java 线程 = OS 线程", "切换贵：进内核 + 缓存变冷", "内核调度"],
        ["创建贵：系统调用 + 约 1MB 栈", "不能每个任务开一个线程", "建不起"],
        ["切换贵：进内核 + 缓存变冷", "不能每个任务开一个线程", "切不起"],
        ["不能每个任务开一个线程", "线程池：少建、复用", "办法一"],
        ["不能每个任务开一个线程", "虚拟线程：阻塞时在 JVM 内卸下", "办法二：换个层次切换"],
        ["线程池：少建、复用", "限流没了：要加 Semaphore", "原本兼做限流"],
        ["虚拟线程：阻塞时在 JVM 内卸下", "限流没了：要加 Semaphore", "数量不再受限"]
      ],
      anchors: {
        "地基：Java 线程 = OS 线程": { name: "寄存器与 PC", ids: ["cpu.reg", "cpu.pc"] },
        "创建贵：系统调用 + 约 1MB 栈": { name: "栈在内存", ids: ["mem.dram"] },
        "切换贵：进内核 + 缓存变冷": { name: "寄存器与缓存", ids: ["cpu.reg", "cache.l1d", "cache.l2"] },
        "虚拟线程：阻塞时在 JVM 内卸下": { name: "栈存回堆", ids: ["mem.dram"] },
        "限流没了：要加 Semaphore": { name: "下游接口", ids: ["io.nic"] }
      }
    }
  },
  {
    id: "L02",
    title: "指令与取指-译码-执行",
    highlight: ["cpu.pc", "cpu.cu", "cpu.alu", "cpu.reg", "cache.l1i", "cache.l1d"],
    arrows: [
      ["cpu.pc",    "cache.l1i", "① 取指"],
      ["cache.l1i", "cpu.cu",    "② 送进 CU 译码"],
      ["cpu.cu",    "cpu.alu",   "③ 指挥执行"],
      ["cache.l1d", "cpu.reg",   "④ 读写"]
    ],
    notes: {
      "cpu.pc":    "下一条指令的地址",
      "cpu.cu":    "认出指令要干什么，指挥其他部件",
      "cpu.alu":   "只算寄存器里的值",
      "cpu.reg":   "十几个，ALU 的原料和结果都放这里",
      "cache.l1i": "指令也在内存里，走这条路取",
      "cache.l1d": "数据走这条路"
    },
    explain: "为什么学：看懂一行 Java 在 CPU 上变成什么，才知道哪里会被插队。① 一个圈：CPU 按 PC 取一条指令，看懂它，执行，PC 再指向下一条。② count++ 是三步：计算只能在寄存器里做，所以要先读、再加、再写回，中间有缝。③ 跳转：直接改 PC 就能换地方执行，循环、if、方法调用都靠它。",
    terms: {
      "机器指令": "CPU 能直接执行的最小命令，本身是一串字节。每条只做一件小事：读内存、写内存、算一次、比较、跳转。",
      "指令集": "一种 CPU 认得的全部指令及编码，如 x86-64、ARM。同一份 Java 字节码，JIT 在不同机器上翻译成不同指令集的机器码（L10 详讲）。",
      "取指-译码-执行": "CPU 唯一的工作循环：按 PC 取指令，CU 认出它要干什么，交给 ALU 或访存部件执行，PC 指向下一条。现代 CPU 用流水线让多条指令重叠进行，单线程看结果和一条条执行一样（多核下能看出差别，见 L09 的重排）。",
      "PC": "程序计数器，存下一条要执行的指令的地址，x86-64 叫 RIP。CPU 永远按它取下一条。",
      "标志寄存器": "记录上一次运算的特征：结果是否为零、是否为负、是否溢出。条件跳转看它决定跳不跳。",
      "lock 前缀": "x86 指令前加 lock，执行期间独占这条缓存行，别的核插不进来。单条指令本身只保证不会被中断从中间切开，不保证多核下原子。"
    },
    flows: [
      {
        name: "count++ 在 CPU 上怎么跑",
        group: "第二步：count++ 是三条指令",
        hint: "一条指令走一圈，再看三条之间的缝",
        steps: [
          { at: ["cpu.pc", "cpu.cu", "cpu.alu"], label: "场景：执行 count++", text: "要看什么过程：Java 的 count++ 经 JIT 编译成机器指令放在内存里，CPU 一条条执行。按 CSAPP 第 12 章的写法拆成三条：load 读、add 加、store 写。②–⑤ 看第一条指令怎么走完一圈，⑥⑦ 看后两条，⑧ 回到并发" },
          { from: "cpu.pc", to: "cache.l1i", label: "PC 给出地址", text: "PC 里存着下一条指令的地址，CPU 按这个地址去 L1i 取指令。指令和数据一样存在内存里，只是走指令缓存这条路" },
          { from: "cache.l1i", to: "cpu.cu", label: "取到 load", text: "load 指令的几个字节送进 CU。同时 PC 加上这条指令的长度，指向紧挨着的下一条" },
          { at: ["cpu.cu"], label: "CU 译码 load", text: "CU 认出这是「把内存里 count 的值读进寄存器」。用哪个寄存器、读哪个地址，都编码在指令里" },
          { from: "cache.l1d", to: "cpu.reg", label: "load count=5", text: "执行：按地址从 L1d 读出 5，放进寄存器。地址要先经 MMU 翻译（L06 详讲）；L1d 没命中就逐级往下找（L04）" },
          { from: "cpu.reg", to: "cpu.alu", label: "add 5→6", text: "第二条 add 同样先取指、译码（这里省略）。执行时 ALU 拿寄存器里的 5 加 1，结果 6 写回寄存器。ALU 只算寄存器里的值，所以内存里的 count 仍是 5" },
          { from: "cpu.reg", to: "cache.l1d", label: "store 6", text: "第三条 store 把寄存器里的 6 写回 count 的地址。到这一步，内存里的 count 才变成 6" },
          { at: ["io.timer", "cpu.core2"], label: "两条之间可插队", text: "三条指令之间有两道缝。定时器中断只在指令之间生效，可以在缝里切走线程（L05a）；另一个核可以在缝里读写同一个 count（L09）。这就是丢失更新的来源。x86 也可能把 count++ 编成一条 add [mem]，但硬件内部仍是读、加、写三步，多核下照样能被插入；加了 lock 前缀才独占缓存行，CAS（lock cmpxchg）就是这样做的" }
        ]
      },
      {
        name: "循环：跳转就是改写 PC",
        group: "第三步：循环和 if",
        hint: "PC 不只会往下走",
        steps: [
          { at: ["cpu.pc", "cpu.cu"], label: "场景：for 循环回到开头", text: "接上一个流程：那里 PC 每次都指向紧挨着的下一条。可循环要回头，if 要跳过一段。要看什么过程：for (i = 0; i < 3; i++) 编译后，循环末尾是一条比较 cmp 加一条条件跳转 jl。②–⑥ 看 CPU 怎么回到循环开头，⑦ 推广到方法调用和异常" },
          { from: "cpu.pc", to: "cache.l1i", label: "PC 取 cmp", text: "PC 指向 cmp，按地址从 L1i 取指，送进 CU 译码" },
          { from: "cpu.reg", to: "cpu.alu", label: "ALU 比 i 和 3", text: "执行 cmp：ALU 算 i − 3，结果不保存，只把「是否小于」记进标志寄存器（它也在寄存器组里）" },
          { from: "cache.l1i", to: "cpu.cu", label: "取到 jl", text: "PC 已指向下一条 jl，取进 CU 译码：意思是「上一次比较是小于，就跳到循环开头」" },
          { from: "cpu.cu", to: "cpu.pc", label: "CU 改写 PC", text: "标志显示 i < 3，CU 把循环开头的地址写进 PC。跳转指令做的全部事情就是这一件" },
          { at: ["cpu.pc", "cache.l1i"], label: "按新 PC 取指", text: "下一次取指按新的 PC，取到的是循环体第一条指令，循环又跑一遍。等 i 到 3，标志变了，jl 不改 PC，PC 照常往下，走出循环" },
          { at: ["irq.ctrl", "cpu.pc"], label: "谁都能改 PC", text: "推广：if/else 是条件跳转；方法调用 call 先把返回地址压栈再改 PC，return 从栈里取回地址写进 PC；中断和异常是硬件强行改 PC（L05a）。CPU 自己永远只做一件事：按 PC 取下一条" }
        ]
      }
    ]
  },
  {
    id: "L01",
    title: "数据表示：整数溢出与浮点误差",
    highlight: ["cpu.reg", "cpu.alu", "cache.l1d", "mem.dram"],
    arrows: [
      ["cache.l1d", "cpu.reg", "① 读"],
      ["cpu.reg", "cpu.alu", "② 算"]
    ],
    notes: {
      "cpu.reg": "只有 0 和 1，没有「类型」",
      "cpu.alu": "位数固定，装不下就丢",
      "mem.dram": "int 占 4 字节，double 占 8 字节"
    },
    explain: "为什么学：金额差一分钱、数量突然变负，都是数的存法造成的。① 装不下：int 只有 32 个格子，最大值加 1 会绕回成最小的负数，而且不报错；可能很大就用 long，要报错用 addExact。② 存不准：0.1 换成二进制写不完，存进 double 就是近似值；金额用 BigDecimal，并从字符串构造。",
    terms: {
      "补码": "有符号整数的存法：最高位的权重是负的（int 是 −2³¹），其余位照常。好处是加法器不用区分正负，同一套电路都能算。",
      "溢出": "结果超出位数能表示的范围，多出来的高位被丢掉。Java 的 int 溢出不报错，直接绕回。",
      "IEEE 754": "浮点数标准：符号 + 指数 + 尾数，相当于二进制的科学记数法。double 的有效位是 53 位，约 15～17 位十进制。",
      "BigDecimal": "Java 的十进制精确小数：一个大整数加一个小数点位置，由软件计算，比 double 慢，但十进制小数存得准。Oracle 的 NUMBER 也是十进制存法。"
    },
    flows: [
      {
        name: "int 最大值加 1 变负数",
        group: "第一步：装不下，会绕回",
        hint: "溢出时硬件不报错",
        steps: [
          { at: ["cpu.reg", "cpu.alu"], label: "场景：2147483647 + 1", text: "要做什么：累计数量的 int 变量已经到了最大值，再加 1。期望：2147483648。实际：−2147483648，而且没有任何异常。②–⑤ 看原因，⑥ 是修法" },
          { from: "cache.l1d", to: "cpu.reg", label: "读到 0111…1", text: "最大的 int 是 0 后面跟 31 个 1。最高位是 0，所以是正数" },
          { from: "cpu.reg", to: "cpu.alu", label: "ALU 加 1", text: "ALU 按位相加，一路进位到最高位，得到 1000…0。它只管算位，不知道这个数代表什么" },
          { at: ["cpu.alu"], label: "只留 32 位", text: "int 加法只保留 32 位结果。标志寄存器里记下了「溢出」，但 Java 编译出的代码不去看它，所以没有报错" },
          { from: "cpu.alu", to: "cpu.reg", label: "读成负数", text: "补码规定最高位的权重是 −2³¹，所以 1000…0 被解释成 −2147483648。位没有错，是这 32 位装不下正确答案" },
          { at: ["cpu.reg", "cpu.alu"], label: "修：long 或 addExact", text: "这一步是修法，不是接着发生的事。范围可能超 21 亿就用 long；必须发现溢出时用 Math.addExact，它会检查溢出并抛 ArithmeticException" }
        ]
      },
      {
        name: "0.1 + 0.2 不等于 0.3",
        group: "第二步：0.1 存不准",
        hint: "误差在存的时候就有了",
        steps: [
          { at: ["cpu.reg", "cpu.alu"], label: "场景：0.1 + 0.2", text: "接上一个流程：那里是数太大装不下，这里是小数写不尽。要做什么：用 double 算 0.1 + 0.2。期望：0.3。实际：0.30000000000000004。②–⑤ 看原因，⑥ 是修法" },
          { at: ["mem.dram"], label: "0.1 已是近似值", text: "0.1 写成二进制是无限循环小数，就像 1/3 写成十进制。double 只留 53 位有效位，所以还没开始算，存进去的已经是 0.1000000000000000055…" },
          { from: "cache.l1d", to: "cpu.reg", label: "读进两个近似值", text: "两个近似值读进寄存器。浮点数用的是另一组寄存器和运算单元，底图没有单独画，这里用寄存器组和 ALU 代表" },
          { from: "cpu.reg", to: "cpu.alu", label: "对齐后相加", text: "像科学记数法一样先对齐指数，再加尾数" },
          { from: "cpu.alu", to: "cpu.reg", label: "再舍入一次", text: "和也要收回 53 位，又舍入一次。最后落在比 0.3 大一点点的那个 double 上，打印出来就露馅了" },
          { at: ["cpu.reg", "mem.dram"], label: "修：BigDecimal 用字符串", text: "这一步是修法，不是接着发生的事。金额用 new BigDecimal(\"0.1\")，不要写 new BigDecimal(0.1)，后者会把误差原样抄进来。比较大小用 compareTo，因为 equals 认为 1.0 和 1.00 不同" }
        ]
      }
    ]
  },
  {
    id: "L03",
    title: "编译、链接与加载",
    view: "mem",
    highlight: ["io.ssd", "vm.text", "vm.data", "vm.mmap", "vm.stack", "cpu.pc", "pm.pagetable"],
    arrows: [
      ["io.ssd", "vm.text", "代码段来自文件"],
      ["io.ssd", "vm.mmap", "共享库来自文件"]
    ],
    notes: {
      "io.ssd": "可执行文件：指令 + 数据 + 入口地址",
      "vm.data": "全局变量，地址链接时排好",
      "cpu.pc": "第一个值由内核填"
    },
    explain: "为什么学：找不到符号、缺 so、NoSuchMethodError，都是「名字没对上地址」。① 换地址：编译器一次只看一个文件，别的文件里的名字先空着，链接时再填上。② 变成进程：内核只登记哪段文件对应哪段地址，用到才读，最后把起始地址写进 PC。③ 共享库：地址留到运行时才对，Java 也是这样，所以运行时才报错。",
    terms: {
      "目标文件": "编译单个源文件的结果（.o）。已经是机器指令，但跨文件的地址还空着。",
      "符号": "函数名、全局变量名。目标文件里的符号表记着「我有哪些」和「我缺哪些」。",
      "重定位": "链接器把留空的地址填上的动作。",
      "ELF": "Linux 可执行文件的格式。文件头写着入口地址，以及哪一段映射到哪个虚拟地址。",
      "动态链接": "共享库（.so）不拷进程序，运行时才映射进来、再对上地址。好处是多个程序共用一份代码。"
    },
    flows: [
      {
        name: "exec：文件变成进程",
        group: "第二步：文件变成进程",
        hint: "接上 L05b 的 exec 那一步",
        steps: [
          { at: ["io.ssd", "cpu.pc"], label: "场景：exec 一个程序", text: "L05b 里 exec 只用了一步：丢掉旧地址空间，换成新程序。要看什么过程：磁盘上的一个文件，怎么变成 CPU 正在跑的指令。②–⑧ 逐步拆开" },
          { from: "io.ssd", to: "pm.kernel", label: "内核读文件头", text: "内核先读 ELF 头：入口地址是多少，哪一段是代码，哪一段是数据，各放到哪个虚拟地址" },
          { from: "pm.kernel", to: "pm.pagetable", label: "内核登记映射", text: "内核记下「代码段对应文件的这一段」「数据段对应那一段」，换上新的页表。注意这时没有把程序内容读进内存，所以几百 MB 的程序也能立刻启动" },
          { from: "pm.kernel", to: "vm.stack", label: "内核放好参数", text: "建一个新栈，把命令行参数和环境变量放上去。main 的 args 就来自这里" },
          { from: "pm.kernel", to: "vm.mmap", label: "映射动态链接器", text: "文件头里写着要用哪个动态链接器（ld-linux），内核把它也映射进来" },
          { from: "pm.kernel", to: "cpu.pc", label: "内核写 PC", text: "动态链接的程序，PC 先指向动态链接器；静态的直接指向程序入口。「PC 的第一个值从哪来」，答案就是这一步" },
          { from: "vm.mmap", to: "cpu.pc", label: "装好库再跳入口", text: "动态链接器在用户态运行：映射 libc 等共享库，对上地址，然后跳到程序入口 _start，由它调用 main" },
          { from: "io.ssd", to: "pm.atext", label: "用到才读代码页", text: "CPU 去取 main 的第一条指令，发现这一页不在内存，触发缺页，内核这时才把它从磁盘读进来（L06 详讲）。没执行到的代码可能一直不读" }
        ]
      },
      {
        name: "调用共享库里的函数",
        group: "第三步：共用的库",
        hint: "运行时才知道地址，怎么调",
        steps: [
          { at: ["vm.text", "vm.mmap"], label: "场景：程序调用 printf", text: "接上一个流程：libc 映射到哪个地址，每次运行都可能不同。要看什么过程：代码段是只读的，链接时又不知道 printf 在哪，那 call 该跳到哪里" },
          { from: "vm.text", to: "vm.data", label: "代码先查地址表", text: "编译出来的代码不直接写死地址，而是去数据区的一张表（GOT）里取。多查一次表，代码段就能保持只读、多进程共用" },
          { from: "vm.mmap", to: "vm.data", label: "链接器填地址", text: "动态链接器按名字在 libc 里找到 printf，把真实地址写进表里。可以在启动时全部填好，也可以第一次调用时才填，由编译选项决定" },
          { from: "vm.data", to: "cpu.pc", label: "PC 跳进 libc", text: "从表里取出地址写进 PC，开始执行 printf。调用方法就是改写 PC（L02）" },
          { at: ["vm.data", "vm.mmap"], label: "对不上就报错", text: "如果按名字找不到，程序起不来或调用时失败。Java 里的 NoSuchMethodError 是同一类问题：编译时用的 jar 有这个方法，运行时加载的 jar 没有" }
        ]
      }
    ]
  },
  {
    id: "L06",
    title: "虚拟内存：地址翻译与缺页",
    view: "mem",
    highlight: ["cpu.tlb", "cpu.mmu", "pm.pagetable", "vm.heap", "pm.aheap"],
    arrows: [
      ["cpu.mmu", "cpu.tlb", "① 先查"],
      ["cpu.mmu", "pm.pagetable", "② 没有再查页表"],
      ["vm.heap", "pm.aheap", "同一页的两个地址"]
    ],
    notes: {
      "cpu.tlb": "最近用过的翻译结果",
      "cpu.mmu": "每次读写内存都经过它",
      "pm.pagetable": "虚拟页 → 物理页框"
    },
    explain: "为什么学：-Xmx 设了 2G 为什么没占 2G，进程为什么突然被杀，答案都在这里。① 假地址：程序用的是虚拟地址，查自己的页表换成物理地址，所以进程互不影响。② 用到再填：表里先空着，第一次用到才由内核分配内存，这叫缺页。③ 查表太慢：用 TLB 记住最近查过的结果。④ 写时复制：fork 只复制页表，谁写才复制哪一页。",
    terms: {
      "页 / 页框": "虚拟内存按 4KB 切成页，物理内存按 4KB 切成页框。页表记录哪一页放在哪个页框。",
      "页表": "每个进程一份，放在 DRAM 里，由内核填写、MMU 读取。x86-64 是四级，像多级目录，没用到的部分不用建。",
      "缺页": "要访问的页在页表里无效或权限不够，CPU 触发故障进内核。内核补好后，重新执行刚才那条指令，程序毫无察觉。",
      "RSS 与 VSZ": "VSZ 是登记过的虚拟内存大小，RSS 是真正占用的物理内存。看内存够不够要看 RSS。",
      "写时复制": "fork 后父子共用同一批物理页，都标成只读；谁先写，内核就给谁单独复制那一页。",
      "段错误": "访问的地址根本没登记过，内核补不了，就给进程发 SIGSEGV。"
    },
    flows: [
      {
        name: "第一次写一页：缺页",
        group: "第二步：用到再填",
        hint: "为什么 -Xmx2g 不等于占 2G",
        steps: [
          { at: ["vm.heap", "pm.pagetable"], label: "场景：第一次写新的页", text: "要看什么过程：JVM 向内核要了 2G 堆，内核只登记了范围，没给物理内存。现在第一次往其中一页写数据" },
          { from: "cpu.mmu", to: "pm.pagetable", label: "页表项是空的", text: "CPU 里的 MMU 负责查页表。它发现这一页对应的格子是空的" },
          { from: "cpu.mmu", to: "pm.kernel", label: "触发缺页故障", text: "CPU 停下这条指令，进内核（L05a 讲的「故障」）。PC 保存的就是这条指令的地址" },
          { from: "pm.kernel", to: "pm.aheap", label: "内核给一个页框", text: "内核先查登记表：这个地址在堆的范围内，合法。于是找一个空闲页框，清零后分给它。如果不合法，就发 SIGSEGV" },
          { from: "pm.kernel", to: "pm.pagetable", label: "内核填页表项", text: "写上「这一页 → 那个页框，可读可写」" },
          { at: ["cpu.pc"], label: "重新执行原指令", text: "返回用户态，PC 还指着刚才那条写指令，再来一遍。程序不知道自己停过" },
          { from: "cpu.mmu", to: "pm.aheap", label: "这次写成功", text: "RSS 增加 4KB。所以物理内存是一页一页用出来的，不是申请时给的" },
          { from: "io.ssd", to: "pm.atext", label: "文件页要读磁盘", text: "补充：如果缺的是代码或 mmap 的文件，内核还要先从磁盘读。这种叫主缺页，慢得多；前面那种不读磁盘的叫次缺页" }
        ]
      },
      {
        name: "一次读内存的地址翻译",
        group: "第三步：查表太慢怎么办",
        hint: "正常情况，全由硬件完成",
        steps: [
          { at: ["vm.heap", "pm.aheap"], label: "场景：读 order.count", text: "接上一个流程：这一页的格子已经填好了。要看什么过程：读 count 时，虚拟地址怎么换成物理地址，TLB 在哪里省时间。先看 TLB 里没有的情况" },
          { from: "cpu.reg", to: "cpu.mmu", label: "交出虚拟地址", text: "地址分两截：高位是第几页，低 12 位是页内第几个字节（4KB = 2¹²）。只有页号需要翻译，页内位置不变" },
          { from: "cpu.mmu", to: "cpu.tlb", label: "MMU 查 TLB", text: "TLB 存着最近用过的「页号 → 页框号」。这次没有，叫 TLB 未命中" },
          { from: "cpu.mmu", to: "pm.pagetable", label: "MMU 查页表", text: "页表在 DRAM 里，MMU 自己去查，x86-64 最多要读四次内存。这一步是硬件做的，不进内核" },
          { from: "pm.pagetable", to: "cpu.tlb", label: "结果存进 TLB", text: "下次再访问这一页就不用查页表。一项管 4KB，所以连续访问一整页只需要查一次" },
          { from: "cpu.mmu", to: "pm.aheap", label: "用物理地址去读", text: "页框号拼上原来的低 12 位，就是物理地址，再按 L04 的路线查缓存、查内存" },
          { from: "pm.aheap", to: "cpu.reg", label: "数据进寄存器", text: "程序只看到「读到了 count」，中间的翻译完全不可见。TLB 命中时，③ 之后直接到 ⑥" }
        ]
      },
      {
        name: "fork 的写时复制",
        group: "第四步：fork 为什么快",
        hint: "fork 大进程也很快的原因",
        steps: [
          { at: ["pm.aheap", "pm.pagetable"], label: "场景：A fork 出 B", text: "和缺页同一个思路：先不做，用到再做。要看什么过程：A 占了几个 G，fork 出子进程 B 却很快返回，因为数据根本没复制。这里 A 是父进程，B 是子进程" },
          { from: "pm.kernel", to: "pm.pagetable", label: "只复制页表", text: "B 的页表照抄 A 的，两边指向同一批物理页，并且都改成只读" },
          { at: ["pm.aheap"], label: "两边共用一页", text: "只读不写时，A 和 B 一直共用。如果 B 马上 exec，这些页一页都不用复制" },
          { from: "cpu.mmu", to: "pm.kernel", label: "B 写，触发故障", text: "B 往这一页写，页表写着只读，触发故障进内核。内核一查，这是写时复制，不是真的越权" },
          { from: "pm.aheap", to: "pm.bpage", label: "内核复制这一页", text: "只复制这 4KB，其他页继续共用" },
          { from: "pm.kernel", to: "pm.pagetable", label: "改 B 的页表", text: "B 的这一页改指向新页框，可写。重新执行后写成功。同一个虚拟地址，A 和 B 从此看到不同的值" }
        ]
      }
    ]
  },
  {
    id: "L07",
    title: "系统 I/O 与文件",
    highlight: ["cpu.cu", "mem.dram", "io.dma", "io.ssd", "irq.ctrl", "io.bus", "io.bridge", "bus.sys"],
    arrows: [
      ["io.ssd", "irq.ctrl", "③ 完成后发中断"]
    ],
    notes: {
      "cpu.cu": "① 系统调用进内核",
      "mem.dram": "页缓存在这里：文件内容的内存副本",
      "io.dma": "② 搬数据，不占 CPU",
      "bus.sys": "数据从 I/O 区到内存走这条路"
    },
    explain: "为什么学：写文件慢、断电丢数据、读第二遍变快，都因为中间隔着一层内存，叫页缓存。① 读：页缓存里有就直接给，没有才读磁盘，等的时候线程让出 CPU，由 DMA 搬数据。② 写：到页缓存就返回，断电会丢；不能丢的要 fsync。③ 小块写要先攒一批，减少进内核的次数。",
    terms: {
      "文件描述符": "进程里的一个小整数，指向内核里打开的文件。0、1、2 是标准输入、输出、错误。socket 也是一个文件描述符。",
      "页缓存": "内核用空闲内存存的文件内容。读过的、写过的都在里面，内存紧张时可以回收，所以 free 命令里 buff/cache 很大是正常的。",
      "DMA": "由设备直接读写内存，CPU 只下命令、收中断。现代 PCIe 设备（NVMe、网卡）自带 DMA 引擎，底图把它单独画成一个框。",
      "脏页": "页缓存里已修改、还没写回磁盘的页。内核稍后统一写回。",
      "fsync": "要求把某个文件的脏页写到磁盘后才返回。Java 里是 FileChannel.force(true)。"
    },
    flows: [
      {
        name: "read：第一次读一个文件",
        group: "第一步：读，先看页缓存",
        hint: "线程等的时候，CPU 在干别的",
        steps: [
          { at: ["cpu.cu", "io.ssd"], label: "场景：读 Main.class", text: "要看什么过程：Java 调用 read 读一个从没读过的文件，数据怎么从 SSD 到程序手里，CPU 在这期间做什么。②–⑨ 是第一次读，⑩ 是第二次" },
          { at: ["cpu.cu", "cpu.pc"], label: "read 进内核", text: "用户态不能碰硬件，只能发系统调用（L05a 的陷阱）。参数是文件描述符、放到哪、读多少" },
          { from: "cpu.cu", to: "mem.dram", label: "内核查页缓存", text: "先看内存里有没有这个文件的副本。第一次读，没有" },
          { from: "cpu.cu", to: "io.ssd", label: "内核命令 SSD", text: "内核告诉 SSD：读这几块，放到内存的这个位置。下完命令就不管了" },
          { from: "cpu.reg", to: "mem.dram", label: "线程下核", text: "线程标成等待，保存上下文，CPU 去跑别的线程。所以等 I/O 的线程不耗 CPU" },
          { from: "io.ssd", to: "io.dma", label: "SSD 交出数据", text: "SSD 读好数据，交给 DMA 搬运" },
          { from: "io.dma", to: "mem.dram", label: "DMA 写进页缓存", text: "经 I/O 总线、I/O 桥、系统总线直接写进内存，数据不经过 CPU 的寄存器" },
          { from: "io.ssd", to: "irq.ctrl", label: "SSD 发中断", text: "搬完了，通知 CPU。内核处理中断，把线程标成可以运行" },
          { from: "mem.dram", to: "cpu.reg", label: "拷给程序", text: "线程重新上核，内核把数据从页缓存复制到程序的缓冲区，read 返回字节数" },
          { from: "cpu.cu", to: "mem.dram", label: "第二次读直接命中", text: "再读同一个文件，③ 就找到了，跳过 ④–⑧。实验里 500MB 的文件，第二遍快了 3 倍多" }
        ]
      },
      {
        name: "write 返回了，断电还是丢",
        group: "第二步：写，到缓存就返回",
        hint: "为什么需要 fsync",
        steps: [
          { at: ["cpu.cu", "mem.dram"], label: "场景：写完就断电", text: "接上一个流程：读有页缓存，写也先进页缓存。要做什么：程序 write 一条订单记录，返回成功，紧接着机器断电。期望：重启后记录还在。实际：可能没了。②–⑤ 看原因，⑥ 是修法" },
          { from: "cpu.reg", to: "mem.dram", label: "拷进页缓存", text: "内核把数据复制进页缓存，标成脏页" },
          { at: ["cpu.cu"], label: "write 返回成功", text: "到这里 write 就返回了。它的意思是「内核收下了」，不是「写到盘上了」。所以才这么快" },
          { at: ["mem.dram"], label: "此刻断电就丢", text: "脏页只在内存里。只是程序崩溃的话不会丢，因为页缓存是内核的；整机断电或内核崩溃才会丢" },
          { from: "mem.dram", to: "io.ssd", label: "稍后才写回", text: "内核过一阵（通常几秒到几十秒）才把脏页交给 DMA 写到 SSD" },
          { at: ["mem.dram", "io.ssd"], label: "修：fsync", text: "这一步是修法，不是接着发生的事。在 ③ 之后调用 fsync（Java 的 FileChannel.force），等数据真正落盘才返回，代价是慢得多。Oracle 提交时等 redo 日志落盘，就是同一个道理" }
        ]
      }
    ]
  },
  {
    id: "L08",
    title: "网络：一次接口调用的全程",
    highlight: ["cpu.cu", "mem.dram", "io.nic", "io.bus", "io.bridge", "bus.sys", "irq.ctrl"],
    arrows: [
      ["io.nic", "irq.ctrl", "包到了：中断"]
    ],
    notes: {
      "io.nic": "收发数据包，自己读写内存",
      "mem.dram": "每个 socket 一个发送缓冲、一个接收缓冲",
      "cpu.cu": "内核里的 TCP/IP 代码在这里跑"
    },
    explain: "为什么学：接口超时、重试出重复订单、数据粘在一起，都因为对方在另一台机器上。① 发送：send 返回只说明交给了自己的内核，收到响应才算数。② 等待：不设超时，线程会一直等，拖垮整个服务。③ 重试：超时等于不知道，重试要靠幂等。④ 边界：TCP 不保留一条条消息，要由上层协议说明长度。",
    terms: {
      "socket": "内核里一条连接的端点，对程序来说就是一个文件描述符，用 read / write 收发。",
      "TCP": "把会丢、会乱的包变成可靠、有序的字节流。丢了重传，乱了重排。它只保证字节顺序，不保留每次 write 的边界。",
      "TLS": "HTTPS 的加密层，在 TCP 之上、HTTP 之下。Java 里加解密在用户态做，内核只看到密文。",
      "连接池": "把建好的连接留着重复用，省掉 TCP 和 TLS 握手的几次往返。",
      "幂等": "同一个请求做一次和做多次，结果一样。常见做法是带一个业务唯一键，对方发现重复就不再处理。"
    },
    flows: [
      {
        name: "发送：请求怎么出去",
        group: "第一步：发出去不等于收到",
        hint: "从 Java 到网线",
        steps: [
          { at: ["cpu.reg", "io.nic"], label: "场景：POST 一张订单", text: "要看什么过程：RestTemplate 把一张订单发给外部订单系统，连接已经建好。数据在自己这台机器里经过哪些地方，send 在哪一步返回" },
          { at: ["cpu.reg", "cpu.alu"], label: "Java 组好请求", text: "用户态：对象转成 JSON，拼上 HTTP 头，再由 TLS 加密。到这里还没碰到网络" },
          { from: "cpu.reg", to: "mem.dram", label: "拷进发送缓冲", text: "系统调用进内核，把字节复制到这个 socket 的发送缓冲。send 到这里就可以返回了，和 L07 的 write 进页缓存是一回事" },
          { at: ["cpu.cu"], label: "内核切包加头", text: "TCP 把字节切成段，加上序号和端口；IP 层再加上双方地址。没收到确认之前，发送缓冲里的数据留着，以备重传" },
          { from: "cpu.cu", to: "io.nic", label: "内核通知网卡", text: "告诉网卡：包在内存的这个位置，去取" },
          { from: "mem.dram", to: "io.nic", label: "网卡自己取包", text: "网卡用 DMA 把包读走，发到网线上。CPU 不参与搬运" },
          { at: ["io.nic", "mem.dram"], label: "对方确认才删", text: "收到对方的 ACK，发送缓冲才腾出来。ACK 也只说明对方内核收到了，对方程序有没有处理，要看 HTTP 响应" }
        ]
      },
      {
        name: "接收：线程怎么等到响应",
        group: "第二步：等响应要有期限",
        hint: "为什么必须设超时",
        steps: [
          { at: ["cpu.reg", "io.nic"], label: "场景：等对方的响应", text: "接上一个流程：请求发出去了，线程调用 read 等响应。期望：几百毫秒后拿到结果。实际：如果响应丢了、对方卡住，线程可能永远等下去。②–⑥ 是正常过程，⑦ 是响应没来的情况，⑧ 是修法" },
          { from: "cpu.reg", to: "mem.dram", label: "缓冲空，线程下核", text: "接收缓冲里没有数据，线程保存上下文、让出 CPU。线程池里的这个线程就这么占着" },
          { from: "io.nic", to: "mem.dram", label: "网卡写进内存", text: "响应包到了，网卡用 DMA 直接写进内核预先准备好的缓冲区" },
          { from: "io.nic", to: "irq.ctrl", label: "网卡发中断", text: "通知 CPU 有包到了。流量大时内核会改成一次处理一批，免得中断太多" },
          { from: "irq.ctrl", to: "cpu.cu", label: "内核拆包排队", text: "检查、排序、拼成连续的字节，按端口找到对应的 socket，放进它的接收缓冲，再把等待的线程标成可运行" },
          { from: "mem.dram", to: "cpu.reg", label: "read 拿到字节", text: "线程重新上核，把字节复制到用户态，解密、解析 HTTP。一次 read 拿到的可能是半个响应，也可能多次 write 的内容粘在一起，要按 HTTP 的长度字段切分" },
          { at: ["mem.dram"], label: "包不来就一直等", text: "如果响应一直不来，⑥ 就不会发生。TCP 不会主动告诉你对方已经没了，很多 Java 客户端默认的读超时是无限" },
          { at: ["cpu.reg", "io.nic"], label: "修：超时 + 幂等", text: "这一步是修法，不是接着发生的事。连接超时、读超时都要显式设置。但读超时只说明「没等到」，订单可能已经建了，所以重试前要带业务唯一键，让对方能认出重复" }
        ]
      }
    ]
  },
  {
    id: "L10",
    title: "JVM 映射：Java 代码落在哪里",
    view: "mem",
    highlight: ["vm.stack", "vm.heap", "vm.mmap", "cpu.pc", "cpu.reg"],
    arrows: [
      ["vm.stack", "vm.heap", "引用 = 一个地址"],
      ["vm.mmap", "cpu.pc", "执行 JIT 代码"]
    ],
    notes: {
      "vm.stack": "局部变量、返回地址",
      "vm.heap": "new 出来的都在这里，多线程共享",
      "vm.mmap": "类信息、JIT 机器码、libjvm.so"
    },
    explain: "为什么学：OOM、启动慢、GC 停顿，要知道 Java 的每样东西在机器上是什么。① 放在哪：变量在栈上，对象在堆里，变量只存对象的地址。② 启动慢：CPU 不认识字节码，JVM 先解释着跑，跑得多的再由 JIT 编译。③ 停顿：GC 从栈出发找有用的对象，搬家时地址会变，所以要停下线程。",
    terms: {
      "字节码": "javac 的输出，给 JVM 看的指令，和 CPU 型号无关。CPU 不能直接执行。",
      "JIT": "运行时编译器。HotSpot 先用 C1 快速编译，跑得更多再用 C2 深度优化。",
      "元空间": "存类的结构、方法字节码等。在堆外，用本机内存，-Xmx 管不到它。",
      "TLAB": "每个线程在堆里预先划走的一小块，分配对象只需挪一下指针，不用加锁。",
      "安全点": "线程可以安全停下来的位置。GC 要搬对象时，先让所有 Java 线程停在安全点。",
      "GC 根": "一定还在用的引用：各线程栈上的局部变量、静态变量等。从根出发到不了的对象就是垃圾。"
    },
    flows: [
      {
        name: "new Order() 发生了什么",
        group: "第一步：东西放在哪",
        hint: "一行代码涉及三块内存",
        steps: [
          { at: ["vm.stack", "vm.heap"], label: "场景：Order o = new Order()", text: "要看什么过程：这一行执行完，内存里多了什么，分别在哪一块" },
          { from: "vm.mmap", to: "cpu.reg", label: "查类信息", text: "从元空间得知 Order 对象占多少字节。第一次用到这个类时，要先加载 Order.class" },
          { from: "cpu.reg", to: "vm.heap", label: "堆上划一块", text: "在本线程的 TLAB 里把指针往后挪，就分到了空间，然后清零、写对象头、执行构造方法。如果这一页第一次用，会触发 L06 的缺页" },
          { from: "cpu.reg", to: "vm.stack", label: "地址存进 o", text: "o 是局部变量，在这个线程的栈帧里（JIT 之后常常只放在寄存器里）。它存的只是对象的地址" },
          { at: ["vm.heap"], label: "其他线程也能碰", text: "栈是线程私有的，堆是共享的。把 o 交给别的线程，两边改的就是同一个对象，L09 的问题就来了" },
          { at: ["vm.stack", "vm.heap"], label: "方法返回，o 消失", text: "栈帧弹出，o 没了。对象还在堆上，如果没有别的引用指向它，就成了垃圾，等 GC 处理" }
        ]
      },
      {
        name: "字节码怎么变成机器码",
        group: "第二步：为什么刚启动慢",
        hint: "为什么刚启动时慢",
        steps: [
          { at: ["vm.mmap", "cpu.pc"], label: "场景：sum() 被调很多次", text: "CPU 只认机器指令，.class 里却是字节码。要看什么过程：同一个方法从第一次调用到变快，中间换了几种执行方式" },
          { from: "io.ssd", to: "vm.mmap", label: "读入字节码", text: "类加载：读 .class，校验，把字节码放进元空间。它现在只是数据，不是 CPU 能执行的指令" },
          { from: "vm.mmap", to: "cpu.pc", label: "解释器逐条执行", text: "PC 指向的是解释器的机器码。它读一条字节码，跳到对应的处理代码，再读下一条。每条字节码要多花好几条指令" },
          { at: ["vm.mmap"], label: "计数到阈值", text: "JVM 给方法调用和循环计数。够热了就交给后台的 JIT 线程，程序继续解释执行，不用等" },
          { at: ["vm.mmap"], label: "JIT 写出机器码", text: "C1 先编译一版，再热一些由 C2 重新编译：把小方法内联、把变量放进寄存器、去掉多余检查。结果放在映射区的代码缓存" },
          { from: "vm.mmap", to: "cpu.pc", label: "PC 跳到新代码", text: "之后调用 sum()，PC 直接指向编译好的机器码，走 L02 的循环。实验里同一段代码比纯解释快了 30 多倍" }
        ]
      },
      {
        name: "堆满了：一次年轻代 GC",
        group: "第三步：为什么要停顿",
        hint: "停顿从哪里来",
        steps: [
          { at: ["vm.heap"], label: "场景：分配时没空间", text: "接上第一个流程：没人引用的对象还占着地方。要看什么过程：线程要 new 对象，年轻代已经满了。以最简单的串行 GC 为例" },
          { at: ["cpu.pc"], label: "线程停在安全点", text: "对象马上要搬家，地址会变，所以先让所有 Java 线程停下。GC 停顿就是从这里开始计时" },
          { from: "vm.stack", to: "vm.heap", label: "从栈出发找活的", text: "每个线程栈上的引用、静态变量是根。顺着引用一路走，走得到的就是活的。垃圾不用去找，所以垃圾再多也不会更慢" },
          { at: ["vm.heap"], label: "活的搬到一起", text: "把活对象复制到另一块空地。耗时取决于活对象有多少，多数对象很快就死，所以通常很快" },
          { from: "vm.heap", to: "vm.stack", label: "改掉旧地址", text: "对象搬了家，栈里和其他对象里的引用都要改成新地址。这正是必须停线程的原因" },
          { at: ["vm.heap", "cpu.pc"], label: "整块清空，继续跑", text: "原来那块整个作废，指针拨回开头，线程恢复。一直有引用的对象永远搬不走，越积越多就是内存泄漏，最后 OOM" }
        ]
      }
    ]
  },
  {
    id: "L11",
    title: "程序为什么慢，怎么查",
    highlight: ["cpu.alu", "cpu.core2", "mem.dram", "io.nic", "io.ssd"],
    arrows: [],
    notes: {
      "cpu.alu": "在算：CPU 一直忙",
      "cpu.core2": "等锁：别的线程拿着",
      "io.nic": "等网络：对方还没回",
      "io.ssd": "等磁盘：还没落盘"
    },
    explain: "为什么学：程序慢，凭感觉改常常白改，要先弄清时间花在哪。① 在算还是在等：CPU 接近 100% 是在算，接近 0% 是在等。② 在等什么：用 jstack 看线程停在哪一行，是网络、磁盘还是锁。③ 在算哪一行：top -H 找最忙的线程，再到 jstack 里对上代码。④ 先改占时间最多的，改完重新量。",
    terms: {
      "real / user": "time 命令的两个结果。real 是一共过了多久，user 是 CPU 替程序算了多久。两者接近说明在算，差很多说明在等。",
      "jstack": "JDK 自带的命令，打印一个 Java 进程里所有线程此刻停在哪一行代码。",
      "top -H": "按线程（不是按进程）显示 CPU 占用，用来找出最忙的那个线程。",
      "RUNNABLE": "jstack 里的线程状态。不等于正在用 CPU，等网络、等磁盘的线程也常显示成 RUNNABLE。",
      "BLOCKED": "jstack 里的线程状态：在等一把 synchronized 锁，拿着锁的是另一个线程。"
    },
    flows: [
      {
        name: "发一张订单：时间花在哪",
        group: "第一步：在算还是在等",
        hint: "为什么把计算改快没有用",
        steps: [
          { at: ["cpu.alu", "io.nic"], label: "场景：500 张订单要 32 秒", text: "要做什么：把 500 张订单逐张发给外部接口。期望：几秒做完。实际：32 秒。②–⑥ 跟着其中一张订单走，看时间花在哪一步" },
          { from: "mem.dram", to: "cpu.alu", label: "本地查重", text: "CPU 在内存里查这张订单有没有处理过。平均一张约 0.3 毫秒，这段时间 CPU 是忙的" },
          { from: "cpu.reg", to: "io.nic", label: "发出请求", text: "数据交给内核和网卡（L08）。这一步很快" },
          { at: ["cpu.pc"], label: "线程让出 CPU", text: "响应没来，线程停下等，CPU 闲着或去跑别的程序。这一等约 64 毫秒，是前面计算的 200 倍" },
          { from: "io.nic", to: "irq.ctrl", label: "响应到了", text: "网卡发中断，内核把线程叫醒" },
          { from: "irq.ctrl", to: "cpu.cu", label: "继续下一张", text: "同样的过程重复 500 遍，约 32 秒，几乎全是第 ④ 步的等待。所以把第 ② 步改快 10 倍，总时间还是 32 秒" }
        ]
      },
      {
        name: "四种慢，各堵在哪里",
        group: "第二、三步：等什么、算哪行",
        hint: "每种慢在 top 和 jstack 里的样子",
        steps: [
          { at: ["cpu.alu", "cpu.core2", "io.nic", "io.ssd"], label: "场景：服务变慢了", text: "接上一个流程：那次是在等网络。慢的原因不止一种，要看什么：四种慢各堵在机器的哪里，用 top 和 jstack 怎么认出来" },
          { at: ["cpu.alu", "cpu.reg"], label: "在算：CPU 忙", text: "top 里 %CPU 接近 100%。用 top -H 找到最忙的线程，再到 jstack 里看它停在你的哪一行代码。例子里是 ArrayList.contains" },
          { from: "cpu.reg", to: "io.nic", label: "等网络", text: "%CPU 很低。jstack 最上面是 Socket 的 read，状态却常写着 RUNNABLE，别被它骗了。等数据库也是这个样子" },
          { from: "mem.dram", to: "io.ssd", label: "等磁盘", text: "jstack 最上面是文件的 read、write 或 force。例子里每写 4KB 就 force 一次，线程大量时间在等落盘（L07）" },
          { at: ["cpu.core2", "mem.dram"], label: "等锁", text: "%CPU 很低。jstack 里很多线程是 BLOCKED，写着 waiting to lock 同一个编号。再搜这个编号，找到写着 locked 的线程，看它拿着锁在干什么" }
        ]
      },
      {
        name: "改对地方：32 秒变 0.8 秒",
        group: "第四步：先改占得最多的",
        hint: "改完要重新量",
        steps: [
          { at: ["cpu.alu", "io.nic"], label: "场景：两个改法选哪个", text: "接第一个流程：总共 32.3 秒，本地计算占 0.17 秒，等接口占 32.1 秒。要看什么：两种改法各省多少" },
          { at: ["cpu.alu"], label: "只把计算改快", text: "查重从 ArrayList 换成 HashSet，0.17 秒变成 0.02 秒。总时间 32.1 秒，几乎没变。这一块最多也只能省 0.17 秒" },
          { from: "cpu.reg", to: "io.nic", label: "一次发 50 张", text: "来回从 500 次变成 10 次，等接口从 32.1 秒变成 0.65 秒，总共约 0.8 秒" },
          { at: ["cpu.alu", "io.nic"], label: "修：先改大头，再量", text: "这一步是修法，不是接着发生的事：先改占时间最多的那块，改完重新量，再找新的大头。现在等接口只剩 0.65 秒，本地计算才开始值得看" }
        ]
      }
    ]
  },
  {
    id: "L02b",
    title: "函数调用与栈",
    view: "mem",
    highlight: ["cpu.pc", "vm.stack", "vm.text"],
    arrows: [
      ["cpu.pc", "vm.stack", "调用：记下返回地址"]
    ],
    notes: {
      "vm.stack": "每调用一次，放一个栈帧",
      "vm.text": "方法的指令在这里"
    },
    explain: "为什么学：报错里的调用链、StackOverflowError，都来自同一个东西，就是栈。① 调用：先记下回来后该执行的地址，再把 PC 改到方法开头。② 栈帧：每次调用放一块，存局部变量和返回地址，结束就拿走，所以局部变量不用回收。③ 放满：递归停不下来，栈就满了。",
    terms: {
      "返回地址": "方法结束后，该接着执行的那条指令的地址。call 指令把它存到栈上，ret 指令把它取回 PC。",
      "栈帧": "一次方法调用在栈上占的一块，放局部变量和返回地址。方法结束就作废。",
      "StackOverflowError": "栈放满了。最常见的原因是递归没有正确结束。"
    },
    flows: [
      {
        name: "调用一个方法，再回来",
        group: "第一、二步：记在栈上",
        hint: "CPU 怎么知道回到哪",
        steps: [
          { at: ["cpu.pc", "vm.text"], label: "场景：calc 调用 add", text: "要看什么过程：CPU 只有一个 PC。跳到 add 之后，怎么知道做完要回到 calc 的哪一行" },
          { from: "cpu.pc", to: "vm.stack", label: "存返回地址", text: "执行 call 指令：先把「回来后该执行的地址」放到栈上" },
          { from: "vm.text", to: "cpu.pc", label: "PC 指向 add", text: "还是同一条 call 指令：把 PC 改成 add 开头的地址，CPU 开始执行 add" },
          { at: ["vm.stack"], label: "add 放局部变量", text: "add 在栈上占一块，放自己的局部变量。连同返回地址，这一块就是 add 的栈帧，叠在 calc 的栈帧上面" },
          { from: "vm.stack", to: "cpu.reg", label: "算完放进寄存器", text: "返回值按约定放进一个寄存器，calc 回来后从那里取" },
          { from: "vm.stack", to: "cpu.pc", label: "取回返回地址", text: "执行 ret 指令：把栈上的返回地址写回 PC，回到 calc 刚才的下一行。add 的栈帧作废，下次调用直接覆盖" }
        ]
      },
      {
        name: "递归停不下来：栈放满",
        group: "第三步：栈会放满",
        hint: "StackOverflowError 怎么来的",
        steps: [
          { at: ["vm.stack"], label: "场景：方法一直调自己", text: "接上一个流程：那次调用完就返回，栈帧会拿走。这次方法一直调用自己，从不返回。期望：算出结果。实际：报 StackOverflowError。②–④ 看原因，⑤ 是修法" },
          { from: "cpu.pc", to: "vm.stack", label: "每调一次加一块", text: "每次调用都放一个新栈帧，前面的都还没结束，一个也拿不走" },
          { at: ["vm.stack", "vm.mmap"], label: "碰到栈的边界", text: "栈的大小有上限。边界外留着一段不许访问的地方，防止栈冲进别的数据里" },
          { from: "cpu.mmu", to: "pm.kernel", label: "越界触发故障", text: "C 程序写到边界外，触发故障，内核查到这里没答应过，发出段错误信号，退出码 139。Java 会检查栈够不够，改为抛出 StackOverflowError" },
          { at: ["vm.stack"], label: "修：先看谁在重复", text: "这一步是修法，不是接着发生的事：看报错里哪几个方法在反复出现，补上结束条件，或者改成循环。只调大 -Xss，多半只是晚一点报错" }
        ]
      }
    ]
  },
  {
    id: "L04b",
    title: "流水线与循环",
    highlight: ["cpu.cu", "cpu.alu", "cpu.pc", "cpu.reg", "cache.l1i"],
    arrows: [
      ["cache.l1i", "cpu.cu", "连续送指令进来"]
    ],
    notes: {
      "cpu.cu": "if 没比完，先猜一边",
      "cpu.alu": "不相关的可以同时算"
    },
    explain: "为什么学：代码一样、数据一样，只是顺序不同，速度能差 10 倍。① 流水线：前一条指令还没做完，后一条已经开始，所以更快。② 猜方向：遇到 if 先猜一边做下去，数据没规律就常猜错，做了一半的要扔掉。③ 数据依赖：每步都要等上一步的结果，就没法同时做。",
    terms: {
      "流水线": "把一条指令拆成几个阶段，像工厂一样让多条指令同时处在不同阶段。",
      "分支预测": "遇到 if 或循环，CPU 按最近的规律先猜往哪边走。猜错要扔掉已经做的，浪费十几个周期。",
      "数据依赖": "后一条指令要用前一条的结果，只能等它算完。"
    },
    flows: [
      {
        name: "猜错方向要重来",
        group: "第二步：要猜方向",
        hint: "为什么没排序的数组慢 10 倍",
        steps: [
          { at: ["cpu.cu", "cpu.alu"], label: "场景：循环里有个 if", text: "要做什么：把数组里大于等于 128 的数加起来。期望：排不排序都一样快。实际：没排序的慢 7 到 10 倍。②–⑥ 看原因" },
          { from: "cache.l1i", to: "cpu.cu", label: "取到 if 的跳转", text: "往哪边走，要等比较的结果。可流水线等不起，后面的指令要马上送进来" },
          { at: ["cpu.cu", "cpu.pc"], label: "先猜一边", text: "CPU 按最近几次的规律猜，比如「这次也要加」，PC 直接往那边走" },
          { from: "cpu.cu", to: "cpu.alu", label: "先做猜的那边", text: "比较还没出结果，后面的指令已经做了一部分。这些结果先不算数" },
          { from: "cpu.alu", to: "cpu.pc", label: "发现猜错了", text: "比较结果出来，该走另一边。PC 改到正确的地方" },
          { at: ["cpu.cu", "cache.l1i"], label: "扔掉重新取", text: "做了一半的全部作废，从另一边重新取指令，浪费十几个周期。排好序的数组几乎每次都猜对，这一步很少发生" }
        ]
      },
      {
        name: "求和：一个变量还是四个",
        group: "第三步：要等上一条",
        hint: "加法次数一样，快 3 倍",
        steps: [
          { at: ["cpu.reg", "cpu.alu"], label: "场景：一串小数求和", text: "接上一个流程：那次是猜错了要重来。这次没有 if，看另一种慢。要做什么：s = s + a[i] 一路加下去。期望：CPU 能同时做几条。实际：只能一条一条来" },
          { from: "cpu.reg", to: "cpu.alu", label: "s 加 a[0]", text: "小数加法要好几个周期才出结果" },
          { from: "cpu.alu", to: "cpu.reg", label: "等 s 算出来", text: "下一次加法要用新的 s，只能等。CPU 明明还能同时做别的加法，却用不上" },
          { at: ["cpu.alu", "cpu.reg"], label: "修：拆成四个变量", text: "这一步是修法，不是接着发生的事：s0 到 s3 各加各的，互不等待，最后再汇总。实测 171 毫秒变成 58 毫秒。业务代码很少需要这样写，先看 L11 的前几步" }
        ]
      }
    ]
  },
  {
    id: "L06b",
    title: "malloc 怎么分内存",
    view: "mem",
    highlight: ["vm.heap", "pm.kernel", "pm.aheap"],
    arrows: [
      ["pm.kernel", "vm.heap", "很少：一次给一大块"]
    ],
    notes: {
      "vm.heap": "分配器在这里切成小块零售"
    },
    explain: "为什么学：内存明明还了，进程占用却不降，常被误当成内存泄漏。① 批发：分配器向内核一次要一大块，再切成小块给程序，不用每次进内核。② 归还：free 是还给分配器，留着下次用，所以占用不一定降。③ 碎片：空闲的不连在一起，就拼不出一大块。",
    terms: {
      "malloc / free": "C 语言里要内存、还内存的函数。Java 不直接用，但 JVM 自己和本地库在用。",
      "内存分配器": "malloc 背后的那段代码，在你的进程里运行，不是内核。Linux 上常见的是 glibc 自带的那个。",
      "碎片": "空闲内存总量够，但不连在一起，放不下一整块大的。"
    },
    flows: [
      {
        name: "要 100 字节，经过了谁",
        group: "第一、二步：批发和归还",
        hint: "为什么还了内存，占用不降",
        steps: [
          { at: ["vm.heap", "pm.kernel"], label: "场景：要 100 万块小内存", text: "要做什么：malloc 100 万次，每次 100 字节，再全部 free。期望：还完占用降回去。实际：一直是 118MB。②–⑥ 看原因" },
          { from: "vm.heap", to: "pm.kernel", label: "分配器要一大块", text: "手里没有空闲的，分配器进内核，一次把堆扩大一百多 KB。100 万次 malloc，这样的调用只有约 830 次" },
          { at: ["vm.heap"], label: "切一小块给程序", text: "从大块里切下 100 多字节，把地址交给程序。这一步不进内核，很快。后面的上千次都直接从这里切" },
          { from: "pm.kernel", to: "pm.aheap", label: "第一次写才占内存", text: "程序往里写数据，触发缺页，内核这时才给物理内存（L06）" },
          { at: ["vm.heap"], label: "free：还给分配器", text: "分配器记下「这一块空了」，留在自己手里，没有告诉内核" },
          { at: ["vm.heap", "pm.aheap"], label: "占用没有降", text: "对内核来说，这些内存仍然归这个进程。下次再要同样大小的，直接拿这些给你" }
        ]
      },
      {
        name: "空着很多，却不够用",
        group: "第三步：碎片",
        hint: "隔一块还一块会怎样",
        steps: [
          { at: ["vm.heap"], label: "场景：隔一块还一块", text: "接上一个流程：还掉的内存留着下次用。这次隔一块还一块，再要两倍大的。期望：用上刚还的那一半。实际：一点没用上，占用从 119MB 涨到 220MB" },
          { at: ["vm.heap"], label: "空位互不相连", text: "每个空位只有 100 多字节，两边都是还在用的，合不成大块" },
          { from: "vm.heap", to: "pm.kernel", label: "只好再要新的", text: "200 字节放不进任何一个空位，分配器又去找内核" },
          { from: "pm.kernel", to: "pm.aheap", label: "占用继续涨", text: "旧的空位闲着，新的又占上了。Java 的堆能把活对象搬到一起，所以很少有这个问题（L10）" }
        ]
      }
    ]
  },
  {
    id: "L01b",
    title: "字符编码：为什么会乱码",
    highlight: ["mem.dram", "io.ssd", "io.nic"],
    arrows: [
      ["mem.dram", "io.nic", "发出去的只有字节"]
    ],
    notes: {
      "mem.dram": "只存字节，不知道是什么字",
      "io.ssd": "文件里也只有字节"
    },
    explain: "为什么学：系统之间传数据，名字变成怪字或问号，都是编码没对上。① 编码：一张约定好的表，规定哪个字对应哪几个字节，写和读要用同一张。② 两种乱码：怪字是读错了表，还能救；问号是表里没有这个字，已经丢了。③ 怎么防：每次转换都写明编码，统一用 UTF-8。",
    terms: {
      "UTF-8": "收了全世界文字的编码。英文 1 个字节，常用汉字 3 个字节。现在的默认选择。",
      "Shift_JIS / MS932": "日文用的老编码，汉字 2 个字节。MS932 是 Windows 上的版本，多收了一些字。",
      "BOM": "放在文件开头的几个字节，表明这个文件用的是哪种编码。Excel 靠它认出 UTF-8。"
    },
    flows: [
      {
        name: "同样的字节，读出两种字",
        group: "第一步：字怎么变成字节",
        hint: "乱码是怎么来的",
        steps: [
          { at: ["mem.dram", "io.nic"], label: "场景：传一个客户名", text: "要做什么：系统 A 把「日本」发给系统 B。期望：B 看到「日本」。实际：B 看到「譌･譛ｬ」。②–⑤ 看原因，⑥ 是修法" },
          { from: "cpu.reg", to: "mem.dram", label: "A 按 UTF-8 转成字节", text: "日 = E6 97 A5，本 = E6 9C AC，一共 6 个字节放进内存" },
          { from: "mem.dram", to: "io.nic", label: "发出 6 个字节", text: "网线上只有 E6 97 A5 E6 9C AC。没有说明用的是哪张表，除非你另外写上" },
          { from: "io.nic", to: "mem.dram", label: "B 收到 6 个字节", text: "这里把 B 也画在同一张图上。字节一个都没错，到这一步数据是完好的" },
          { from: "mem.dram", to: "cpu.reg", label: "B 按 Shift_JIS 读", text: "B 用另一张表去查，两个两个地读，就读成了别的字：譌･譛ｬ" },
          { at: ["cpu.reg", "io.nic"], label: "修：两边写明 UTF-8", text: "这一步是修法，不是接着发生的事：发的时候在请求头写上 charset=UTF-8，读的时候写明 StandardCharsets.UTF_8，不用默认值" }
        ]
      }
    ]
  },
  {
    id: "L08b",
    title: "一个线程管很多连接",
    highlight: ["io.nic", "irq.ctrl", "mem.dram", "cpu.cu"],
    arrows: [
      ["io.nic", "irq.ctrl", "哪个连接来了数据"]
    ],
    notes: {
      "mem.dram": "内核里：登记的连接，和有数据的名单",
      "cpu.cu": "一个线程就能看着所有连接"
    },
    explain: "为什么学：Tomcat 默认 200 个工作线程，却能保持几千个连接，要知道它怎么做到。① 浪费：一个连接配一个线程，大部分线程都在干等。② epoll：把连接都登记给内核，由内核告诉你哪些有数据，一个线程就能看很多。③ 分工：少数线程看连接，工作线程处理请求，请求都很慢时才会撑不住。",
    terms: {
      "epoll": "Linux 的一个功能：把很多连接登记给内核，内核告诉你哪些有数据可读。Java 的 Selector 在 Linux 上用的就是它。",
      "NIO": "Java 里支持这种写法的一组类。Tomcat 默认就用它。",
      "工作线程": "真正跑你的 Controller 的线程。Spring Boot 里用 server.tomcat.threads.max 设置，默认 200。"
    },
    flows: [
      {
        name: "谁有数据，内核来通知",
        group: "第二步：让内核来通知",
        hint: "一个线程怎么看 4000 个连接",
        steps: [
          { at: ["cpu.pc", "io.nic"], label: "场景：4000 个连接", text: "要看什么过程：4000 个连接都连着，大部分没有数据。只用一个线程，怎么做到谁来数据就处理谁" },
          { from: "cpu.reg", to: "mem.dram", label: "登记所有连接", text: "线程把 4000 个连接都登记给内核。每个连接只要登记一次" },
          { at: ["cpu.pc"], label: "线程问完就睡", text: "线程问内核「谁有数据」。现在都没有，线程就让出 CPU，不占资源" },
          { from: "io.nic", to: "irq.ctrl", label: "17 号来数据了", text: "网卡收到一个包，打断 CPU，和 L08 的过程一样" },
          { from: "irq.ctrl", to: "cpu.cu", label: "内核收下数据", text: "内核看出这个包属于 17 号连接，放进它的接收缓冲" },
          { from: "cpu.cu", to: "mem.dram", label: "17 号记进名单", text: "内核把 17 号记进「有数据」的名单，再叫醒那个线程" },
          { from: "mem.dram", to: "cpu.reg", label: "线程只读 17 号", text: "线程拿到名单，直接去读 17 号，一定有数据，不用等。其他 3999 个连接碰都不用碰。读完再回到第 ③ 步" }
        ]
      }
    ]
  }
];
