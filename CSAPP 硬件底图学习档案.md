# **CSAPP 硬件底图学习档案**

# **一、底图设计规范与铁律（第 0 课）**

* **画布与布局**：单文件 HTML 页面，横版 16:9（SVG `viewBox="0 0 1600 900"`），左侧约 75% 为硬件底图，右侧约 25% 为控制栏（上方图层开关列表，下方当前图层说明与可选副图）。  
* **横纵轴含义**：横轴代表存储层次，从左到右越来越慢、越来越大（寄存器 → L1i/L1d → L2 → L3 → IMC/系统总线 → DRAM → SSD）；纵轴上半部分为 CPU 与主存，下半部分为 I/O 与中断子系统。  
* **冻结铁律**：  
  1. 第 0 课底图确认后冻结，后续不修改 `NODES` 与渲染代码（包括坐标、ID、样式）。  
  2. 每课仅向 `LAYERS` 数组末尾追加一项，图层只引用已有元件 ID，不出现任何坐标。  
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
| CPU 核心与片上控制 | cpu.core2 | 其他核心 (Core 1..N) |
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

# **三、第 0 课完整单文件代码（hardware\_base\_map.html）**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CSAPP 计算机系统硬件底图（第 0 课）</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      background: #0f172a;
      color: #e2e8f0;
      height: 100vh;
      display: flex;
      overflow: hidden;
    }
    #stage {
      width: 75%;
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: #0b1120;
      border-right: 1px solid #1e293b;
      position: relative;
    }
    #toolbar {
      height: 44px;
      padding: 0 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #111827;
      border-bottom: 1px solid #1e293b;
      font-size: 13px;
    }
    #toolbar .title { font-weight: 600; color: #f8fafc; letter-spacing: 0.3px; }
    #toolbar button {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 6px;
      padding: 5px 12px;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.15s;
    }
    #toolbar button:hover { background: #334155; }
    #toolbar button.active { background: #0284c7; border-color: #38bdf8; color: #fff; }
    #canvas-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 10px;
      overflow: hidden;
    }
    svg#map {
      width: 100%;
      height: 100%;
      max-height: 100%;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 8px;
    }
    #sidebar {
      width: 25%;
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: #111827;
    }
    .panel-header {
      padding: 12px 14px;
      font-size: 13px;
      font-weight: 600;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      border-bottom: 1px solid #1e293b;
    }
    #layer-list {
      height: 42%;
      overflow-y: auto;
      padding: 10px;
      border-bottom: 1px solid #1e293b;
    }
    .empty-tip {
      color: #64748b;
      font-size: 12px;
      line-height: 1.6;
      padding: 8px;
    }
    .layer-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      margin-bottom: 6px;
      border-radius: 6px;
      background: #1e293b;
      border: 1px solid transparent;
      cursor: pointer;
      font-size: 13px;
    }
    .layer-item.selected { border-color: #38bdf8; background: #1e3a5f; }
    .layer-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    #explain-wrap {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    #explain-title { font-size: 15px; font-weight: 600; color: #f8fafc; }
    #explain-body { font-size: 13px; line-height: 1.7; color: #cbd5e1; }
    #side-diagram {
      border: 1px solid #1e293b;
      border-radius: 6px;
      background: #0b1120;
      padding: 8px;
      display: none;
    }
    .node-rect { transition: fill 0.15s, stroke 0.15s, stroke-width 0.15s; cursor: pointer; }
    .node-label { font-size: 14px; font-weight: 600; fill: #f1f5f9; pointer-events: none; text-anchor: middle; }
    .node-id { font-size: 10px; fill: #94a3b8; pointer-events: none; text-anchor: middle; font-family: monospace; }
    .zone-box { fill: rgba(30, 41, 59, 0.35); stroke: #334155; stroke-dasharray: 6 4; stroke-width: 1.5; }
    .zone-title { font-size: 12px; font-weight: 600; fill: #64748b; }
    .wire { stroke: #475569; stroke-width: 2; fill: none; }
    .note-badge { font-size: 11px; font-weight: 600; }
  </style>
</head>
<body>
  <div id="stage">
    <div id="toolbar">
      <div class="title">CSAPP 计算机系统硬件底图（横版 16:9 · 22 元件冻结版）</div>
      <div>
        <button id="btn-zoom-cpu">放大 CPU</button>
      </div>
    </div>
    <div id="canvas-wrap">
      <svg id="map" viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg">
        <defs id="svg-defs"></defs>
        <g id="layer-zones"></g>
        <g id="layer-wires"></g>
        <g id="layer-nodes"></g>
        <g id="layer-overlays"></g>
      </svg>
    </div>
  </div>

  <div id="sidebar">
    <div class="panel-header">图层开关 (LAYERS)</div>
    <div id="layer-list"></div>
    <div class="panel-header">当前图层说明</div>
    <div id="explain-wrap">
      <div id="explain-title">第 0 课：硬件底图（未叠加图层）</div>
      <div id="explain-body">
        点击左侧任意硬件元件可查看其 ID 与所属分组；点击顶部「放大 CPU」可切换至 CPU 内部局部视图。确认冻结后，后续每课仅在 LAYERS 末尾追加新图层。
      </div>
      <div id="side-diagram"></div>
    </div>
  </div>

  <script>
    // =========================================================================
    // 1. NODES：底图元件（共 22 个，第 0 课确认后冻结）
    // =========================================================================
    const NODES = {
      // CPU 核心与片上控制
      "cpu.cu":     { x: 90,   y: 145, w: 150, h: 66, label: "CU 控制与译码", group: "cpu" },
      "cpu.pc":     { x: 270,  y: 145, w: 150, h: 66, label: "PC 程序计数器", group: "cpu" },
      "cpu.alu":    { x: 90,   y: 240, w: 150, h: 66, label: "ALU 算术逻辑", group: "cpu" },
      "cpu.reg":    { x: 270,  y: 240, w: 150, h: 66, label: "寄存器组 GPR", group: "cpu" },
      "cpu.tlb":    { x: 90,   y: 335, w: 150, h: 66, label: "TLB 地址快表", group: "cpu" },
      "cpu.mmu":    { x: 270,  y: 335, w: 150, h: 66, label: "MMU 内存管理", group: "cpu" },
      "cpu.core2":  { x: 90,   y: 430, w: 330, h: 56, label: "其他核心 (Core 1..N)", group: "cpu" },

      // 片上高速缓存与内存控制器
      "cache.l1i":  { x: 475,  y: 145, w: 145, h: 90, label: "L1i 指令缓存", group: "cache" },
      "cache.l1d":  { x: 475,  y: 265, w: 145, h: 90, label: "L1d 数据缓存", group: "cache" },
      "cache.l2":   { x: 660,  y: 190, w: 125, h: 130, label: "L2 缓存", group: "cache" },
      "cache.l3":   { x: 825,  y: 165, w: 125, h: 200, label: "L3 共享缓存", group: "cache" },
      "cpu.imc":    { x: 985,  y: 195, w: 115, h: 140, label: "IMC 内存控制", group: "cpu" },

      // 总线与主存
      "bus.sys":    { x: 840,  y: 445, w: 260, h: 48, label: "系统总线 / 互联", group: "bus" },
      "mem.dram":   { x: 1175, y: 155, w: 185, h: 230, label: "物理主存 DRAM", group: "mem" },

      // 中断与定时器
      "io.timer":   { x: 90,   y: 595, w: 155, h: 66, label: "定时器 Timer", group: "irq" },
      "irq.ctrl":   { x: 285,  y: 595, w: 175, h: 66, label: "中断控制器 APIC", group: "irq" },

      // I/O 子系统
      "io.bridge":  { x: 540,  y: 575, w: 170, h: 72, label: "I/O 桥 / 芯片组", group: "io" },
      "io.bus":     { x: 520,  y: 695, w: 990, h: 30, label: "I/O 总线 / PCIe", group: "io" },
      "io.dma":     { x: 750,  y: 575, w: 155, h: 72, label: "DMA 控制器", group: "io" },
      "io.nic":     { x: 600,  y: 775, w: 200, h: 72, label: "网卡 NIC", group: "io" },
      "io.periph":  { x: 865,  y: 775, w: 230, h: 72, label: "外设 (键鼠/显示/USB)", group: "io" },
      "io.ssd":     { x: 1295, y: 775, w: 215, h: 72, label: "固态硬盘 SSD", group: "io" }
    };

    // =========================================================================
    // 2. LAYERS：图层数组（第 0 课为空，后续每课仅在末尾追加）
    // =========================================================================
    const LAYERS = [];

    // =========================================================================
    // 3. 渲染代码（第 0 课确认后冻结）
    // =========================================================================
    const LAYER_COLORS = ["#38bdf8", "#f59e0b", "#34d399", "#f472b6", "#a78bfa", "#fb7185", "#2dd4bf", "#facc15"];
    const GROUP_STYLE = {
      cpu:   { fill: "#172554", stroke: "#3b82f6" },
      cache: { fill: "#1e293b", stroke: "#06b6d4" },
      bus:   { fill: "#1f2937", stroke: "#94a3b8" },
      mem:   { fill: "#064e3b", stroke: "#10b981" },
      irq:   { fill: "#451a03", stroke: "#f59e0b" },
      io:    { fill: "#2e1065", stroke: "#8b5cf6" }
    };

    const BASE_WIRES = [
      ["cpu.pc", "cache.l1i"],
      ["cpu.reg", "cache.l1d"],
      ["cpu.mmu", "cache.l1d"],
      ["cpu.tlb", "cpu.mmu"],
      ["cache.l1i", "cache.l2"],
      ["cache.l1d", "cache.l2"],
      ["cache.l2", "cache.l3"],
      ["cache.l3", "cpu.imc"],
      ["cpu.imc", "mem.dram"],
      ["cache.l3", "bus.sys"],
      ["bus.sys", "io.bridge"],
      ["io.timer", "irq.ctrl"],
      ["irq.ctrl", "cpu.cu"]
    ];

    const IO_BUS_DROPS = ["io.bridge", "io.dma", "io.nic", "io.periph", "io.ssd"];

    const activeLayers = new Set();
    let selectedLayerId = null;
    let isZoomCpu = false;

    const svgEl = (tag, attrs = {}, text = null) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text !== null) el.textContent = text;
      return el;
    };

    function getEdgePoint(fromNode, toNode) {
      const cx1 = fromNode.x + fromNode.w / 2;
      const cy1 = fromNode.y + fromNode.h / 2;
      const cx2 = toNode.x + toNode.w / 2;
      const cy2 = toNode.y + toNode.h / 2;
      const dx = cx2 - cx1;
      const dy = cy2 - cy1;
      if (dx === 0 && dy === 0) return { x: cx1, y: cy1 };
      const sx = Math.abs(dx) > 0 ? (fromNode.w / 2) / Math.abs(dx) : Infinity;
      const sy = Math.abs(dy) > 0 ? (fromNode.h / 2) / Math.abs(dy) : Infinity;
      const t = Math.min(sx, sy);
      return { x: cx1 + dx * t, y: cy1 + dy * t };
    }

    function renderZonesAndAxis() {
      const g = document.getElementById("layer-zones");
      g.innerHTML = "";

      // 顶部存储层次标尺（与右侧 SSD 留足间距，避免重叠）
      g.appendChild(svgEl("line", { x1: 70, y1: 48, x2: 1460, y2: 48, stroke: "#334155", "stroke-width": 2 }));
      g.appendChild(svgEl("polygon", { points: "1460,42 1474,48 1460,54", fill: "#38bdf8" }));
      g.appendChild(svgEl("text", { x: 75, y: 34, fill: "#38bdf8", "font-size": 12, "font-weight": 600 }, "快 / 小（寄存器 · L1/L2）"));
      g.appendChild(svgEl("text", { x: 760, y: 34, fill: "#94a3b8", "font-size": 12, "text-anchor": "middle" }, "存储层次：从左到右越来越慢、越来越大"));
      g.appendChild(svgEl("text", { x: 1455, y: 34, fill: "#a78bfa", "font-size": 12, "font-weight": 600, "text-anchor": "end" }, "慢 / 大（DRAM → 持久存储 SSD）"));

      // CPU 封装框
      g.appendChild(svgEl("rect", { x: 60, y: 85, width: 1065, height: 430, rx: 12, class: "zone-box" }));
      g.appendChild(svgEl("text", { x: 78, y: 112, class: "zone-title" }, "CPU 处理器封装（Core + 片上缓存 + IMC）"));

      // I/O 与中断区域框
      g.appendChild(svgEl("rect", { x: 60, y: 540, width: 1480, height: 330, rx: 12, class: "zone-box" }));
      g.appendChild(svgEl("text", { x: 78, y: 565, class: "zone-title" }, "中断控制与 I/O 子系统（PCIe 总线并行挂接）"));
    }

    function renderBaseWires() {
      const g = document.getElementById("layer-wires");
      g.innerHTML = "";
      BASE_WIRES.forEach(([a, b]) => {
        const na = NODES[a], nb = NODES[b];
        if (!na || !nb) return;
        const p1 = getEdgePoint(na, nb);
        const p2 = getEdgePoint(nb, na);
        g.appendChild(svgEl("line", { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, class: "wire" }));
      });
      const bus = NODES["io.bus"];
      IO_BUS_DROPS.forEach((id) => {
        const n = NODES[id];
        if (!n) return;
        const cx = n.x + n.w / 2;
        const y1 = n.y + n.h < bus.y ? n.y + n.h : n.y;
        const y2 = n.y + n.h < bus.y ? bus.y : bus.y + bus.h;
        g.appendChild(svgEl("line", { x1: cx, y1, x2: cx, y2, class: "wire" }));
      });
    }

    function renderNodes() {
      const g = document.getElementById("layer-nodes");
      g.innerHTML = "";
      for (const [id, n] of Object.entries(NODES)) {
        const st = GROUP_STYLE[n.group] || { fill: "#1e293b", stroke: "#64748b" };
        const groupEl = svgEl("g", { "data-id": id });
        const rect = svgEl("rect", {
          x: n.x, y: n.y, width: n.w, height: n.h, rx: 8,
          fill: st.fill, stroke: st.stroke, "stroke-width": 2,
          class: "node-rect", id: `node-${id}`
        });
        rect.addEventListener("click", () => {
          document.getElementById("explain-title").textContent = `${n.label} (${id})`;
          document.getElementById("explain-body").textContent = `所属分组：${n.group}。点击右侧图层可查看该元件在各课程中的高亮与数据流。`;
        });
        groupEl.appendChild(rect);
        const cy = n.h <= 36 ? n.y + n.h / 2 + 5 : n.y + n.h / 2 - 2;
        groupEl.appendChild(svgEl("text", { x: n.x + n.w / 2, y: cy, class: "node-label" }, n.label));
        if (n.h > 36) {
          groupEl.appendChild(svgEl("text", { x: n.x + n.w / 2, y: n.y + n.h / 2 + 16, class: "node-id" }, id));
        }
        g.appendChild(groupEl);
      }
    }

    function renderOverlays() {
      const defs = document.getElementById("svg-defs");
      const og = document.getElementById("layer-overlays");
      defs.innerHTML = "";
      og.innerHTML = "";

      // 重置底图边框
      for (const [id, n] of Object.entries(NODES)) {
        const rect = document.getElementById(`node-${id}`);
        if (!rect) continue;
        const st = GROUP_STYLE[n.group];
        rect.setAttribute("stroke", st.stroke);
        rect.setAttribute("stroke-width", "2");
        rect.style.filter = "none";
      }

      LAYERS.forEach((layer, idx) => {
        if (!activeLayers.has(layer.id)) return;
        const color = LAYER_COLORS[idx % LAYER_COLORS.length];

        const marker = svgEl("marker", {
          id: `arrow-${layer.id}`, viewBox: "0 0 10 10",
          refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse"
        });
        marker.appendChild(svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: color }));
        defs.appendChild(marker);

        (layer.highlight || []).forEach((id) => {
          const rect = document.getElementById(`node-${id}`);
          if (rect) {
            rect.setAttribute("stroke", color);
            rect.setAttribute("stroke-width", "4");
            rect.style.filter = `drop-shadow(0 0 8px ${color})`;
          }
        });

        (layer.arrows || []).forEach(([fromId, toId, label]) => {
          const nf = NODES[fromId], nt = NODES[toId];
          if (!nf || !nt) return;
          const p1 = getEdgePoint(nf, nt);
          const p2 = getEdgePoint(nt, nf);
          og.appendChild(svgEl("line", {
            x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
            stroke: color, "stroke-width": 3, "marker-end": `url(#arrow-${layer.id})`
          }));
          if (label) {
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2 - 8;
            og.appendChild(svgEl("text", {
              x: mx, y: my, fill: color, "font-size": 12, "font-weight": 600, "text-anchor": "middle"
            }, label));
          }
        });

        for (const [id, note] of Object.entries(layer.notes || {})) {
          const n = NODES[id];
          if (!n) continue;
          og.appendChild(svgEl("text", {
            x: n.x + n.w / 2, y: n.y - 8, fill: color, class: "note-badge", "text-anchor": "middle"
          }, note));
        }
      });
    }

    function renderSideDiagram(side) {
      const box = document.getElementById("side-diagram");
      if (!side) { box.style.display = "none"; box.innerHTML = ""; return; }
      box.style.display = "block";
      const rows = (side.nodes || []).map((name) => {
        const anchor = side.anchors && side.anchors[name] ? ` → [${side.anchors[name]}]` : "";
        return `<div style="padding:4px 6px;margin:4px 0;background:#1e293b;border-radius:4px;font-size:12px;">${name}<span style="color:#38bdf8;">${anchor}</span></div>`;
      }).join("");
      box.innerHTML = `<div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">抽象副图与硬件锚点</div>${rows}`;
    }

    function renderSidebar() {
      const list = document.getElementById("layer-list");
      list.innerHTML = "";
      if (LAYERS.length === 0) {
        list.innerHTML = '<div class="empty-tip">当前为第 0 课纯硬件底图，尚未添加课程图层。确认冻结后，从 L01 起每课将在此处自动出现开关。</div>';
        return;
      }
      LAYERS.forEach((layer, idx) => {
        const color = LAYER_COLORS[idx % LAYER_COLORS.length];
        const row = document.createElement("div");
        row.className = "layer-item" + (selectedLayerId === layer.id ? " selected" : "");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = activeLayers.has(layer.id);
        cb.addEventListener("click", (e) => {
          e.stopPropagation();
          if (cb.checked) activeLayers.add(layer.id); else activeLayers.delete(layer.id);
          renderOverlays();
        });
        const dot = document.createElement("span");
        dot.className = "layer-dot";
        dot.style.background = color;
        const txt = document.createElement("span");
        txt.textContent = `${layer.id} ${layer.title}`;
        row.append(cb, dot, txt);
        row.addEventListener("click", () => {
          selectedLayerId = layer.id;
          document.getElementById("explain-title").textContent = `${layer.id} ${layer.title}`;
          document.getElementById("explain-body").textContent = layer.explain || "";
          renderSideDiagram(layer.side);
          renderSidebar();
        });
        list.appendChild(row);
      });
    }

    document.getElementById("btn-zoom-cpu").addEventListener("click", (e) => {
      isZoomCpu = !isZoomCpu;
      e.target.classList.toggle("active", isZoomCpu);
      e.target.textContent = isZoomCpu ? "还原整机视图" : "放大 CPU";
      document.getElementById("map").setAttribute("viewBox", isZoomCpu ? "45 75 1100 460" : "0 0 1600 900");
    });

    renderZonesAndAxis();
    renderBaseWires();
    renderNodes();
    renderSidebar();
    renderOverlays();
  </script>
</body>
</html>
```

