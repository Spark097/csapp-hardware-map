# **CSAPP 硬件底图学习档案**

# **一、底图设计规范与铁律（第 0 课）**

* **画布与布局**：单文件 HTML 页面，横版 16:9（坐标系 1600×900，主视图 `viewBox="50 15 1500 865"`），左侧约 75% 为硬件底图，右侧约 25% 为控制栏（上方图层开关列表，下方当前图层说明，再下方为「流程 / 副图 / 术语」标签页）。  
* **横纵轴含义**：横轴代表存储层次，从左到右越来越慢、越来越大（寄存器 → L1i/L1d → L2 → L3 → IMC/系统总线 → DRAM → SSD）；纵轴上半部分为 CPU 与主存，下半部分为 I/O 与中断子系统。  
* **冻结铁律**：  
  1. 元件 ID 永久冻结；坐标与底图连线只在明确要求时改动并记入 `SCHEMA.md` §5；渲染代码仅通过明确的「渲染升级」指令修改并单独提交。  
  4. 图层文字按 `SCHEMA.md` §2.1 的写法约定写（explain 一句一条、highlight 列全静态要看的元件、流程标签能单独看懂）。  
  2. 每课仅向 `layers.js` 的 `LAYERS` 数组末尾追加一项，图层只引用已有元件 ID，不出现任何坐标。  
  3. 概念过于抽象、无法直接在硬件底图表达时，在图层的 `side` 字段中定义副图 `{ nodes, edges, anchors }`，并通过 `anchors` 指回底图硬件 ID。  
* **后续图层规划**：L01 数据表示 ｜ L02 指令与取指-译码-执行 ｜ L03 编译、链接、加载 ｜ L04 存储层次与缓存 ｜ L05 异常、中断 → 进程与上下文切换 ｜ L06 虚拟内存（MMU、TLB、页表） ｜ L07 系统 I/O 与文件 ｜ L08 网络 ｜ L09 并发（多核与缓存一致性） ｜ L10 JVM 映射。

# **二、最终冻结元件 ID 清单（共 22 个）**

| 分组 | 元件 ID | 说明 |
| :---- | :---- | :---- |
| CPU 核心与片上控制 | cpu.cu | CU 控制与译码 |
| CPU 核心与片上控制 | cpu.pc | PC 程序计数器 |
| CPU 核心与片上控制 | cpu.alu | ALU 算术逻辑 |
| CPU 核心与片上控制 | cpu.reg | 寄存器组 GPR |
| CPU 核心与片上控制 | cpu.tlb | TLB 地址快表 |
| CPU 核心与片上控制 | cpu.mmu | MMU 内存管理 |
| CPU 核心与片上控制 | cpu.core2 | 其他核心 (Core 1..N)：每个都是「核 0」框内整套的复制，经 L3 汇合 |
| CPU 核心与片上控制 | cpu.imc | IMC 内存控制器（L3 → IMC → DRAM） |
| 片上高速缓存 | cache.l1i | L1i 指令缓存（连 cpu.pc、cache.l2） |
| 片上高速缓存 | cache.l1d | L1d 数据缓存（连 cpu.reg、cpu.mmu、cache.l2） |
| 片上高速缓存 | cache.l2 | L2 缓存 |
| 片上高速缓存 | cache.l3 | L3 共享缓存 |
| 总线与主存 | bus.sys | 系统总线 / 互联（仅连 I/O 桥） |
| 总线与主存 | mem.dram | 物理主存 DRAM |
| 中断与定时器 | irq.ctrl | 中断控制器 APIC |
| 中断与定时器 | io.timer | 定时器 Timer（连 irq.ctrl） |
| I/O 子系统 | io.bridge | I/O 桥 / 芯片组（垂直挂接 io.bus） |
| I/O 子系统 | io.bus | I/O 总线 / PCIe（横向总线） |
| I/O 子系统 | io.dma | DMA 控制器（垂直挂接 io.bus） |
| I/O 子系统 | io.nic | 网卡 NIC（垂直挂接 io.bus） |
| I/O 子系统 | io.periph | 外设 Peripherals（垂直挂接 io.bus） |
| I/O 子系统 | io.ssd | 固态硬盘 SSD（垂直挂接 io.bus） |
