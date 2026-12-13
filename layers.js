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
  }
];
