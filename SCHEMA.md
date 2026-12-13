# CSAPP 硬件底图数据契约（SCHEMA）

本项目采用「冻结底图 + 可叠加图层」结构：
- `index.html`：纯静态页面壳、冻结的 22 个硬件元件底图、运行期校验与交互渲染（**第 0 课完成后永久冻结，未经明确解冻指令不得修改**）。
- `layers.js`：唯一的数据文件，仅存放 `const LAYERS = [...]`，每学完一课在数组末尾追加一个图层对象。

---

## 1. 合法硬件 ID（共 22 个，永久冻结）

所有图层的 `highlight`、`arrows`（起点/终点）、`notes` 的 key 以及 `side.anchors` 的 value，必须严格使用以下 22 个 ID，不得增删或重命名：

| 分组 | 合法硬件 ID |
|---|---|
| **CPU（8）** | `cpu.cu`, `cpu.pc`, `cpu.alu`, `cpu.reg`, `cpu.tlb`, `cpu.mmu`, `cpu.core2`, `cpu.imc` |
| **Cache（4）** | `cache.l1i`, `cache.l1d`, `cache.l2`, `cache.l3` |
| **总线与主存（2）** | `bus.sys`, `mem.dram` |
| **中断与定时器（2）** | `io.timer`, `irq.ctrl` |
| **I/O 子系统（6）** | `io.bridge`, `io.bus`, `io.dma`, `io.nic`, `io.periph`, `io.ssd` |

---

## 2. 图层对象格式（`LAYERS` 元素）

```js
{
  id: "L04",                                    // 必填，唯一课程编号（字符串）
  title: "存储层次与缓存",                        // 必填，课程标题（字符串）
  highlight: ["cache.l1d", "cache.l2"],         // 可选，高亮的硬件 ID 列表
  arrows: [["cpu.reg", "cache.l1d", "读命中"]],  // 可选，[起点ID, 终点ID, 可选标签]
  notes: { "cache.l1d": "约 4 周期" },           // 可选，硬件 ID -> 元件上方短注释
  explain: "200 字以内的说明",                    // 可选，右侧栏文字讲解（命中 terms 时支持悬停提示）
  terms: { "周期": "CPU 时钟的一拍……" },          // 可选，右侧栏可折叠术语表，key 也会在 explain 中触发悬停提示
  flows: [                                      // 可选，凡是有先后顺序的过程都写进 flows，支持单步播放与键盘 ← →
    {
      name: "定时器中断 → 进程切换",
      steps: [
        { from: "io.timer", to: "irq.ctrl", label: "① 发中断", text: "倒计时到 0", side: "内核（内核态）" },
        { at: ["cpu.cu"], label: "② 判断时间片", text: "没用完返回原进程，用完了切换" }
      ]
    }
  ],
  side: null                                    // 可选，null 或抽象副图对象
}
```

### `side` 抽象副图对象（可选）

```js
{
  nodes: ["虚拟地址 VA", "页表项 PTE", "物理地址 PA"],
  edges: [
    ["虚拟地址 VA", "页表项 PTE", "查页表"],
    ["页表项 PTE", "物理地址 PA", "拼偏移"]
  ],
  anchors: {
    "页表项 PTE": { name: "页表存放在主存", ids: ["mem.dram"] },
    "虚拟地址 VA": { name: "地址翻译硬件", ids: ["cpu.mmu", "cpu.tlb"] }
  }
}
```

- `nodes`：副图节点名称数组（圆角矩形）。
- `edges`：`[起点节点名, 终点节点名, 可选关系标签]` 数组，起止节点须存在于 `side.nodes`。
- `anchors`：支持 `{ name: "手写组名", ids: [...] }`（副图节点下方显示 `⚓ 组名`），也兼容只写硬件 ID 数组的旧格式（旧格式下只显示 `⚓` 图标）；悬停或点击时左侧主底图对应的一组硬件元件会逐个高亮闪烁，并在组内元件之间以细虚线相连。

---

## 3. 校验方式

1. **命令行校验**（每次修改 `layers.js` 后、执行 `git commit` 前必须运行）：
   ```powershell
   node scripts/validate.js
   ```
2. **浏览器运行期校验**：双击打开 `index.html` 时自动执行 `validateLayers(LAYERS, NODES)`，若存在非法硬件 ID，会在控制台 `console.error` 输出详情，并在页面顶部弹出红色警告条。

---

## 4. 后续每课维护铁律

1. 不修改 `index.html`。
2. 仅将新图层对象追加到 `layers.js` 的 `LAYERS` 数组末尾。
3. 运行 `node scripts/validate.js` 确认零错误。
4. 凡是有先后顺序的过程，都写进 `flows`，不要只用文字描述；写 `flows` 时，如果某一步能对应到副图里的某个节点，就填上 `side` 字段。
5. 查看 `git diff layers.js` 并按 `<id>: <title>` 格式提交 commit。
