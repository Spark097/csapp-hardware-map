#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const VALID_HARDWARE_IDS = new Set([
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
            for (const [nodeName, hwIds] of Object.entries(layer.side.anchors)) {
              if (!sideNodeSet.has(nodeName)) {
                errors.push(`${tag} -> side.anchors["${nodeName}"] 对应的节点不在 side.nodes 中`);
              }
              if (!Array.isArray(hwIds) || hwIds.length === 0) {
                errors.push(`${tag} -> side.anchors["${nodeName}"] 必须是非空硬件 ID 数组（例如 ["mem.dram"]）`);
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

if (errors.length > 0) {
  console.error(`[FAIL] layers.js 校验未通过（共 ${errors.length} 处错误）：`);
  errors.forEach((msg) => console.error(`  - ${msg}`));
  process.exit(1);
}

console.log(`[PASS] layers.js 校验通过：共 ${layers.length} 个图层，所有硬件 ID 均符合 22 元件冻结契约。`);
