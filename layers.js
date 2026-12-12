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
//   side: null // 或 { nodes: ["节点A", "节点B"], edges: [["节点A", "节点B", "关系"]], anchors: { "节点A": "mem.dram" } }
// }
// =========================================================================
const LAYERS = [
  {
    id: "L01",
    title: "OS 三大核心抽象（1.7 节）",
    highlight: [
      "cpu.cu", "cpu.tlb", "cpu.mmu", "mem.dram",
      "io.timer", "irq.ctrl", "io.ssd", "io.nic", "io.periph"
    ],
    arrows: [
      ["io.timer", "irq.ctrl", "定时切片"],
      ["irq.ctrl", "cpu.cu", "切换进程"],
      ["cpu.tlb", "cpu.mmu", "快表查地址"],
      ["cpu.mmu", "mem.dram", "虚实映射"]
    ],
    notes: {
      "io.timer": "进程时间片来源",
      "cpu.tlb": "页表小抄(缓存)",
      "cpu.mmu": "虚拟内存翻译官",
      "io.ssd": "统一抽象为「文件」"
    },
    explain: "电脑只有 1 套硬件却同时跑着几十个程序。操作系统靠 3 个核心抽象让每个程序以为独享整机：① 文件：把硬盘、网卡、键鼠等所有 I/O 设备统一成字节流（open/read/write/close）；② 虚拟内存：由 MMU+TLB 暗中把假地址翻译到 DRAM/磁盘，隔离各程序内存；③ 进程：靠定时器中断快速切换 CPU，打包出独占 CPU+内存+I/O 的独立沙盒。",
    side: {
      nodes: [
        "进程 (Process)",
        "CPU 时间片",
        "虚拟内存 (VM)",
        "文件 (File)",
        "物理主存+磁盘",
        "所有 I/O 设备"
      ],
      edges: [
        ["进程 (Process)", "CPU 时间片", "独占CPU"],
        ["进程 (Process)", "虚拟内存 (VM)", "独占内存"],
        ["进程 (Process)", "文件 (File)", "统一I/O"],
        ["虚拟内存 (VM)", "物理主存+磁盘", "MMU/TLB"],
        ["文件 (File)", "所有 I/O 设备", "字节流"]
      ],
      anchors: {
        "CPU 时间片": "io.timer",
        "虚拟内存 (VM)": "cpu.mmu",
        "物理主存+磁盘": "mem.dram",
        "所有 I/O 设备": "io.ssd"
      }
    }
  }
];
