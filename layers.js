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
//   flows: [{ name: "流程名", steps: [{ from: "io.timer", to: "irq.ctrl", label: "①", text: "说明" }, { at: ["cpu.cu"], label: "②", text: "说明" }] }], // 可选，有先后顺序的过程一律写进 flows
//   side: null // 或 { nodes: ["节点A", "节点B"], edges: [["节点A", "节点B", "关系"]], anchors: { "节点A": ["mem.dram"] } }（anchors 的值一律为数组）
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
        { from: "cpu.cu",   to: "io.timer", label: "① 设定间隔",   text: "开机时内核设置定时器：每 4ms 响一次" },
        { from: "io.timer", to: "irq.ctrl", label: "② 发中断",     text: "倒计时到 0" },
        { from: "irq.ctrl", to: "cpu.cu",   label: "③ 通知 CPU",   text: "中断编号是 32" },
        { from: "cpu.cu",   to: "mem.dram", label: "④ 查 IDT[32]", text: "IDTR 寄存器给出表的起始地址，加上编号找到处理程序" },
        { from: "mem.dram", to: "cpu.pc",   label: "⑤ 跳转",       text: "PC = 时钟处理程序的地址，切到内核态" },
        { at: ["cpu.cu"],                   label: "⑥ 判断时间片", text: "内核记账：当前进程连续跑了多久？没超过额度 → 直接返回；超过额度且有别的进程在等 → 继续下一步，切换；没人等 → 照样返回" },
        { from: "cpu.reg",  to: "mem.dram", label: "⑦ 保存 A",     text: "A 的 PC 和寄存器存进 A 的结构体" },
        { from: "mem.dram", to: "cpu.reg",  label: "⑧ 装入 B",     text: "取出 B 的上下文，返回用户态" },
        { from: "cpu.cu",   to: "io.timer", label: "⑨ 重新倒计时", text: "回到第 ② 步，循环往复" }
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
  }
];
