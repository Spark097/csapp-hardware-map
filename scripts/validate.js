#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const WHOLE_VIEW_IDS = new Set([
  // CPU (8)
  "cpu.cu", "cpu.pc", "cpu.alu", "cpu.reg", "cpu.tlb", "cpu.mmu", "cpu.core2", "cpu.imc",
  // Cache (4)
  "cache.l1i", "cache.l1d", "cache.l2", "cache.l3",
  // 总线与主存 (2)
  "bus.sys", "mem.dram",
  // 中断与定时器 (2)
  "io.timer", "irq.ctrl",
  // I/O 子系统 (6)
  "io.bridge", "io.bus", "io.dma", "io.nic", "io.periph", "io.ssd"
]);

// 放大内存视图（图层写 view: "mem"）只能用这些 ID：左栏沿用 5 个整机元件，加上 11 个内存视图元件
const MEM_VIEW_IDS = new Set([
  "cpu.pc", "cpu.reg", "cpu.tlb", "cpu.mmu", "io.ssd",
  "vm.kernel", "vm.stack", "vm.mmap", "vm.heap", "vm.data", "vm.text",
  "pm.kernel", "pm.pagetable", "pm.aheap", "pm.atext", "pm.bpage"
]);

const rootDir = path.resolve(__dirname, "..");
const layersPath = path.join(rootDir, "layers.js");

if (!fs.existsSync(layersPath)) {
  console.error(`[ERROR] 找不到文件: ${layersPath}`);
  process.exit(1);
}

const source = fs.readFileSync(layersPath, "utf8");
let layers;
try {
  const sandbox = {};
  layers = vm.runInNewContext(`${source}\n;typeof LAYERS !== "undefined" ? LAYERS : undefined;`, sandbox, {
    filename: "layers.js"
  });
} catch (err) {
  console.error(`[ERROR] layers.js 语法错误: ${err.message}`);
  process.exit(1);
}

const errors = [];
const warnings = [];

// 与 index.html 的 estimateTextWidth 保持一致：ASCII 按 0.62 字宽，其他按 1.05 字宽
function estimateTextWidth(text, fontSize) {
  let w = 0;
  for (const ch of String(text)) w += /[\u0000-\u00ff]/.test(ch) ? fontSize * 0.62 : fontSize * 1.05;
  return w;
}
const CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳";
const LANE_LABEL_MAX_W = 104 - 12 - 8;   // 泳道步骤框宽度 92，左右各留 4
const LIMITS = { explain: 200, flowName: 20 };   // 注释、箭头标签是否拥挤由 scripts/check-render.js 实测

if (!Array.isArray(layers)) {
  errors.push("LAYERS 必须定义为数组（例如 const LAYERS = [];）。");
} else {
  const seenIds = new Set();

  layers.forEach((layer, idx) => {
    const tag = layer && typeof layer.id === "string" && layer.id.trim()
      ? `图层 ${layer.id}`
      : `LAYERS[${idx}]`;

    if (!layer || typeof layer !== "object" || Array.isArray(layer)) {
      errors.push(`${tag}: 图层项必须是普通对象`);
      return;
    }

    if (layer.view !== undefined && layer.view !== "mem") errors.push(`${tag} -> view 只能省略或写 "mem"`);
    const VALID_HARDWARE_IDS = layer.view === "mem" ? MEM_VIEW_IDS : WHOLE_VIEW_IDS;

    if (typeof layer.id !== "string" || !layer.id.trim()) {
      errors.push(`${tag}: 缺少有效的字符串字段 id`);
    } else if (seenIds.has(layer.id)) {
      errors.push(`${tag}: id "${layer.id}" 重复`);
    } else {
      seenIds.add(layer.id);
    }

    if (typeof layer.title !== "string" || !layer.title.trim()) {
      errors.push(`${tag}: 缺少有效的字符串字段 title`);
    }

    if (layer.explain !== undefined) {
      if (typeof layer.explain !== "string") {
        errors.push(`${tag} -> explain 必须是字符串`);
      } else {
        if (layer.explain.length > LIMITS.explain) {
          warnings.push(`${tag} -> explain 共 ${layer.explain.length} 字，超过 ${LIMITS.explain} 字建议上限`);
        }
      }
    }

    if (layer.highlight !== undefined) {
      if (!Array.isArray(layer.highlight)) {
        errors.push(`${tag} -> highlight 必须是数组`);
      } else {
        layer.highlight.forEach((id, i) => {
          if (!VALID_HARDWARE_IDS.has(id)) {
            errors.push(`${tag} -> highlight[${i}] 非法硬件 ID: "${id}"`);
          }
        });
      }
    }

    if (layer.arrows !== undefined) {
      if (!Array.isArray(layer.arrows)) {
        errors.push(`${tag} -> arrows 必须是数组`);
      } else {
        layer.arrows.forEach((arrow, i) => {
          if (!Array.isArray(arrow) || arrow.length < 2) {
            errors.push(`${tag} -> arrows[${i}] 格式错误，应为 [起点ID, 终点ID, 可选标签]`);
            return;
          }
          const [fromId, toId] = arrow;
          if (!VALID_HARDWARE_IDS.has(fromId)) {
            errors.push(`${tag} -> arrows[${i}] 起点非法硬件 ID: "${fromId}"`);
          }
          if (!VALID_HARDWARE_IDS.has(toId)) {
            errors.push(`${tag} -> arrows[${i}] 终点非法硬件 ID: "${toId}"`);
          }
        });
      }
    }

    if (layer.notes !== undefined) {
      if (!layer.notes || typeof layer.notes !== "object" || Array.isArray(layer.notes)) {
        errors.push(`${tag} -> notes 必须是键值对象`);
      } else {
        for (const key of Object.keys(layer.notes)) {
          if (!VALID_HARDWARE_IDS.has(key)) {
            errors.push(`${tag} -> notes["${key}"] 非法硬件 ID: "${key}"`);
          }
        }
      }
    }

    if (layer.terms !== undefined) {
      if (!layer.terms || typeof layer.terms !== "object" || Array.isArray(layer.terms)) {
        errors.push(`${tag} -> terms 必须是键值对象（{ 术语: "解释" }）`);
      } else {
        for (const [term, desc] of Object.entries(layer.terms)) {
          if (!term.trim() || typeof desc !== "string" || !desc.trim()) {
            errors.push(`${tag} -> terms["${term}"] 的术语名和解释都必须是非空字符串`);
          }
        }
      }
    }

    if (layer.flows !== undefined) {
      if (!Array.isArray(layer.flows)) {
        errors.push(`${tag} -> flows 必须是数组`);
      } else {
        layer.flows.forEach((flow, fi) => {
          const fTag = `${tag} -> flows[${fi}]`;
          if (!flow || typeof flow !== "object" || Array.isArray(flow)) {
            errors.push(`${fTag} 必须是对象`);
            return;
          }
          if (typeof flow.name !== "string" || !flow.name.trim()) {
            errors.push(`${fTag} 缺少有效的字符串字段 name`);
          } else if (flow.name.length > LIMITS.flowName) {
            warnings.push(`${fTag}.name「${flow.name}」${flow.name.length} 字，超过 ${LIMITS.flowName} 字（会显示在地图左上角横幅）`);
          }
          if (!Array.isArray(flow.steps) || flow.steps.length === 0) {
            errors.push(`${fTag}.steps 必须是非空数组`);
            return;
          }
          if (flow.lanes !== undefined) {
            if (!Array.isArray(flow.lanes) || flow.lanes.length === 0 || flow.lanes.some((l) => typeof l !== "string" || !l.trim())) {
              errors.push(`${fTag}.lanes 必须是非空字符串数组`);
            }
          }
          const laneCount = Array.isArray(flow.lanes) ? flow.lanes.length : 0;
          flow.steps.forEach((step, si) => {
            const sTag = `${fTag}.steps[${si}]`;
            if (!step || typeof step !== "object" || Array.isArray(step)) {
              errors.push(`${sTag} 必须是对象`);
              return;
            }
            if (typeof step.label !== "string" || !step.label.trim()) {
              errors.push(`${sTag}.label 必须是非空字符串（写「主语 + 动作 + 值」，如 "A load 5"）`);
            } else {
              if (/^[①-⑳]/.test(step.label)) {
                errors.push(`${sTag}.label「${step.label}」不要手写编号：页面会按顺序自动加 ①②③`);
              }
              const shown = `${CIRCLED[si] || si + 1} ${step.label.replace(/^[①-⑳]\s*/, "")}`;
              // 不填 lane 的步骤（场景、修法）画成横跨所有泳道的说明行，宽度按泳道总宽算
              const maxW = Number.isInteger(step.lane) ? LANE_LABEL_MAX_W : laneCount * 104 - 12 - 8;
              if (laneCount > 0 && estimateTextWidth(shown, 9.5) > maxW) {
                errors.push(`${sTag}.label「${step.label}」在泳道图里放不下（加编号后约 ${Math.round(estimateTextWidth(shown, 9.5))}px，上限 ${maxW}px），请缩短`);
              }
            }
            if (typeof step.text !== "string" || !step.text.trim()) {
              warnings.push(`${sTag} 缺少 text：「为什么」要写在 text 里`);
            }
            const hasEdge = step.from !== undefined || step.to !== undefined;
            const hasAt = step.at !== undefined;
            if (!hasEdge && !hasAt) {
              errors.push(`${sTag} 必须提供 {from, to} 或 {at: [...]}`);
            }
            if (hasEdge) {
              if (!VALID_HARDWARE_IDS.has(step.from)) {
                errors.push(`${sTag}.from 非法硬件 ID: "${step.from}"`);
              }
              if (!VALID_HARDWARE_IDS.has(step.to)) {
                errors.push(`${sTag}.to 非法硬件 ID: "${step.to}"`);
              }
            }
            if (hasAt) {
              if (!Array.isArray(step.at) || step.at.length === 0) {
                errors.push(`${sTag}.at 必须是非空硬件 ID 数组`);
              } else {
                step.at.forEach((id, ai) => {
                  if (!VALID_HARDWARE_IDS.has(id)) {
                    errors.push(`${sTag}.at[${ai}] 非法硬件 ID: "${id}"`);
                  }
                });
              }
            }
            if (step.side !== undefined) {
              const sideNodes = layer.side && Array.isArray(layer.side.nodes) ? layer.side.nodes : [];
              if (typeof step.side !== "string" || !sideNodes.includes(step.side)) {
                errors.push(`${sTag}.side 节点 "${step.side}" 不在 side.nodes 中`);
              }
            }
            if (step.lane !== undefined) {
              if (!Number.isInteger(step.lane) || step.lane < 0 || step.lane >= laneCount) {
                errors.push(`${sTag}.lane 索引 ${step.lane} 越界（需为 0..${Math.max(0, laneCount - 1)}）`);
              }
            }
            if (step.cross !== undefined) {
              if (!Number.isInteger(step.cross) || step.cross < 0 || step.cross >= laneCount) {
                errors.push(`${sTag}.cross 索引 ${step.cross} 越界（需为 0..${Math.max(0, laneCount - 1)}）`);
              }
            }
          });
        });
      }
    }

    if (layer.side !== undefined && layer.side !== null) {
      if (typeof layer.side !== "object" || Array.isArray(layer.side)) {
        errors.push(`${tag} -> side 必须是 null 或对象`);
      } else {
        const sideNodeSet = new Set();
        if (!Array.isArray(layer.side.nodes)) {
          errors.push(`${tag} -> side.nodes 必须是字符串数组`);
        } else {
          layer.side.nodes.forEach((n, i) => {
            if (typeof n !== "string" || !n.trim()) {
              errors.push(`${tag} -> side.nodes[${i}] 必须是非空字符串`);
            } else {
              sideNodeSet.add(n);
            }
          });
        }

        if (layer.side.edges !== undefined) {
          if (!Array.isArray(layer.side.edges)) {
            errors.push(`${tag} -> side.edges 必须是数组`);
          } else {
            layer.side.edges.forEach((edge, i) => {
              if (!Array.isArray(edge) || edge.length < 2) {
                errors.push(`${tag} -> side.edges[${i}] 格式错误，应为 [起点, 终点, 可选标签]`);
                return;
              }
              const [from, to] = edge;
              if (!sideNodeSet.has(from)) {
                errors.push(`${tag} -> side.edges[${i}] 起点 "${from}" 不在 side.nodes 中`);
              }
              if (!sideNodeSet.has(to)) {
                errors.push(`${tag} -> side.edges[${i}] 终点 "${to}" 不在 side.nodes 中`);
              }
            });
          }
        }

        if (layer.side.anchors !== undefined) {
          if (!layer.side.anchors || typeof layer.side.anchors !== "object" || Array.isArray(layer.side.anchors)) {
            errors.push(`${tag} -> side.anchors 必须是键值对象`);
          } else {
            for (const [nodeName, rawAnchor] of Object.entries(layer.side.anchors)) {
              if (!sideNodeSet.has(nodeName)) {
                errors.push(`${tag} -> side.anchors["${nodeName}"] 对应的节点不在 side.nodes 中`);
              }
              const isArr = Array.isArray(rawAnchor);
              const isObj = rawAnchor && typeof rawAnchor === "object" && !isArr && Array.isArray(rawAnchor.ids);
              if (!isArr && !isObj) {
                errors.push(`${tag} -> side.anchors["${nodeName}"] 必须是硬件 ID 数组或 { name: "组名", ids: [...] }`);
                continue;
              }
              if (isObj && rawAnchor.name !== undefined && typeof rawAnchor.name !== "string") {
                errors.push(`${tag} -> side.anchors["${nodeName}"].name 必须是字符串`);
              }
              const hwIds = isArr ? rawAnchor : rawAnchor.ids;
              if (hwIds.length === 0) {
                errors.push(`${tag} -> side.anchors["${nodeName}"] 硬件 ID 数组不能为空`);
                continue;
              }
              hwIds.forEach((hwId, i) => {
                if (!VALID_HARDWARE_IDS.has(hwId)) {
                  errors.push(`${tag} -> side.anchors["${nodeName}"][${i}] 非法硬件 ID: "${hwId}"`);
                }
              });
            }
          }
        }
      }
    }
  });
}

// 完整讲解：键必须是已有图层，[[flow:N]] 必须指向存在的流程，每课都应有讲解
const lessonsPath = path.join(path.dirname(layersPath), "lessons.js");
if (Array.isArray(layers) && fs.existsSync(lessonsPath)) {
  let lessons = {};
  try {
    lessons = vm.runInNewContext(`${fs.readFileSync(lessonsPath, "utf8")}\n;LESSONS;`, {});
  } catch (e) {
    errors.push(`lessons.js 语法错误：${e.message}`);
  }
  for (const [id, md] of Object.entries(lessons)) {
    const layer = layers.find((l) => l && l.id === id);
    if (!layer) { errors.push(`lessons.js 的 "${id}" 没有对应图层`); continue; }
    const used = [...md.matchAll(/^\[\[flow:(\d+)\]\]\s*$/gm)].map((m) => Number(m[1]));
    const total = (layer.flows || []).length;
    used.filter((n) => n >= total).forEach((n) => errors.push(`讲解 ${id} 引用了不存在的流程 [[flow:${n}]]`));
    for (let n = 0; n < total; n++) if (!used.includes(n)) warnings.push(`讲解 ${id} 没有引用流程 ${n}「${layer.flows[n].name}」`);
  }
  layers.forEach((l) => { if (l && l.id && !lessons[l.id]) warnings.push(`图层 ${l.id} 还没有完整讲解`); });
}

if (warnings.length > 0) {
  console.warn(`[WARN] 共 ${warnings.length} 条提醒（不阻止提交）：`);
  warnings.forEach((msg) => console.warn(`  - ${msg}`));
}

if (errors.length > 0) {
  console.error(`[FAIL] layers.js 校验未通过（共 ${errors.length} 处错误）：`);
  errors.forEach((msg) => console.error(`  - ${msg}`));
  process.exit(1);
}

console.log(`[PASS] layers.js 校验通过：共 ${layers.length} 个图层，所有元件 ID 均符合所在视图的契约（整机 22 个 / 放大内存 16 个），写法约定检查无错误。`);
