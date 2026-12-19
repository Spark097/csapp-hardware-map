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
    explain: "一套硬件同时跑几十个程序，OS 靠三个抽象让每个程序以为自己独占整机。① 文件：所有 I/O 设备都统一成字节流（open/read/write/close）。② 虚拟内存：MMU+TLB 把虚拟地址翻译成 DRAM 的物理地址；要访问的页不在内存时触发缺页，由 OS 从磁盘调入。③ 进程：内核在时钟中断、系统调用或 I/O 阻塞时保存当前的 PC 和寄存器，换上另一个进程的。三者关系：进程 ⊃ 虚拟内存 ⊃ 文件。",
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
    explain: "快的存储只能做小，大的存储一定慢，所以分级。小的缓存能满足大部分访问，靠的是局部性：时间局部性（刚用过的还会再用，所以留着）和空间局部性（用了 A 很快会用 A+1，所以一次取 64 字节的一整行）。平均访问时间 = 命中时间 + 未命中率 × 未命中代价；命中率从 97% 到 99%，速度就差将近一倍。按列遍历二维数组，每次访问都跳到不同的行，几乎次次未命中。",
    terms: {
      "周期": "CPU 时钟的一拍，所有零件都按这个节拍推进。3GHz 主频下 1 个周期 ≈ 0.33ns。用周期衡量延迟，看的是 CPU 因此少干了多少拍活。内存延迟按纳秒算几十年变化不大，CPU 却越来越快，所以折算成周期越来越多，缓存也越来越重要。",
      "缓存行 64B": "缓存的搬运单位。太小：空间局部性用不上，标签开销大；太大：未命中代价高、浪费空间、容易伪共享。64B 正好等于 DDR 内存一次突发传输的数据量。"
    },
    lab: { task: "按行 vs 按列遍历 int[10000][10000]", result: null },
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
      ["io.timer", "irq.ctrl", "① 时钟中断"],
      ["irq.ctrl", "cpu.cu",   "② 异常号 → 查异常表"],
      ["cpu.cu",   "cpu.pc",   "③ PC = 处理程序，切到内核态"],
      ["cpu.reg",  "mem.dram", "④ 保存 A 的上下文"],
      ["mem.dram", "cpu.reg",  "⑤ 装入 B 的上下文"]
    ],
    notes: {
      "cpu.pc":    "被异常强行改写",
      "cpu.reg":   "上下文随进程换进换出；模式位（x86 的 CPL）也在这里",
      "cpu.cu":    "门卫 1：用户态执行特权指令 → 故障",
      "cpu.mmu":   "门卫 2：页表 U/S 位，用户态访问内核页 → 故障",
      "mem.dram":  "异常表 + 每个进程的上下文结构体",
      "cache.l1d": "切换后缓存被污染，要重新焐热",
      "io.timer":  "保证内核一定能收回 CPU"
    },
    explain: "PC 本来由程序自己控制。异常（中断、陷阱、故障、终止）让硬件按编号查异常表，把 PC 强行改成内核处理程序的地址，同时切到内核态。系统调用是用户态进入内核的受控入口。内核在定时器中断或进程等待 I/O 时，保存当前进程的 PC 和寄存器，再换上另一个进程的，这就是上下文切换。主要代价是缓存被污染。",
    lab: { task: "两个 yes 抢同一个核，观察 ctxt_switches", result: null },
    terms: {
      "用户态 / 内核态": "CPU 内部的一个状态位（x86 的 CPL：0 为内核态，3 为用户态）。CU 拦截用户态的特权指令，MMU 拦截用户态对内核页的访问。进入内核态的唯一途径是异常。",
      "系统调用": "程序主动触发的陷阱，是用户态请内核办事的受控入口。",
      "上下文": "进程恢复运行所需的全部状态：PC、寄存器、页表指针、打开的文件等。",
      "时间片": "进程一次连续占用 CPU 的额度。定时器负责'多久检查一次'，时间片决定'一次最多跑多久'。Linux 没有固定长度的时间片，而是按各进程已用的 CPU 时间动态计算（6.6 起采用 EEVDF 调度算法）。"
    },
    flows: [{
      name: "定时器中断 → 进程切换",
      steps: [
        { from: "cpu.cu",   to: "io.timer", label: "设定间隔",      text: "开机时内核设置定时器：每 4ms 响一次" },
        { from: "io.timer", to: "irq.ctrl", label: "发中断",        text: "倒计时到 0。此刻 CPU 上正在运行的进程记为 A（被打断的一方）" },
        { from: "irq.ctrl", to: "cpu.cu",   label: "通知 CPU",      text: "中断编号是 32" },
        { from: "cpu.cu",   to: "mem.dram", label: "查 IDT[32]",    text: "IDTR 寄存器给出表的起始地址，加上编号找到处理程序" },
        { from: "mem.dram", to: "cpu.pc",   label: "跳转",          text: "PC = 时钟处理程序的地址，切到内核态" },
        { at: ["cpu.cu"],                   label: "判断时间片",    text: "内核记账：当前进程连续跑了多久？没超过额度 → 直接返回；超过额度且有别的进程在等 → 继续下一步，切换；没人等 → 照样返回" },
        { from: "cpu.reg",  to: "mem.dram", label: "保存 A 的上下文", text: "把 CPU 里属于 A 的 PC、通用寄存器、栈指针、标志寄存器复制到 A 的结构体（task_struct），因为马上就要被 B 的值覆盖" },
        { from: "mem.dram", to: "cpu.reg",  label: "装入 B 的上下文", text: "B 是调度器选中的下一个进程。从 B 的结构体里取出它上次被打断时保存的值，装进寄存器，返回用户态，B 接着上次停下的地方运行" },
        { from: "cpu.cu",   to: "io.timer", label: "重新倒计时",    text: "回到第 ② 步，循环往复" }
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
      "cpu.pc":   "fork 后父子进程的 PC 相同",
      "cpu.reg":  "fork 后 rax 不同：父进程 = 子 PID，子进程 = 0",
      "mem.dram": "进程表；僵尸进程只剩 PID + 退出码",
      "io.ssd":   "程序文件，如 /bin/ls",
      "cpu.mmu":  "exec 后换成新的页表"
    },
    explain: "Unix 把创建进程拆成两步：fork 复制自己（寄存器、地址空间、文件表），父子进程从同一个 PC 返回，只有 rax 不同；exec 丢掉地址空间、换成新程序，PID 不变。两步之间，子进程可以先做好重定向等准备。进程 exit 后只留下 PID 和退出码，成为僵尸，等父进程 waitpid 取走后才彻底消失。",
    lab: { task: "fork 打印两次；用 ps 观察 Z 状态的僵尸进程", result: null },
    terms: {
      "fork":     "复制当前进程。调用一次返回两次：父进程得到子进程 PID，子进程得到 0。依靠写时复制（L06）所以很快。",
      "execve":   "在当前进程里换成另一个程序：地址空间重建，PC 指向新程序入口，PID 不变；成功时不会返回。",
      "僵尸进程": "已经结束、但父进程还没有 wait 的进程，只剩一条 PID + 退出码的记录。",
      "孤儿进程": "父进程先退出的子进程，由 1 号进程 init 收养，并由 init 负责收尸。"
    },
    flows: [{
      name: "shell 执行 ls -l",
      steps: [
        { at: ["cpu.pc", "cpu.cu"],       label: "fork",        text: "shell 调用 fork，通过陷阱进入内核",                side: "shell（PID 100）" },
        { from: "cpu.reg", to: "mem.dram", label: "复制上下文", text: "复制寄存器、文件表；地址空间共享，写时才复制",    side: "shell（PID 100）" },
        { at: ["cpu.reg"],                label: "返回两次",    text: "同一个 PC；rax：父进程 = 子 PID，子进程 = 0",    side: "子进程 101：shell 代码" },
        { at: ["cpu.pc"],                 label: "子进程分支",  text: "子进程判断 pid==0 → 调用 execve(\"/bin/ls\")",    side: "子进程 101：shell 代码" },
        { from: "io.ssd", to: "mem.dram", label: "exec 重建",   text: "丢掉旧地址空间，按程序文件建新的；代码按需调入", side: "子进程 101：ls 代码" },
        { from: "mem.dram", to: "cpu.pc", label: "跳到入口",    text: "PC = ls 的入口地址，PID 不变",                   side: "子进程 101：ls 代码" },
        { at: ["cpu.cu"],                 label: "父进程等待",  text: "父进程调用 waitpid 后阻塞，主动让出 CPU",        side: "子进程 101：ls 代码" },
        { at: ["mem.dram"],               label: "exit → 僵尸", text: "ls 结束，内存释放，只留下 PID + 退出码",         side: "僵尸 101" },
        { from: "mem.dram", to: "cpu.reg", label: "收尸",       text: "父进程被唤醒，waitpid 取走退出码，记录删除",     side: "消失" }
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
      ["io.periph", "irq.ctrl", "Ctrl+C：键盘中断"],
      ["irq.ctrl",  "cpu.cu",   "进内核：终端驱动"],
      ["cpu.cu",    "mem.dram", "置 SIGINT 的待处理位"],
      ["mem.dram",  "cpu.pc",   "返回用户态前检查 → 跳到处理函数"]
    ],
    notes: {
      "mem.dram":  "每个进程的结构体里：待处理位图、屏蔽位图、各信号的处理方式",
      "cpu.pc":    "有信号待处理时，PC 被改成处理函数的地址",
      "io.periph": "Ctrl+C 从这里开始"
    },
    explain: "信号是内核通知进程的渠道。发送信号，就是在目标进程的结构体里把对应编号的待处理位置 1；进程每次即将从内核返回用户态时，内核检查这些位，有待处理的信号就先执行默认动作、忽略，或者跳到自定义处理函数。SIGKILL 和 SIGSTOP 无法拦截。SIGTERM 可以拦截，JVM 收到后会执行 shutdown hook。同种信号不排队。",
    lab: { task: "Ctrl+C / kill -TERM / kill -KILL，分别看 shutdown hook 是否执行", result: null },
    terms: {
      "信号": "内核发给进程的一个编号通知。发送 = 把待处理位置 1；接收 = 返回用户态前检查这些位。",
      "SIGTERM 与 SIGKILL": "TERM 可以拦截，用于优雅退出（会执行 shutdown hook）；KILL 由内核直接终止进程，进程的任何代码都不会运行。",
      "不排队": "待处理状态只是一个位，同种信号来多次也只处理一次。所以 SIGCHLD 的处理函数要循环调用 waitpid。"
    },
    flows: [{
      name: "按下 Ctrl+C → Java 程序优雅退出",
      lanes: ["键盘 / 终端", "内核", "Java 进程"],
      steps: [
        { lane: 0, cross: 1, from: "io.periph", to: "irq.ctrl", label: "按下 Ctrl+C", text: "键盘产生中断" },
        { lane: 1,           from: "irq.ctrl",  to: "cpu.cu",   label: "进入内核",    text: "终端驱动认出 Ctrl+C，确定当前的前台进程" },
        { lane: 1,           from: "cpu.cu",    to: "mem.dram", label: "发送信号",    text: "在 Java 进程的结构体里把 SIGINT 的待处理位置 1" },
        { lane: 1,           at: ["cpu.cu"],                    label: "检查时机",    text: "Java 进程即将返回用户态时（中断返回、系统调用返回、被调度上 CPU），内核检查待处理位" },
        { lane: 1, cross: 2, from: "mem.dram",  to: "cpu.pc",   label: "改写 PC",     text: "PC 改成 JVM 的信号处理函数的地址" },
        { lane: 2,           at: ["cpu.cu"],                    label: "执行 hook",   text: "JVM 执行 shutdown hook：关闭连接池、刷新日志" },
        { lane: 2, cross: 1, at: ["mem.dram"],                  label: "exit",        text: "进程退出，成为僵尸，等待父进程（shell）用 waitpid 收尸" }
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
    title: "并发：多核、竞态与可见性",
    highlight: ["cpu.pc", "cpu.reg", "cpu.alu", "cache.l1d", "cache.l2", "cache.l3", "cpu.core2", "mem.dram"],
    arrows: [
      ["cpu.reg",   "cache.l1d", "写缓冲区（在 L1d 之前）"],
      ["cpu.core2", "cache.l3",  "另一核同时读写"],
      ["cache.l2",  "cache.l3",  "MESI：各核缓存保持一致"]
    ],
    notes: {
      "cpu.pc":    "一核一刻一个线程（超线程核是两套）",
      "cpu.reg":   "每个线程一份：count++ 各算各的",
      "cpu.alu":   "add 只改寄存器，不改内存",
      "cache.l1d": "每核独有；写缓冲区在它前面，MESI 管不到",
      "cache.l3":  "多核共享",
      "cpu.core2": "另一核：自带寄存器+L1/L2，真并行",
      "mem.dram":  "堆共享；每个线程的栈各一份"
    },
    explain: "为什么学：线程池、定时任务天生多线程，共享变量出错不报错，只偶尔丢数或卡死。① 地基：线程会交错或同时跑；每个核有私有寄存器和写缓冲；单线程结果不变就可改顺序。② 推论一 = count++ 的读改写能被插进来：丢数，用 synchronized 或 CAS。③ 推论二 = 写方晚到或换序，读方被 JIT 改成只读一次：另一核读到旧值，用 volatile 或锁建立 happens-before。",
    terms: {
      "核": "CPU 芯片里一套能独立执行指令的单元：CU、PC、寄存器、ALU 加自己的 L1/L2。多核共享 L3 和内存控制器。开了超线程（SMT）的核有两套 PC 和寄存器，能同时装两个线程，但共用 ALU 和缓存。",
      "线程": "一份执行进度：PC + 寄存器值 + 栈。不是硬件。线程比核多时，OS 用上下文切换（L05a）让它们轮流上核；等 I/O 的线程不占核。",
      "竞态": "结果取决于线程执行的先后顺序。典型是读-改-写被插入，导致丢失更新。",
      "写缓冲区": "夹在寄存器和 L1d 之间的队列：核写数据时先放这里，不用等写进缓存就继续往下执行。它还不算进了缓存，所以 MESI 管不到，别的核暂时看不到这次写入。底图没有单独元件，用 寄存器→L1d 的箭头表示。",
      "JIT": "Java 的即时编译器：把常跑的代码编译成机器码并优化。它只保证单线程结果不变，所以可能把循环里的读挪到循环外、只读一次。",
      "指令重排": "编译器或 CPU 为了跑得快，调换没有依赖关系的读写顺序。单线程看不出区别，另一个线程却可能看到「后写的先到」。",
      "CAS": "比较并交换：'内存里还是旧值就改成新值，否则失败'，由一条不可分割的 CPU 指令完成（x86 的 lock cmpxchg）。AtomicInteger 失败就重试，属于乐观策略。",
      "内存屏障": "一条指令，要求屏障前的读写先完成、不得跨过屏障重排。volatile 写之前、volatile 读之后都会插入。",
      "happens-before": "Java 的可见性规则：A 在交接点（volatile 写、解锁、线程结束、Future 完成）之前做的事，B 在对应交接点（volatile 读、加锁、join、get）之后一定看得到。",
      "MESI": "硬件缓存一致性协议：一个核要写某个缓存行，其他核里这行的副本先作废。它让各核缓存一致，但管不到写缓冲区和寄存器。"
    },
    flows: [
      {
        name: "先看懂：「其他核心」里有什么",
        group: "铺垫",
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
        group: "问题一：竞态（两个线程同时改）",
        hint: "出错过程",
        lanes: ["核0 · 线程A", "共享的 count", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：两线程各做一次 count++", text: "接上一个流程：A、B 各在一个核上、各有一套寄存器。问题一就出在这里。要做什么：两个线程同时对共享变量 count 各做一次 count++。期望：count 从 5 变成 7。实际：可能只变成 6，少加了一次。②–⑦ 看原因，⑧ 是修法", side: "地基：线程交错或同时跑" },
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
        group: "问题一：竞态（两个线程同时改）",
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
        name: "停止标志读不到（可见性）",
        group: "问题二：可见性（一个写，一个读）",
        hint: "出错过程",
        lanes: ["核0 · 线程A", "缓存 / 内存", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：A 想让 B 停下", text: "换一个问题：前面是两个线程同时改，这里是一个写、一个读。要做什么：主线程 A 想让后台线程 B 停下，B 跑 while (!stop) {}，A 过一会儿执行 stop = true。期望：B 看到 true 就退出循环。实际：B 可能永远停不下来，程序卡死。②–⑤ 看原因，⑥ 是修法", side: "地基：每核私有寄存器和写缓冲" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 false", text: "线程 B 执行 while (!stop) {}，第一次读到 false。JIT 发现循环里没人改 stop，于是只读这一次，之后一直用寄存器里的 false", side: "读方：JIT 只读一次" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 写 true", text: "线程 A 执行 stop = true；写入先进核 0 的写缓冲区。它在 L1d 之前，还不算进缓存，所以 MESI 也看不到，稍后才进 L1d", side: "写方：写入晚到或被换序" },
          { lane: 1, at: ["cache.l1d", "cache.l3"], label: "写入进 L1d", text: "写入落到 L1d 后 MESI 才开始起作用：让核 1 里这一行的旧副本作废。所以缓存是一致的，问题出在缓存前面（写缓冲区）和核里面（寄存器）", side: "写方：写入晚到或被换序" },
          { lane: 2, at: ["cpu.core2"], label: "B 只看寄存器", text: "A 的写入早已到了缓存，但 B 不再去缓存读 stop（所以这一步和缓存之间没有箭头），一直看自己寄存器里那份 false。B 并没有停，而是在原地空转，循环永不结束", side: "可见性：读到旧值或乱序" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：给 stop 加 volatile", text: "这一步是修法，不是接着发生的事：回到 ② 之前，把 stop 声明为 volatile（private volatile boolean stop）。效果：写后插屏障，写缓冲先排空；读时必须真读、不许用寄存器缓存。下一个流程看加了以后怎么跑。或者读写两侧都在同一把锁里；submit→Future.get 的写法天然安全，因为 get 本身就是交接点", side: "修：volatile / 锁 / get" }
        ]
      },
      {
        name: "volatile 怎么让 B 停下",
        group: "问题二：可见性（一个写，一个读）",
        hint: "修好后怎么跑",
        lanes: ["核0 · 线程A", "缓存 / 内存", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：stop 加了 volatile 再跑", text: "接上一个流程：B 只看寄存器，永远停不下来。这次给 stop 加上 volatile 再跑一遍。要做什么：同样的程序，只把声明改成 private volatile boolean stop。期望：A 写 true 后 B 很快退出。这次确实退出了。②–⑥ 看 volatile 改了哪两处", side: "修：volatile / 锁 / get" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 false", text: "B 第一轮读到 false，继续循环。因为 stop 是 volatile，JIT 不许把读挪出循环：改动一，读方每一轮都必须真的去读", side: "修：volatile / 锁 / get" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 每轮都读", text: "第二轮、第三轮……B 每次都伸手去缓存读，这根箭头一直都在。对比修之前：只有第一轮有箭头", side: "修：volatile / 锁 / get" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 写 true", text: "A 执行 stop = true。改动二，写方：volatile 写之后有一道屏障，写缓冲区必须先排空，这次写入马上进 L1d", side: "修：volatile / 锁 / get" },
          { lane: 1, at: ["cache.l1d", "cache.l3"], label: "写入进 L1d", text: "写入落到 L1d，MESI 让核 1 里这一行的旧副本作废，B 下次读会拿到新值", side: "修：volatile / 锁 / get" },
          { lane: 1, cross: 2, at: ["cpu.core2", "cache.l3"], label: "B 读到 true", text: "B 下一轮去读，拿到 true，退出循环。两处改动缺一不可：读方每轮真读（管 JIT），写方立刻排空（管写缓冲）", side: "修：volatile / 锁 / get" }
        ]
      },
      {
        name: "重排：先写的 data 后到",
        group: "问题二：可见性（一个写，一个读）",
        hint: "同一个修法，还能管住先后顺序",
        lanes: ["核0 · 线程A", "缓存 / 内存", "核1 · 线程B"],
        steps: [
          { at: ["cpu.reg", "cpu.core2"], label: "场景：A 备好 data 再通知 B", text: "接上一个流程：volatile 让 B 读到了 stop 的新值。可如果要传的不止一个变量呢？要做什么：A 先写 data = 42，再写 ready = true；B 看到 ready 为 true 就去读 data。期望：B 读到 42。实际：B 可能读到 0。②–⑤ 看原因，⑥ 是修法", side: "地基：单线程结果不变就可改顺序" },
          { lane: 0, cross: 1, from: "cpu.reg", to: "cache.l1d", label: "A 写两个值", text: "A 依次执行 data = 42、ready = true。这两条写互不依赖，单线程看先后无所谓，所以编译器或 CPU 可以调换它们", side: "写方：写入晚到或被换序" },
          { lane: 1, at: ["cache.l1d", "cache.l3"], label: "ready 先到", text: "结果 ready = true 先进了缓存，data = 42 还停在核 0 的写缓冲区里，或者被编译器排到了后面", side: "写方：写入晚到或被换序" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读到 ready", text: "B 读到 ready = true，以为数据准备好了", side: "可见性：读到旧值或乱序" },
          { lane: 1, cross: 2, from: "cache.l3", to: "cpu.core2", label: "B 读 data=0", text: "B 接着读 data，拿到的还是 0：ready 说准备好了，数据却还没到", side: "可见性：读到旧值或乱序" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：给 ready 加 volatile", text: "这一步是修法，不是接着发生的事：把 ready 声明为 volatile。volatile 写之前的写（data = 42）不许挪到它后面；B 读到 ready = true 之后，A 在写 ready 之前做的所有事都看得到。这就是 happens-before：data 不用加 volatile，靠 ready 这个交接点捎带过去。解锁→加锁、Future.get 也是这样的交接点", side: "修：volatile / 锁 / get" }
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
      "io.nic":    "调 D365 时大部分时间在等这里"
    },
    explain: "为什么学：调外部接口的任务一多，开太多线程会拖垮机器，换成虚拟线程又可能把下游打爆。① 地基：Java 平台线程就是一个 OS 线程；创建要系统调用和约 1MB 栈，切换要进内核换寄存器。② 推论一 = 线程不能随便开：用线程池少建、复用。③ 推论二 = 虚拟线程阻塞时在 JVM 里卸下，不占 OS 线程：数量不再受限，但池大小顺带的限流没了，要自己加 Semaphore。",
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
        steps: [
          { at: ["cpu.reg", "io.nic"], label: "场景：2000 个线程调 D365", text: "要做什么：8 核机器开 2000 个平台线程同时调 D365。期望：线程越多越快。实际：CPU 大量时间花在切换上，内存也被栈吃掉，吞吐反而下降。②–⑥ 看一次切换的开销，⑦ 是修法", side: "地基：Java 线程 = OS 线程" },
          { from: "io.timer", to: "irq.ctrl", label: "定时器到点", text: "线程 A 的时间片用完，定时器发中断（和 L05a 同一个过程）", side: "切换贵：进内核 + 缓存变冷" },
          { from: "irq.ctrl", to: "cpu.cu", label: "进内核", text: "CPU 停下 A，切到内核态，由调度器决定换谁上来", side: "切换贵：进内核 + 缓存变冷" },
          { from: "cpu.reg", to: "mem.dram", label: "保存 A 的上下文", text: "A 的 PC、寄存器存进内存里 A 的结构体", side: "切换贵：进内核 + 缓存变冷" },
          { from: "mem.dram", to: "cpu.reg", label: "装入 B 的上下文", text: "从 B 的结构体取出它上次的值装进寄存器，B 接着跑", side: "切换贵：进内核 + 缓存变冷" },
          { at: ["cache.l1d", "cache.l2"], label: "B 缓存未命中", text: "B 要的数据不在这个核的 L1/L2 里（刚才装的是 A 的数据），开头一段时间都在等内存。2000 个线程轮流上核，这一步反复发生", side: "切换贵：进内核 + 缓存变冷" },
          { at: ["cpu.reg", "cpu.core2"], label: "修：线程池复用", text: "这一步是修法，不是接着发生的事：用固定数量的线程反复取任务。计算型任务约等于核数；等待型任务约等于 核数 ×（1 + 等待时间 / 计算时间），如 8 核、等 200ms、算 2ms，约 800。这是估算，实际以测量为准，还要看连接池和 D365 能承受多少并发", side: "线程池：少建、复用" }
        ]
      },
      {
        name: "虚拟线程阻塞时发生什么",
        lanes: ["虚拟线程", "JVM 调度", "载体线程 C1"],
        steps: [
          { at: ["cpu.reg", "mem.dram"], label: "场景：每个任务一个虚拟线程", text: "要做什么：10000 个任务，每个开一个虚拟线程去调 D365。期望：不用操心池大小。②–⑥ 看阻塞时载体线程怎么空出来，⑦ 是随之而来的新问题", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 0, cross: 2, from: "mem.dram", to: "cpu.reg", label: "V1 挂上 C1", text: "JVM 把虚拟线程 V1 挂到载体线程 C1 上。C1 是真正的 OS 线程，约等于核数那么多", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 2, from: "cpu.reg", to: "io.nic", label: "V1 发请求", text: "V1 调 D365，要等网络响应。换成平台线程的话，C1 就这样干等着", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 1, cross: 0, from: "cpu.reg", to: "mem.dram", label: "V1 栈存回堆", text: "JDK 的 IO 方法发现当前是虚拟线程：把 V1 的栈帧拷到堆上，V1 挂起。全程在 JVM 里，不进内核，所以便宜", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 1, cross: 2, from: "mem.dram", to: "cpu.reg", label: "C1 改跑 V2", text: "C1 空出来，马上接着跑虚拟线程 V2。等待不再占用 OS 线程", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { lane: 1, from: "io.nic", to: "mem.dram", label: "V1 回队列", text: "D365 返回，V1 被放回队列；某个空闲的载体线程把它的栈拷回来，从停下的地方继续", side: "虚拟线程：阻塞时在 JVM 内卸下" },
          { at: ["io.nic", "cpu.reg"], label: "修：Semaphore 限流", text: "这一步是修法，不是接着发生的事：用线程池时，池大小顺带限制了同时调 D365 的数量；换成虚拟线程，10000 个请求会同时打过去，触发 D365 的限流（429）或耗尽连接池。用 Semaphore(50)：acquire → 调用 → finally 里 release。另外，JDK 21–23 在 synchronized 里阻塞会钉住载体线程，用这些版本时改用 ReentrantLock", side: "限流没了：要加 Semaphore" }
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
        "限流没了：要加 Semaphore": { name: "下游 D365", ids: ["io.nic"] }
      }
    }
  },
  {
    id: "L02",
    title: "指令与取指-译码-执行",
    highlight: ["cpu.pc", "cpu.cu", "cpu.alu", "cpu.reg", "cache.l1i", "cache.l1d"],
    arrows: [
      ["cpu.pc",    "cache.l1i", "① 按 PC 取指"],
      ["cache.l1i", "cpu.cu",    "② 送进 CU 译码"],
      ["cpu.cu",    "cpu.alu",   "③ 指挥执行"],
      ["cache.l1d", "cpu.reg",   "load 读 / store 写"]
    ],
    notes: {
      "cpu.pc":    "下一条指令的地址；跳转 = 改写它",
      "cpu.cu":    "认出指令要干什么，指挥其他部件",
      "cpu.alu":   "只算寄存器里的值",
      "cpu.reg":   "十几个，ALU 的原料和结果都放这里",
      "cache.l1i": "指令也在内存里，走这条路取",
      "cache.l1d": "数据走这条路"
    },
    explain: "为什么学：看懂一行 Java 在 CPU 上变成什么，才知道哪里会被插队。① 地基：程序 = 内存里的一串机器指令，每条只做一件小事。CPU 只会循环：按 PC 取指，CU 译码，执行，PC 指向下一条。ALU 只算寄存器里的值。② 推论一 = 一行代码要拆成多条指令：count++ 是读、加、写三步，每两步之间都能被插进来。③ 推论二 = 跳转就是改写 PC：循环、方法调用、异常都靠它。",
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
        group: "推论一：一行代码 = 多条指令",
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
        group: "推论二：跳转 = 改写 PC",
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
  }
];
