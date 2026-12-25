# Silver Girls 骨骼绑定、蒙皮与 CC0 动捕重定向全流程手册

本文沉淀「白银萌姬馆（Silver Girls）」五只角色（girl1 薇欧拉 Viola / girl2 露克丝 Lux / girl3 赤璃 Akari / girl4 青栀 Cyan / girl5 月眠 Luna）从静态无蒙皮 GLB 到带**三节五指骨链**、蕾丝/裙摆隔离蒙皮、CC0 走跑与 Stride 标准动作双轴对齐重定向、12 套原创 + 29 套 Stride 标准动作（共 41 套）烘焙与网页验收的完整管线、踩坑根因与可复现命令。

---

## 1. 文件与资产地图

| 路径 | 作用 | 注意事项 |
| --- | --- | --- |
| `SCR/static-glb-backup/girl1~5.glb` | 加指骨前的静态源网格（含 UV/法线/贴图索引） | 只读源网格。`SCR = C:/Users/Administrator/AppData/Local/Temp/dragonfall-lab-scratch` |
| `tools/skin_base_weights/girl1~5-weights.npz` | **加指骨前的底座蒙皮权重** `(Ji, Wf)`（4 影响，只有 30 根基础骨 0–29） | **不可变底座**，任何权重实验必须从这里重算，禁止在已含指骨权重的 npz 上迭代 |
| `tools/rig_girls.py` | `RigDef`（骨骼树、`fk`）、`PoseSolver`、`clip_spec`、`sample_clip`、`build_rigged_glb` | 30 根三节指骨在 hair 链之后追加，原有骨索引不变（`Hand_L`=8，`Hand_R`=15）；`sample_clip` 对 MoCap `walk/run` 追加手指预设轨道 |
| `tools/finger_joints.json` | 双手 5 指 × `[P0, Pa, Pb, P2]` 四点（三节指骨控制点） | `P0`=掌指关节 MCP，`Pa`=PIP，`Pb`=DIP，`P2`=末节骨尾（指尖肉垫内约 1.5% 弧长处）；格式长度 ≥4 走三节，3 点兼容旧二节 |
| `tools/finger_pose.py` | 三节指姿预设（`peace_R`/`cat`/`open`/`run`/`relax`）、`finger_chain_local_q`、`straight_align_q`、`apply_clip_fingers` | 支持四元组 `(sp, j0, j1, j2)` 显式逐节局部屈曲角（推荐）与旧三元组 |
| `tools/finger_weights.py` | `compute_finger_weights`：空间位置焊接一致 + 单指独占 + 轴向剖面伸缩单位分解权重 | 输出 `(top_idx uint8 (N,4), top_w float32 (N,4))`；自检含接缝一致性、跨指零泄漏、双手质量下限与 LBS 边伸长 |
| `tools/lux_lace_hybrid.py` | 露克丝（girl2）分层蕾丝/裙摆隔离蒙皮 `build_hybrid_lux_weights` | 内部调用 `compute_finger_weights`，动态 `rig.nb` 维度，兼容三节链 |
| `tools/mocap_walk.py` / `tools/mocap_run.py` | CC0 走/跑双轴对齐重定向（许可证 `tools/mocap_data/LICENSE-CC0.MD`） | 返回字典含 `'rot'`（键为**骨骼整数索引**）；`mocap_run` 另含 `'_lq_full'`，`mocap_walk` 不含 |
| `tools/render_clean_hand_views.mjs` | 只画 `Hand` 底权重 >0.6 三角面的纯手皮正交视图渲染器 | 彻底排除袖口、晶石装饰、木偶道具、另一只手与发丝背景遮挡 |
| `tools/finger_joints_rebuild.py` | 可复现三节四点骨轴自动重建（纯手皮连通块 + 首区间截口中点 + 稳健三维直线拟合） | `python tools/finger_joints_rebuild.py --out <path>`；替换正式 JSON 前须做四视角骨线叠画目检 |
| `tools/update_canonical_weights.py` | 由不可变底座 + `compute_finger_weights` 生成 canonical 权重 | 写 `assets/silver-girls/weights/girl*-weights.npz` |
| `tools/repack_silver_girls.py` | 打包正式 `assets/silver-girls/girl1~5.glb`（12 套原创 + 29 套 Stride 标准动作 = **41 套动作**） | g1/3/4/5 走 canonical；g2 走 `lux_lace_hybrid` + `expanded_mesh`；末尾自动追加 Stride 预重定向轨道 |
| `tools/export_stride_sources.mjs` | 从官方 `StrideCore.js` 采样 29 套标准动作世界骨点/四元数 + `plan` 元数据为 JSON | `node tools/export_stride_sources.mjs --stride <StrideCore.mjs> --out <export.json>` |
| `tools/stride_mocap.py` | Stride 源动作 → 五人 RigDef 双轴正交基对齐重定向 + 原地化/平台补偿/贴地/手指预设 | 生成 `tools/stride_data/stride_sources.npz` + `stride_manifest.json`；`build_rigged_glb` 自动调用 `get_baked_stride_clips` |
| `third_party/stride/` | Stride (MIT, jakey)、Motion Lab、Three 许可证与第三方声明 | 分发派生动作数据或 GLB 时必须保留该目录声明 |

骨骼数与动作数（当前正式 GLB 在真实页面 `modelInfo()` 实测）：

| 角色 | 骨骼数 | 指骨数（三节×双手） | 动作数（clipCount） |
| --- | --- | --- | --- |
| girl1 薇欧拉 | 60 | 30 | 41（12 原创 + 29 Stride） |
| girl2 露克丝 | 58 | 30 | 41（12 原创 + 29 Stride） |
| girl3 赤璃 | 60 | 30 | 41（12 原创 + 29 Stride） |
| girl4 青栀 | 54 | 30 | 41（12 原创 + 29 Stride） |
| girl5 月眠 | 60 | 30 | 41（12 原创 + 29 Stride） |

原 12 套动作键：`idle, walk, run, wave, heart, bow, dance, magic, jump, spin, peace, pose`（原样保留不变）。新增 29 套 Stride 标准动作键均以 `st_` 开头，详见 §11。

---

## 2. 一键复现与正式打包流程

仅修改指姿（`finger_pose.py`）时（权重不依赖姿势，无需重算）：

```bash
python tools/finger_pose.py          # 指姿自检（掌心方向、局部角误差、V 角 25°）
python tools/repack_silver_girls.py  # 烘焙 12 套动作并重打 5 只正式 GLB
```

修改指骨权重（`finger_weights.py`）时完整重算：

```bash
python tools/finger_pose.py
python tools/finger_weights.py             # 接缝一致性 / 跨指泄漏 / 双手质量 / LBS 边伸长自检
python tools/update_canonical_weights.py   # 写 canonical 权重 npz
python tools/repack_silver_girls.py        # 打包正式 girl1~5.glb（girl2 自动走 hybrid 蕾丝）
npm test                                   # 项目七项测试
```

若需重新推导三节骨点（一般不建议，正式 JSON 已目检定稿）：先用 `tools/finger_joints_rebuild.py --out <临时文件>` 输出到临时路径，做绑定姿态四视角骨线叠画目检 + 自检通过后再替换正式 `tools/finger_joints.json`，随后重跑 `update_canonical_weights.py` 和 `repack_silver_girls.py`。

---

## 3. CC0 动捕「双轴正交基对齐」重定向与 MoCap 手指轨道

### 3.1 双轴基对齐公式（防止腿骨翻转/走路畸形脚消失）

单向量最短弧对齐不约束绕骨轴扭转（twist），会导致大腿骨在特定相位翻转 ±180°。双轴对齐为源局部空间构造 Gram-Schmidt **正交归一**标架 `B_t`（主轴 `u`、极向轴 `v` 去 `u` 分量归一、第三轴 `w=cross(u,v)`），映射局部旋转矩阵 `M_s_local`：

```
q_al = mat_to_q( M_s_local @ B_t.T )
```

左右腿/臂极向参考方向分别按解剖外侧给定，不镜像共用同一向量。

### 3.2 行走（`walk`）与奔跑（`run`）的 MoCap 手指覆盖

- `sample_clip` 对 `walk`/`run` 分别直接调用 `mocap_walk.sample_mocap_walk` / `mocap_run.sample_mocap_run`（绕过 `clip_spec`）。**早期因此手指从未应用 `finger_pose` 预设**，`run` 里手指全程保持绑定直扇形。
- 现行 `sample_clip` 在 MoCap 返回后统一调用 **`_overlay_mocap_fingers(rig, name, res)`**：按每帧 `t` 相位调用 `finger_pose.apply_clip_fingers(rig, name, p, lqd)`，写入 `res['rot'][bone_index]`（`mocap_walk` 没有 `'_lq_full'`，必须直接基于 `res['rot']` 轨道数组累积，不可假设 `_lq_full` 存在）。
- 走/跑手指姿态：`walk` 用 `relax` 自然松曲，`run` 用 `run` 松握拳加 ±2° 正弦脉动。

### 3.3 奔跑鞋底贴地与四元数闭合

- 鞋底世界位置：`sole_world = wt[fb] + qrot(wq[fb], (an_r + off) - rig.pos[fb])`（**必须减去 `rig.pos[fb]`**，否则重复累加骨点坐标导致读数虚高 ~3cm）。贴地修正 `corr = clip(0.005 - sole_min, -0.12, 0.10)` 加到 `hips_arr[:, 1]`。
- 循环闭合误差按测地角（取 `abs(dot(q0,q1))`）判断：`q` 与 `-q` 是同一三维旋转，播放器 slerp 有 `dot<0` 取反处理。

---

## 4. 三节五指骨链绑定与指姿预设

### 4.1 三节链结构与参考原则

参考 Stride（Three.js 第三人称控制器，MIT，`https://patch.gg/jakey/stride`）文档的核心手部原则（仅借鉴设计原则，未复制其源码）：
1. **每根被驱动的手指需要三节相连指骨（"Each driven finger needs three linked bones"）**——两节链把全部弯曲压在单个中点关节形成方钩「鸡爪」；三节链分摊 MCP/PIP/DIP 三处旋转。
2. **拇指保持接近绑定姿态（"The thumb stays in its authored pose"）**——拇指不跟四指共用大角度通用弯曲硬折，只做轻微内收与轻度屈曲，避免横戳侧刺和拉扯掌蹼。
3. 走路/奔跑使用**松曲（loose curl）**而非死直或死拳，弯曲轴在局部标架推导。

每手 5 指 × 3 节 = 15 根，双手共 30 根：`{Thumb,Index,Middle,Ring,Pinky}{0,1,2}{_L,_R}`。
- `fn0`（近节）：parent = `Hand`，骨点 `(P0, Pa)`；`fn1`（中节）：parent = `fn0`，骨点 `(Pa, Pb)`；`fn2`（末节）：parent = `fn1`，骨点 `(Pb, P2)`。
- 定稿骨点分段比例约 **45% / 31% / 24%**（近节最长、远节最短，符合真实指骨比例，不是三等分）。
- 定稿长度实测（10 只手范围）：Thumb 链尾到尾 16.0–34.2 mm（均值三节 8.6/7.2/6.0 mm）、Index 33.4–40.4 mm（16.8/11.5/8.4）、Middle 39.7–46.4 mm（19.7/13.6/9.9）、Ring 29.2–38.7 mm（15.5/10.7/7.7）、Pinky 16.1–26.9 mm（9.9/6.8/4.9）。本模型为 Q 版短粗低多边形手（全手五指表面焊接后仅约 130 个独立空间顶点）。

### 4.2 手掌局部标架、掌心法向与局部四元数

`hand_rest_frame(rig, sfx)`：
- `d_mean`：四长指 `fn0` 方向均值单位向量；`u_lat`：`Index0 - Pinky0` 投影垂直 `d_mean` 平面后归一（指向桡侧/拇指侧）。
- `n_palm`（掌心朝外）：`_L` 取 `+cross(d_mean, u_lat)`，`_R` 取 `-cross(d_mean, u_lat)`（已用背/掌皮面片质心向量实证，`dot` 绝对值 >0.93）。
- 弯曲轴 `a_flex = normalize(cross(d0, n_palm))`：正角度绕 `a_flex` 旋转恒把骨轴往掌心方向拉（自检要求 `b0` 掌心投影 >0.12）。

**局部四元数规范**（骨节点绑定旋转为单位四元数）：
- 四元组 `(sp, j0, j1, j2)`：`fn0` 局部四元数 `lq[0] = qmul(qaxis(a_flex, j0), qaxis(a_sp, sp))`，`k ≥ 1` 时 `lq[k] = qaxis(a_flex, j_k)`（因绕同一 `a_flex` 轴旋转可交换，累计转角精确等于 `j_0+...+j_k`）。
- 三元组 `(sp, c_mcp, c_extra)` 兼容旧语义：局部角 `[c_mcp, c_extra/(n-1), ...]`。

**防「方钩 L 折」铁律：局部角递减（MCP ≥ PIP ≥ DIP）**。曾用 `PIP=62° > MCP=52°` 让中间关节折得比指根狠，结果侧视出现 90° 方折直角钩。改成递减角后三节分摊成顺滑 C 弧。

### 4.3 定稿预设（局部角 `(sp, j0, j1, j2)`）

- `peace_R`（比耶右手）：Index/Middle 用 `straight_align_q` 拉直对准 `cos(th)*d_mean ± sin(th)*u_lat`（`th=12.5°`，实测 V 角精确 **25.00°**；三节共线时 `fn1/fn2` 局部为单位四元数，烘焙自动省略恒等旋转轨道，属正常）；Ring `(0, 62, 52, 34)`、Pinky `(1.5, 64, 54, 36)`、Thumb `(-4, 12, 12, 8)`。
- `cat`（比耶左手猫爪）：Index `(0, 38, 32, 22)`、Middle `(0, 40, 34, 23)`、Ring `(0.5, 42, 35, 24)`、Pinky `(1, 44, 37, 25)`、Thumb `(-2, 12, 12, 8)`。
- `run`（松跑拳）：Index `(0, 32+p, 28+p, 20)`、Middle `(0, 34+p, 30+p, 21)`、Ring `(0.5, 36+p, 32+p, 22)`、Pinky `(1.5, 38+p, 34+p, 24)`、Thumb `(-2, 12, 12, 8)`，其中 `p = 2*sin(2π*phase)`。
- `open`（挥手张开）：Index `(-2, 6, 10, 5)`、Middle `(0, 7, 11, 5)`、Ring `(2, 9, 13, 6)`、Pinky `(4, 11, 15, 7)`、Thumb `(3, 4, 5, 4)`。
- `relax`（待机/走路松曲）：Index `(0, 28, 25, 16)`、Middle `(0, 30, 27, 17)`、Ring `(0.5, 32, 28, 18)`、Pinky `(1, 35, 30, 20)`、Thumb `(0, 7, 7, 5)`。

动作映射：`peace` → 右 `peace_R` + 左 `cat`；`run` → 双 `run`；`wave` → 右 `open` + 左 `relax`；`walk` 与 `idle` 等其余动作 → 双 `relax`。

---

## 5. 指骨精细蒙皮权重（解决「鸡爪尖刺 / 指缝拉片 / 手指连一块」）

### 5.1 四层根因（本次逐一定位并实证）

1. **UV/法线拆点导致同位置权重不一致（接缝撕裂成尖刺面片的元凶）**：源 GLB 约 17.6–20.2 万顶点焊接（0.05 mm 网格）后只剩约 7.5–8.0 万独立三维位置，大量顶点被 UV/硬法线拆成 2–3 份。底座权重在这些重合位置上最大相差 **39%（girl1）和 60%（girl2）**。若权重函数混入位置无关的 `Wd` 或随 `wH_old` 变化的系数，重合点会得到不同骨骼权重，一摆姿势接缝就崩成三角尖刺。
2. **跨指高斯串权重**：旧 `s_lat=5.5mm` 高斯让相邻指（中心距仅 10.6–13.8 mm）互相分到 10–50% 的 `fn1/fn2` 权重，指侧壁与指蹼被两根指骨同时拉扯，V 字张开时手指连一块并拉出面片。
3. **双手循环覆盖 bug（曾导致整只左手零指骨权重）**：对 `_L`、`_R` 顺序循环混合时写成 `Wg = (1-alpha)*Wd + alpha*Wl`（混回**原始底座 `Wd`**）。第二轮 `_R` 在 `_L` 手上 `alpha≈0`，直接把 `_L` 已算好的指骨权重整手刷回 `Wd`（左手指骨权重列全变成 0.0，左手变成刚性板）。**必须写 `Wg = (1-alpha)*Wg + alpha*Wl`（在当前累积结果上混合）**，并在自检里断言左右每根指骨质量下限 >3.0。
4. **骨点太短/偏离肉管**：旧链 `P2` 距真实指尖差 8–15 mm，拇指链只有 15 mm 缩在腕掌深部，半截拇指尖无骨可驱动；部分旧 `P2` 横向漂到邻指方向。三节链须沿真实指管中心从指根到指尖布点（见 §6）。

### 5.2 现行算法（`tools/finger_weights.py`）

1. **位置焊接分组**：按 `np.round(pos / 5e-5)` 唯一键分组（约 7.6 万组），组内平均底座密集权重 `Wd`、计算组均位置 `pos_u`。全部权重计算在 `pos_u` 上进行，最后 `W_full = Wg[inv]` 展开并用 `np.argsort(-W_full, axis=1, kind='stable')` 稳定排序取 top-4——**同一点坐标必得逐位相同的 `(Ji, Wf)`**（自检 `seam_L1_max = 0.0`）。
2. **单指独占 + 仅指蹼近端混合**：
   - 每指折线 `[pos(b0), pos(b1), pos(b2), tail(last)]` 用 `polyline_sd` 得弧长 `s` 与垂直距离 `d`；最近轴手指为 owner（`o1`），次近为 `o2`。
   - 次近份额 `w_2nd = 0.5*(1 - smoothstep(1.2mm, 3.6mm, d2-d1)) * prox_gate`，其中 `prox_gate = 1 - smoothstep(0.45*L0, 0.95*L0, s)`（过了 PIP 关节后邻指份额恒为 0）。因此在指干与侧壁上 `w_2nd=0`（100% 本指剖面），远端指骨 `fn1/fn2` **零跨指共享**。
3. **轴向剖面（同一截面环同一权重）**：对 `{Hand, fn0, fn1, fn2}`：
   - MCP 坡 `E(s) = smoothstep(-0.52*L0, 0.24*L0, s)`（拇指 `-0.55L0..0.25L0`），掌肉→指链在指根平滑过渡；
   - 指节伸缩单位分解 `f0=1-B1, f1=B1*(1-B2), f2=B1*B2`（行和恒等于 1、非负、C∞ 平滑），`B_j` 在累计关节弧长 `cum_s` 处 `±wj` 过渡，`wj = min(4.2mm, max(1.6mm, 0.30*min(L_prev, L_cur)))`。
4. **空间与底座衰减门**：`alpha = (1 - smoothstep(8.5mm, 16.5mm, d1)) * smoothstep(0.30, 0.70, wH_old)`，`Wg = (1-alpha)*Wg + alpha*Wl`。指肉全截面 `alpha=1`，手背在 16.5 mm 外平滑回到 `Hand` 底座，不污染手背与袖口。
5. 非负化、行和归一、修剪 `<0.8%` 碎权重后再归一，稳定 top-4。

### 5.3 实测指标

- 5 只模型 **`seam_L1_max = 0.00e+00`**（重合接缝顶点权重完全一致，物理上不可能再接缝崩刺）。
- **远端跨指泄漏 `distal cross-finger leaks = 0`**（指主权重 >0.55 的顶点上邻指 `fn1/fn2` 合计权重 >2% 的数量为 0）。
- 左右手每根指总权重质量均 >27（无任何一只手或一根指被清零）。
- 指皮 LBS 边伸长（`peace`/`run`/`wave`/`idle` 多相位）：`p99.5 = 2.78 ~ 5.84 mm`，**最大单边伸长仅 `3.90 ~ 8.04 mm`**（旧两节链尖刺期边拉长 26–47 mm）。剩余少量毫米级折面为该 Q 版低多边形手指环本身棱面，正常视角不可见。

---

## 6. 三节骨点提取方法演进与可复现管线

### 6.1 本模型上实测失败的路线（勿重走）

1. **3D 顶点邻接图连通域 / 薄切片 / 测地距离**：源网格 UV 拆点严重（5 千手部顶点经三角形边邻接只有 25 个互通）；按 0.05mm 焊接后全手五指表面独立顶点仅 ~130 个、环间距达 10–20 mm，半径图在 3mm 不连环、在 15mm 又跨指桥接。
2. **世界坐标 `.f32` 缓冲自算 `tgt` 或纯深度阈值**：`meta.json` 有真实相机 `camPos/tgt/up/halfH`，必须用它；且等深度切片切弯曲手掌会斜切指管，背景裙摆/发丝填充指缝。
3. **普通带背景正交剪影或骨点投影目检**：手边有晶石状装饰、girl4 周围有深色木偶手/十字架道具、另一只手在特定角度重叠入镜，二维肉眼看「哪个指管旁是哪根」极易错位一根（把旧 `Index0` 文字标签当独立参照也是坑：`RigDef` 的 `Index0` 就是从 `finger_joints.json` 读的，同源！）。
4. **射线截口中点配对的两大 bug**：① 把相邻命中簇均值 `mids[i], mids[i+1]` 重叠 `i,i+1` 配对，会把**指缝空气层**当皮肉厚度取中点（中点落空气）——必须不重叠两两配对 `(0,1), (2,3)`；② 用 `O + ...` 计算中点时重复累加距离项。且只能取**第一个**皮肉区间，不能向后跳区间（否则打到掌肉或后方道具把骨尾拉飞）。

### 6.2 最终有效方法（`tools/render_clean_hand_views.mjs` + `tools/finger_joints_rebuild.py`）

1. **只画纯手皮三角面**：渲染前把 `SkinnedMesh` 的 index 过滤为三个顶点 `wHand_base > 0.6` 的三角形，顶点数不匹配的网格直接隐藏；材质统一双面浅肤色。袖口、裙摆、晶石、木偶道具、头发、另一只手全部从画面中消失，得到干净五指剪影。正交相机近远裁剪面收窄到 `ctr` 前后 ±42mm，进一步防串层。
2. **四长指连通块平台**：对二值掩码 `mask & (Y_mm > ycut)` 扫 `ycut ∈ [-18, 8]mm`，每只手都有宽 15–26mm 的平台切出**恰好 4 个 ≥250px 连通块**。按 `sign(u_lat·right)`（拇指侧符号）把 4 块排序为 Index/Middle/Ring/Pinky，逐块求行质心 2D 中心线，指根外推 2.5mm、指尖取顶 3mm 像素均值。
3. **3D 中心线**：沿 2D 中心线取 30 个采样点打平行视线射线，用上述**首区间不重叠配对截口中点**求三维肉心点，做迭代垂直离群剔除（阈值 5→3.8→3mm）的三维稳健直线拟合，在 0/45%/76%/98.5% 跨度处布 `[P0, Pa, Pb, P2]`；若该视角内点 <16 或链长不在 14–58mm 自动回退下一候选视角。
4. **拇指**：在 `az=90` 侧视（拇指与主掌区间分离、轮廓不遮挡）提取「非主掌最大区间、宽度 2.5–20mm、与主区间空气间隙 ≥1.2mm」的孤立拇指行区间，取**最长连续整数行序列**（防止把上方其他指侧区间串进来导致链长拉飞），射线首区间中点 + 稳健三维直线拟合布四节点。
5. **目检**：四正交方位（0/90/180/270 等）绑定姿态 X 光叠画彩色骨点线，确认 50 条链全部在各自指管与拇指肉内后再锁定正式 JSON。

---

## 7. 露克丝（girl2）分层蕾丝/裙摆蒙皮隔离

1. **根因**：Blender 热权重让手腕奶白袖口/皮肤与酒红裙摆内衬在同一批顶点上同时绑定 `Hand` 与 `Hips`（底座 `Hand*wHips` 共顶 5644 个），抬手把裙摆内衬扯到手腕旁。**失败路线**：跨组拉普拉斯/调和平滑（渗权重拉垂丝）、宽空间包络重绑（拽整片裙幕）。
2. **正式方案 `tools/lux_lace_hybrid.py`**：折痕/长边切断三角壳连通切分（`<18000` 面小壳按平均 `wArm` 阈值 0.42 标臂/裙，大主壳局部投票 `big_f_thr=0.35`）→ 按 `(vertex, group_label)` 角点拆点隔离（仅新增 145 顶点，`pos/nrm/uv` 复制外观零变化）→ 组内独立拉普拉斯平滑 28 次 → 臂组 `0.3*WB + 0.7*原臂` 混合，酒红暗纹理（`lum<138`）把 92% `Hand` 转给 `LowerArm`。
3. 指骨权重由 `compute_finger_weights` 生成并严格掩码限制在臂组（`allowed_f`/`m_arm`），所有矩阵维度用动态 `rig.nb`（兼容三节链），裙组零沾染。效果：垂裙长刺消除，V 指缝无蕾丝遮挡，蝴蝶结留腕下。

---

## 8. 打包、GLB 轨道改写与动画采样注意事项

1. `build_rigged_glb(gid, out_path, fps=24, external_weights=None, expanded_mesh=None)`：露克丝必须同时传 `expanded_mesh` 与对应 expanded 顶点数的外部权重；其余角色传 4 影响 `(Ji, Wf)` 或不传（自动读 canonical npz）。`.packtmp` + `shutil.move` 原子替换。
2. **离线/实验性原位改写 GLB 动画轨道字节的正确方法**（曾踩大坑）：`raw = bytearray(open(path,'rb').read())` 是整个 GLB 文件字节，accessor `byteOffset` 是相对 **BIN 数据起点**的偏移，必须计算：
   `bin_start = 12 + 8 + struct.unpack_from('<I', raw, 12)[0] + 8`（JSON chunk 头 8 字节 + JSON 长度），在 `bin_start + bufferView.byteOffset + accessor.byteOffset` 处写入。漏加 `bin_start` 会把浮点写进 JSON 文本区（损坏文件或测试根本没改到动画）。写后必须重新读取并 `np.allclose` 断言轨道确实变化。
3. **Three/GLTFLoader 采样**：`action.paused=true` 配 `mixer.setTime` 会停第 0 帧。正确写法：`enabled=true; paused=false; setEffectiveWeight(1); mixer.setTime(0); a.time = frac*it.dur % it.dur; mixer.update(0); root.updateMatrixWorld(true)`。
4. **7100 预览服务归属**：当前 7100 监听进程是 Kimi 桌面客户端自身（`Kimi.exe server.mjs --host localhost --port 7100`）托管的预览服务（`no-cache`，serve 项目根目录，`/` → `/silver-girls.html`）。**不要为了测试去杀它**，直接在无头 Chrome 里访问 `http://localhost:7100/`（全新无头实例冷缓存自动拉新 GLB）即可。用户右侧已打开的标签页需 **Ctrl+F5** 强刷才会重新加载新 GLB 字节。

---

## 9. 验收清单与本次实测结果

### 9.1 离线自检

| 检查项 | 本次实测结果 |
| --- | --- |
| `python tools/finger_pose.py` | 10 只手三节局部角误差 <0.5°，掌心投影 `0.476–0.668` 全正，V 夹角全为 **25.00°**，nb=60/58/54 |
| `python tools/finger_weights.py` | `seam_L1_max=0.0`、远端跨指泄漏 `0`、左右每指质量 >27、指皮 LBS 边伸长 `p99.5 2.78–5.84mm / max 3.90–8.04mm` |
| `npm test` | 七项套件全部 PASS（rig / face / vitality / sword / ik / vale / duel） |

### 9.2 真实页面（7100）验收

- 页面钩子 `window.girlsLab`：`modelInfo()`、`lineup()`、`focus(i)`、`playClip(name)`、`setPaused(b)`、`setPhase(p)`、`view(kind)`。
- 动作按钮 DOM 是**按当前模式动态重渲染**的：合影模式 `#infoPanel button[data-clip]` 有 12 个；点击 `#cards .card` 第 `i` 张进入单人模式后重新渲染 12 个角色动作按钮。因此全量验收要循环点卡片进单人再抓按钮（不能一次 `$$('button[data-clip]')` 点完就以为测了全部）。
- **本次 7100 无头 Chrome 实测**：
  - 5 模型 `boneCount` = **60 / 58 / 60 / 54 / 60**，`clipCount` = 12，`isRigged` 全 true；
  - 合影 12 个按钮 + 5 个单人各 12 个按钮 = **72 次真实 DOM 点击**全部完成；
  - `pageerror` = **0**，非 favicon HTTP ≥400 = **0**。
- 清理纪律：只关闭自己 `browser.close()` 启动的无头浏览器；绝不杀非无头 Chrome（用户浏览器）与 `Kimi.exe` 托管进程。

### 9.3 海报产物

- `stills/peace-v-sign-5girls.jpg`：五人比耶正面海报（裁紧构图，五人 V 指分明）。
- `stills/lux-lace-peace-wave.jpg`：露克丝比耶 V 字与挥手张开双联（蕾丝/裙摆完好、张开五指分离）。
- `stills/finger-skin-weights-macro.jpg`：五人 V 字微距一排 + 猫爪/张开/松曲/跑拳微距一排对照。
- `stills/hand-multiview-check.jpg`：赤璃 `peace_R` / `cat_L` / `wave_R` 各 6 个方位（0–300°）多角度验收图。

---

## 10. 排障速查表

| 现象 | 优先排查 |
| --- | --- |
| 手背崩成三角扇尖刺、同点裂开 | 是否按 0.05mm 焊接位置分组并组内平均底座权重、稳定 top-4？检查 `seam_L1_max` 是否 =0 |
| 只有一只手手指完全不动、像硬板 | 检查 `finger_weights.py` 是否把累积式写成了 `Wg = (1-a)*Wd + a*Wl`（第二只手循环用旧底座覆盖前一只）；打印双手各指骨权重列总和与 LBS 轨道角度 |
| 手指连一块、V 字指缝拉丝 | 1) 叠画骨线透视图确认骨轴在各自指管且 Index 在拇指侧第一根（不是错位一根）；2) 检查跨指 `fn1/fn2` 权重是否为 0（`s_lat` 高斯串权重）；3) 检查 MCP 过渡带是否太宽 |
| 侧视蜷指像方钩 / 小横板 | 局部关节角是否 `PIP > MCP`？改递减局部角 `(sp, j0, j1, j2)` 使 MCP ≥ PIP ≥ DIP，并确认三节指骨链到位 |
| `run`/`walk` 手指保持张开不弯 | MoCap 分支绕过 `clip_spec`：确认 `sample_clip` 里 MoCap 返回后调了 `_overlay_mocap_fingers` |
| 跑步鞋底离地/穿地读数虚高 3cm | 鞋底坐标是否写成 `wt + qrot(wq, an + off - rig.pos[fb])`（漏减 `rig.pos[fb]`） |
| 原位 patch GLB 轨道测试全无效/文件坏 | 写偏移漏加 `bin_start`（JSON chunk 长度+头），写到了 JSON 文本区；写后必须读回 `np.allclose` 验证 |
| 微距截图全是第 0 帧 | `action.paused` 误设 true；用 `paused=false` + `mixer.setTime(0)` → `a.time=t` → `mixer.update(0)` |
| 页面改了但右侧浏览器没变 | 7100 是 Kimi 托管 `no-cache` 服务，需用户在标签页按 Ctrl+F5 强刷重新加载 GLB |


---

## 11. Stride 标准动作全集迁移（29 套标准动作）

来源：[Stride](https://patch.gg/jakey/stride)（`code_license: MIT`, `art_license: MIT`, Copyright (c) 2026 jakey；Motion Lab 源由 blendi 提供 MIT 声明），commit `26beb5d3061a98e4934db0aeba6e97ba8f402299`（release 0.2.3）。StridCore 采用纯 Three 内存骨架（`createMotionRig()`）即可在**纯 Node 离线**采样，无需浏览器或 WebGL。

### 11.1 迁移的 29 个标准动作构成

严格对应 Stride 官方 `standardClips()`（`standardActions()` 20 个 + `postureTakes()` 4 个）与 `gaitTakes()`（4 个步态），外加 Stride 源动作库 `actor.clips` 中的标准跳跃 `Jump` take（闭环时长 1.458s），共 **29 套**：

| 面板分组 | 键名（`data-clip` / GLB animation name） | 循环策略 |
| --- | --- | --- |
| 步态循环（4） | `st_idle`, `st_walk`, `st_run`, `st_sprint` | `loop: true`，原地化去漂移 + 精确首尾闭合 |
| 跳跃与蹲姿（5） | `st_jump`（标准跳跃，循环闭环），`st_crouchDown`, `st_crouchIdle`（循环）, `st_crouchWalk`（循环）, `st_standUp` | `crouchDown/standUp` 为 `loop: false` 演完定格；蹲深参数 `crouch = 0.72`（适配 Q 版长裙比例） |
| 转向与步法（10） | `st_turn_l45/r45/l90/r90/l180/r180`, `st_sidestep_L/R`, `st_backstep_L/R` | `loop: false` 原地转身保留 Hips 航向旋转，演完保持当前朝向 |
| 翻越与上下台（10） | `st_vault_L/R`, `st_climb_L/R`, `st_stepUp_L/R`, `st_stepDown_L/R`, `st_drop_L/R` | `loop: false` 水平去净位移，平台高度在后半程平滑补偿回地面 |

### 11.2 数据流与打包集成

1. `tools/export_stride_sources.mjs`：用 `createMotionRig()` + `lib.actor({style:{}})` 按官方 `writeActions` 相同采样法（`gaitClip`/`postureClip`/`actor.perform` + `actor.step`；跳跃走 `actor.seek('Jump', t)`）导出 22 根标准骨骼（`Hips, Spine, Spine1, Spine2, ..., LeftToeBase`）的每帧世界位置/四元数、静止 `rest_pos/rest_quat` 与 `plan.landing.y - plan.origin.y` 平台高差。循环采样 `n_per+1` 帧（含端点），非循环 `ceil(30*dur)+1` 帧。
2. `python tools/stride_mocap.py --import-json <export.json>`：写入 `tools/stride_data/stride_sources.npz`（~570KB）与 `stride_manifest.json`。
3. `tools/stride_mocap.py` `retarget_clip(rig, name)`：
   - **双轴正交基对齐**复用 `mocap_walk` 数学（`B_t` 目标静止骨轴基、`B_sw_rest` 源静止骨轴基、`q_al = quat(qs0_mat.T @ B_sw_rest @ B_t.T)`、`q_tw = qs * q_al`），源 `LeftArm` 世界旋转已包含肩部活动量（我们骨骼树无独立锁骨骨，肩部动作自然并入上臂）；`Spine` 映射源 `Spine1` 世界旋转、`Chest` 映射源 `Spine2` 世界旋转，恰好覆盖三段源脊柱而不重复计数。
   - Hips 位移按腿长比 `s_scale` 缩放：循环做**先线性去漂移再减起点**（`hx - hx0 - u*drift`），并在自检断言循环最大水平偏移 `< 0.35m`（踩坑记录：曾写成减未去漂移轨迹均值，导致人物整体偏离圆环 0.74m 呈“悬空直腿”假象）；非循环上台/攀爬/下落只在后半程 `smoothstep((u-0.5)/0.5)` 平滑扣除 `platform_dy`，前半程保留完整发力上跃弧线且收尾稳稳落地。
   - 两轮 FK 鞋底贴地上抬（只抬下穿地面的相位，腾空相自然留空）+ 手臂两趟轻平滑 + `0.5 rad/帧` SLERP 限速 + 半球符号连续 + 循环帧末精确复制首帧。
   - 三节指骨叠加自然预设：跑/冲刺/跳跃用 `run` 松曲，翻越/攀爬用 `cat` 轻握，其余用 `relax`。
4. `tools/rig_girls.py` `build_rigged_glb` 在原 12 套动画循环后调用 `get_baked_stride_clips(gid, rig)` 追加 29 条动画（每条含 `extras: { label, loop, source: 'Stride (MIT, jakey)' }`），因此 `repack_silver_girls.py` 单命令即可完整复现（girl2 露克丝同时经过 `lux_lace_hybrid` 蕾丝隔离，互不干扰）。

### 11.3 播放器与页面支持（`ClipPlayer` 非循环定格）

- `actors/glb-static.js` 解析动画时把 `a.extras.loop` 映射到剪辑对象 `loop` 字段。
- `actors/anim-player.js`：`loop === false` 时 `_sampleInto` 与 `update` 将时间钳制在 `[0, duration]`（演完停在最后一帧不跳回第 0 帧），其余剪辑仍照常循环；同按钮重复点击重置 `time=0` 重新播放。
- `silver-girls.html`：新增 `STRIDE_GROUPS`（4 组 29 个）合并进 `CLIP_LABEL`（右上角当前动作标签正常显示中文），在合影与单人面板各插入一个 `<details class="stride-box" id="strideLib">` 折叠库（展开状态 `strideLibOpen` 跨面板刷新保留），按钮复用 `data-clip` 由 `bindCommonActions` 统一绑定，支持五人同步齐跳 Stride 标准动作或单人逐个试动作。
- 验收注意：页面 `playClip(name, { phase, pauseAfter })` 用正面机位单帧截图判断跑步优劣会误导——跑步腾空相双脚本就离地，且正视角大腿向镜头前摆被裙摆缩短；验收跑姿应用 **3/4 或侧面机位 + 连续相位序列图**（已出 `stills/stride-locomotion-sequences.jpg` 与多角度验收脚本）。

### 11.4 本次迁移实测结果

- 离线：29 套动作 5 人重定向最大局部角速度限幅 **≤0.50 rad/帧（28.6°）**，循环闭合误差 **<0.05°**，采样鞋底最低点 y **≥0.0 mm**（不穿透地面），循环水平偏移 **<0.12m**（稳稳在圆环内）。
- `npm test` 七项套件全部 PASS。
- 7100 真实页面：5 模型 `boneCount` = 60/58/60/54/60，`clipCount` = **41**；6 个面板（合影 + 5 单人）各展开 Stride 折叠库后点击全部 41 个动作按钮 = **246 次真实 DOM 点击**全过；非循环动作以 4 倍速播放超过时长后 `time` 精确停在 `duration`（1.393s）不循环；`pageerror = 0`、非预期 HTTP ≥400 = 0、`__girlLoadErrors = {}`。
- 29 套动作在赤璃（girl3）与露克丝（girl2）两种体型/裙型上逐张全集出图目检通过。

### 11.5 新增海报产物

- `stills/stride-standard-actions.jpg`：29 套 Stride 标准动作全集在赤璃身上的实渲对照海报（含中文动作名与循环/定格标注）。
- `stills/stride-locomotion-sequences.jpg`：标准步行/奔跑/冲刺/标准跳跃四组连续相位序列（每组 6 帧）。
- `stills/stride-lineup-sprint.jpg`：五人全员同步疾速冲刺海报。


---

## 12. 打磨修正轮：左右转身方向、底座接缝权重平滑与自动回待机（实测记录）

### 12.1 左右转身方向修正

- 初版 `tools/export_stride_sources.mjs` 自定义 `turnSpecs` 给 `side:'right'` 也传了正 `angle`（Stride 官方 `standardActions()` 为 `side==='left' ? 1 : -1`），导致左右 45°/90° 转成了同一方向。修正后 `angle = (side==='left' ? 1 : -1) * deg * Math.PI / 180`。
- 数值验证（出货 GLB 内 Hips 世界旋转矩阵作用在静止脚尖朝前向量上）：`st_turn_l90` 结束时前向向量与解剖左向量 `UpperLeg_L - UpperLeg_R` 点积 **+0.961**（向左转），`st_turn_r90` 为 **-0.961**（向右转）。侧移左右（`d(left)` L 正 R 负）与后撤方向（`d(fwd)<0`）均经数值核对正确。

### 12.2 非 Lux 底座权重平滑 `tools/base_weight_smooth.py`

- 问题：底座 Bone Heat 权重在肩袖/领边桥接处有 2mm 相邻顶点权重断崖（一端 `UpperArm` 50%、另一端 0%），以及远离脚段（>0.11m）的 `Foot` 骨热离群权重。Stride 大幅度的攀爬/翻越/转体把这些边拉出 10–50 倍相对伸长。
- 方法：0.05mm 位置焊接合并同点底座权重 → 仅清除距脚/趾段 >0.11m 的 Foot/Toe 离群权重 → 在严格焊接三角边邻接图（不跨空气连接裙片）上跑 **8 步对称归一化拉普拉斯凸组合平滑** `W <- 0.5 W + 0.5 D^-1/2 A D^-1/2 W`（特征值 ∈ [0,1]，Dirichlet 能量严格单调递减），再送入 `compute_finger_weights`。
- **明确排除 girl2 露克丝**：她的蕾丝隔离依赖 `lux_lace_hybrid` 壳拆分权重，平滑会重新把裙蕾丝权重混入手臂（实测露克丝平滑后 p99 反而从 1.54 升到 1.94）。**失败教训记录**：非对称双边门控 Jacobi（`exp(-L1/τ)` 邻居权重不对称）平滑不稳定、会把跨层顶点权重混得更糟；跨肢体硬剔除再重归一也会把剩余冲突权重复放大——因此正式方案只用对称凸算子平滑 + 极保守 Foot 远点剔除。
- 出货 GLB 实测 LBS 边拉伸比（筛 ≥2mm 边，41 套动作抽样相位）：

| 角色 | p99 平滑前 → 后 | p99.9 平滑前 → 后 | 最大拉伸比前 → 后 |
| --- | --- | --- | --- |
| girl1 | 1.67 → **1.29** | 5.86 → **2.25** | 49.9 → **17.3** |
| girl2（露克丝，未平滑） | 1.55（保持原样） | 3.08（保持原样） | 50.7（原状态） |
| girl3 | 1.67 → **1.34** | 4.11 → **2.23** | 34.6 → **10.2** |
| girl4 | 1.29 → **1.26** | 2.38 → **2.09** | 18.3 → **10.1** |
| girl5 | 3.13 → **1.94** | 11.76 → **4.56** | 104.3 → **31.6** |

剩余最大倍数位于原本就几毫米长的极小衣饰边（绝对伸长几毫米），背面/旋转/冲刺四女视觉回归图确认发丝与裙摆完整无塌陷。

### 12.3 交互与细节打磨

- 蹲姿/起身 `arm_out_deg` 提至 10°（手臂外展净空，减少蹲姿手蹭裙摆前片）。
- 新增「演完自动回待机」开关（面板播放控制区 `btnAutoIdle`，默认关 = 演完定格）：`ClipPlayer` 非循环播到 `duration` 时触发一次 `onFinish`，开启时停留 0.6s 后以 0.45s cross-fade 回到 `idle`；关闭则一直定格。
- `girlsLab` 新增只读调试钩子 `bonePose(i, boneName)`（返回骨骼局部四元数/位置/当前剪辑/相位），便于自动化核对播放器采样。
- 本轮最终 7100 实测：`clipCount` = 41，**246 次真实点击且 174/174 个 `st_*` 点击逐一断言活动剪辑等于按钮 `data-clip`**；自动回待机开（播完回 `idle`）/关（保持 `st_turn_l90`）实测通过；`pageerror=0`、HTTP ≥400 = 0；`npm test` 七项 PASS。


---

## 13. 实时键盘操控模式（Stride 式舞台操控）

### 13.1 入口与退出

- 入口按钮：「Stride 标准动作库」展开区顶部和单人「机位与展示」区上方均有绿色描边按钮 `🎮 实时键盘操控 (WASD)`（`.js-manual-btn` 类选择器绑定 `toggleManual()`，避免同面板多个按钮重复 ID）。在合影模式点击会自动切入当前焦点角色单人模式再开启操控。
- 退出方式（全部自动干净复位）：按 **Esc**、再点操控按钮、点任意普通动作按钮、点左侧角色卡换人、点「返回合影」或「五人全员合影」。退出时恢复 `player` 速率 1、按当前模式 `applyLayout()` 复位站位与 `outer.rotation`、恢复地环 `pedestal` 显示、镜头切回正面预设并播放 `idle` cross-fade。
- 关键冲突隔离：在 `playAll`、`focusSolo`、`goLineup` 开头检查 `if (manualCtl.active) exitManual(...)`；手动操控内部切换步态直接调用 `e.player.play(...)`（不经过 `playAll`），因此手动步态循环不会自我触发退出，而用户点普通动作按钮又能立即接管并退出操控。

### 13.2 键位映射

| 按键 | 动作 | 对应 Stride 剪辑与参数 |
| --- | --- | --- |
| `W A S D` / 方向键 | 奔跑移动（相对相机地面方向） | `st_run`，水平速度 4.3 m/s，播放速率按步幅匹配 ≈0.86 |
| `Shift`（按住） | 疾速冲刺 | `st_sprint`，6.4 m/s，步幅匹配速率 ≈0.91 |
| `V` 或 `Ctrl`（按住） | 慢走 | `st_walk`，1.25 m/s，速率 ≈1.14 |
| `C`（按住，HUD 亦有蹲伏切换按钮） | 蹲伏 / 蹲走 | 静止 `st_crouchIdle`，移动 `st_crouchWalk`（0.95 m/s） |
| `Space`（点按） | 跳跃 | `st_jump`，锁定窗口 1.15s 内不被步态覆盖，窗口内可小幅前跳漂移 |
| `Q` / `E`（点按） | 原地左/右平滑转 45° | 控制器插值 `headingGoal ± π/4`，以 6 rad/s 上限平滑转过去 |
| 鼠标拖拽 / 滚轮 | 环绕视角 / 缩放 | 操控中只更新 `camGoal.target` 跟随角色，不覆盖用户 `yaw/pitch/dist` |
| `Esc` | 退出操控 | 复位站位与镜头、回 `idle` |

### 13.3 架构要点（避免 Hips 双重旋转陷阱）

1. **朝向由控制器独占**：移动与转身全部由 `e.outer.rotation.y = manualCtl.heading`（`heading` 在局部坐标内插值到移动方向 `atan2(mx,mz)` 或 `headingGoal`）驱动，动画剪辑只在局部空间做肢体动作。`st_turn_*` 剪辑本身含 Hips 航向旋转，如果边播 `st_turn_*` 边改 `outer.rotation.y`、播完又切回 `st_idle` 会把转向抵消或转两倍角——因此实时模式原地转身走控制器平滑插值，不用一次性转身剪辑。
2. **相机相对方向映射**：页面相机位于 `target + dist*(sin(yaw),...,cos(yaw))`，所以地面相机前方为 `(-sin(yaw), 0, -cos(yaw))`、右方为 `(cos(yaw), 0, -sin(yaw))`（yaw=0 时相机在 +Z 看向 -Z）。初始进入设 `heading=0`（朝 +Z）、`camGoal.yaw = π`（相机在角色背后 -Z 看向 +Z），用户按 W 即朝角色面朝方向前进。
3. **步幅-速率匹配防滑步**：`player.speed = clamp(moveSpeed * clipDur / sourceStrideDist, 0.45, 1.6)`，其中源周期步幅取自 Stride 导出实测（Walk 1.456m/1.333s、Run 3.236m/0.646s、Sprint 3.956m/0.563s、CrouchWalk 1.241m/1.5s），让位移速度与腿部倒腾节奏匹配。
4. **舞台边界与地环**：地板半径 11m，软边界限制角色在半径 8.5m 内；操控期间隐藏静态地环 `pedestal` 避免留在原地，退出恢复。

### 13.4 自动化实测结果（7100 页面真实键盘事件）

Playwright `keyboard.down/up/press` 逐项断言全过（`pageerror=0`、HTTP ≥400 = 0）：
- 进入后 `active=true`、初始 `st_idle`、HUD 显示；按 W 0.85s 位移 >3.7m（向相机前方 +Z）、`heading≈0`、`clip='st_run'`，松开 W 回 `st_idle`；
- `Shift+D` 进入 `st_sprint` 并沿相机右向位移；`V+W` 进入 `st_walk`；`C+W` 进入 `st_crouchWalk`，只按 C 不动为 `st_crouchIdle`，松 C 回 `st_idle`；
- `Space` 触发 `st_jump`，窗口结束后回 `st_idle`；`Q` 转 `+π/4`（0.7854 rad）、`E` 精确转回原点；
- `Esc` 退出后 `outer` 位置精确归 `(0,0)`、播放 `idle`、HUD 隐藏；操控中点普通按钮 `wave` 自动退出操控并播放 `wave`；操控中点角色卡换人自动退出操控。
- 展示截图存档：`stills/manual-control-hud.jpg`。

## 14. 奔跑发丝问题修复（露克丝发片远端脚骨权重 + Stride 发丝裙摆随动）

### 14.1 症状与根因（离线 LBS 定位）
用户实页观察露克丝奔跑截图：画面里有一道从发侧/手侧**直垂到地面以下的细长直线**，且奔跑时**双马尾发卷僵直不摆**。

1. **垂地长线根因 —— 发片壳误挂远端脚骨权重**：
   - 露克丝左侧一簇约 100–180 顶点的发片壳（绑定坐标 `x≈0.172..0.208, y≈0.82..0.88`，位于头顶侧面）在底座 Bone Heat 权重里挂了 **`Foot_R`（右脚）约 45% + `Head` 约 50%**。
   - `tools/lux_lace_hybrid.py` 原先只按臂/非臂壳隔离，把它标到 `non_arm_no_f`（组里包含 `Foot_R`），保留了这条远端误配权重。
   - 跑起来（`run` 与 `st_run` 均触发）右脚后蹬，把发片下端拽到模型空间 `y≈-0.30 ~ 0.35`，而上端仍绑在 `Head`（`y≈0.85`），同一壳内顶点上下分属头/脚 → 拉成约 50 cm 垂地长线。
2. **发卷僵硬根因 —— Stride 非映射骨零局部旋转**：
   - `tools/stride_mocap.py` 原先对所有未在映射表里的骨骼（含全部 `Hair_*`）令局部四元数 `lq = identity`，发骨完全静止，跑起来像硬壳。

### 14.2 修复方案
1. **远端脚权重双保险剔除**（`tools/base_weight_smooth.py` 新增 `remove_far_foot_weights_dense(Wd, pos, rig, max_d=0.11)`）：
   - 计算每个顶点到 `Foot_L/R, Toe_L/R` 骨段的最近距离，凡距离 > 0.11 m 的顶点，删除其全部 `Foot_*/Toe_*` 权重，剩余权重行内重归一（若某行会被清零则保留原行权重防 NaN）。**零跨壳平滑、零跨组混权重**，因此完全不会破坏露克丝蕾丝隔离与手指独占权重。
   - 调用点 1：`build_hybrid_lux_weights` 入口对 `Wd_base` 先剔除，再做壳标签与平滑投票，避免污染 `sub0` 等壳中心估计。
   - 调用点 2：`lux_lace_hybrid` 最终 top4 输出前对 expanded `Wf_d` 再剔除一次并重归一，兜住后续传播/细分可能引入的远端脚权重。
2. **Stride 动作发丝与裙摆随动**（`tools/stride_mocap.py` 在半球符号连续化之前插入）：
   - 先用当前 `lq_full` 与 `hips_pos` 做 `rig.fk` 预算每帧 `knee_lift`（双膝抬高量），让发摆与裙摆摆动跟腿部动作相位耦合。
   - `st_run` / `st_sprint`：直接复用原创 `mocap_run` 中已验证的 `hair_local_sway` 参数与裙摆公式（冲刺幅度系数 `sc=1.12`）。
   - `st_walk` / `st_crouchWalk`：采用 `mocap_walk` 裙摆公式 + 略强的走姿发摆；`st_idle` / `st_crouchIdle`：轻微呼吸级摆动。
   - 其余非循环/一次性动作：按类型给基础幅度 `base_amp` 乘平滑包络 `env = smoothstep(u/0.18) * smoothstep((1-u)/0.22)`（`u` 为进度），首尾归零，避免定格动作乱抖。
   - 随动写入后对循环动作强制 `lq_full[n_per] = lq_full[0]`、`hips_full[n_per] = hips_full[0]`，保证裙摆/发摆参与后首尾精确闭环（GLB 内实测首尾四元数夹角 `st_run`/`st_sprint` ≈ 0.0387°、`st_idle` ≈ 0.0354°，为导出精度级残差）。

### 14.3 验收结果
- 露克丝出货 GLB 中「距脚/趾骨段 > 0.11 m 却带 `Foot/Toe` 权重 > 1e-4」的顶点数实测 **0**。
- 离线渲染露克丝 `st_run` / `run` / `st_sprint` 共 18 个相位：垂地长直线 **100% 消失**，双马尾发卷随步伐明显摆动/甩动；蕾丝回归图（`peace` V 字、`wave` 张开手）蕾丝与裙摆完好。
- 7100 实页 Playwright 验证（`.lux-check/page_lux_test.mjs`）：5 人 `clipCount=41`、`boneCount=58`（露克丝），无 UI 拍 `st_run` 三相位与手动 `Shift+W` 疾速冲刺（6.40 m/s）画面均无长线，`pageerror=0`。
- 存档：`stills/lux-run-hair-fixed.jpg`；`npm test` 全套（rig/face/vitality/sword/ik/vale/duel）PASS。

## 15. 游戏本体接入与全新「白银图鉴」（2026-12-24 收官）

### 15.1 架构取舍
《龙城 · 逆月》原四位同行者（绫夜/白凛/烬羽/沧衡）使用 `Hip/Chest/Head` 自定义骨架 + `actors/sword.js`、`movement-v32.js`、`expression.js`、武器挂点与布料深度耦合，主模拟 `V` 硬编码 4 人。直接把 58 骨 GLB 硬塞入会污染剑刃命中与弹反内核。
因此采用**独立新角色模式 + 全新图鉴页**接入，与游戏既有的 `silk/`、`tide/`、`harbor/` 扩展风格一致，但拥有自己独立的 WebGLRenderer 与 UI，不抢占主游戏 RAF 与存档：
- `silver-play.html`（`silver/game.js` 等）：五人星门试炼可玩模式。主菜单 `l-DPLZU-zM_u1o-v39.js` 增加 `["silver","星门试炼 · 白银五姬"]` 菜单项、`switch(e)` 增加 `case"silver": location.href="./silver-play.html"`，页脚 `.folio` 增加 `./silver-codex.html` 链接；改完 bundle 必须同步重算 `index.html` 的 `integrity="sha384-..."`（否则浏览器 SRI 拦截主游戏脚本！）。
- `silver-codex.html`（`silver/codex.js` / `codex.css`）：全新白银图鉴；`cast.html` 顶部 HTML 加链接（不动其 JS bundle，无需改它的 SRI）。
- 注意：当前 7100 端口由 Kimi 自己的 `server.mjs` 进程占用（根目录是项目根，但 `/` 被映射到 `silver-girls.html`），所以新页面一律使用显式 `.html` 路径访问（`/silver-codex.html`、`/silver-play.html`），主游戏 `npm run dev`（`server.cjs`）由 Kimi 分配无冲突端口时 `/` 即为主菜单。

### 15.2 武器挂手骨的关键几何推导（踩坑记录）
最初按掌心法线 × 指轴推算垂直于前臂的刃轴（与前臂夹角 95°），导致抬手比耶/挥手时法杖像旗杆一样横穿脸部。正确结论是**剑刃轴与前臂基本共线**（手腕角约 20–30°）：
1. `forearm = normalize(Hand_R - LowerArm_R)`，`fDir = normalize(Middle1_R - Hand_R)`（均转换到 `res.group` 局部空间）。
2. 剑类 `yAxis = normalize(forearm * 0.68 + fDir * 0.32)`；**法杖/权杖类将 `yAxis` 取反**实现杖头朝上持握。
3. 横向护手轴取 `Index1_R - Pinky1_R` 垂直于 `yAxis` 的分量作为 `xAxis`，`zAxis = cross(xAxis, yAxis)` 正交化后 `xAxis = cross(yAxis, zAxis)` 保证右手系。
4. 四元数换算到 `Hand_R` 局部空间：`q_local = q_hand_in_gltf^-1 * q_basis_in_gltf`，`wg.scale = 1 / parentWorldScale`（骨世界缩放含 `holder` 的 `1.72/rawH` 缩放），使米制建模的武器在世界里是真实长度；`wg.position` 在骨局部单位下沿掌心偏移 `0.28 * (mid - hp)`（注意不要再除一次缩放）。

### 15.3 图鉴与战斗中的实战排障经验
- **异步竞态计数器必须初始化**：`selectChar` 用 `const req = ++this._selReq` 防旧异步覆盖新角色，若构造函数漏写 `this._selReq = 0`，`++undefined` 得 `NaN`，而 `NaN !== NaN` 恒真会让函数每次提前 return，现象是「模型已加载但遮罩不关、后续 UI 不刷新」。且 `page.on('pageerror')` **抓不到 unhandled promise rejection**，排障需 `window.addEventListener('unhandledrejection')` 或显式 `await fn()` 捕获。
- **叠比浮层会挡住舞台按钮**：叠比层覆盖舞台底部时需给 `.camera-bar` 显式更高 `z-index`（本例 `6` > `4`），否则 Playwright 与用户都无法点击机位按钮。
- **战斗动作层与下半身解耦**：`ClipPlayer.update` 每帧会覆写全部骨骼局部四元数，因此程序化上身挥砍/格挡/受击必须在 `player.update(dt)` **之后**用「当前骨世界四元数的逆 × 角色空间旋转轴」转局部增量右乘 `bone.quaternion.multiply(dq)`，天然支持边跑边打（跑打兼容）。
- **战技延迟结算用帧计时而非 `setTimeout`**：写入 `pendingSkills` / `gearVolleys` 数组在 `playing` 状态逐帧推进，避免暂停丢伤害或重开后旧计时器串入新局；Boss 被弹反时立刻跳出剩余扇区循环取消后续伤害。
- **镜头避障**：竞技场柱体与遗灯石座需对相机做水平推离（半径 1.7 m 内），避免角色贴柱战斗时画面被灯座占满。

### 15.4 验证结论
- `npm test` 八项全 PASS（含新增 `tests/silver.mjs`）。
- `npm run test:silver-browser` 7 阶段全过（主菜单 SRI 与新入口、旧图鉴跳转、图鉴 5 印章与 41/41 动作点亮+全收录徽章+刷新持久化+叠比+合影、五人全团移动/冲刺/蹲伏/动作抽屉/轻重击与战技伤害/遗灯补给/月眠战技/暂停、跨页 CTA），三页零 `pageerror`、零 console error、零 HTTP ≥ 400。

## 16. 深度打磨轮：真 CC0 剑术离线烘焙进 GLB、刀尖轨迹与骑士/圣堂重制

### 16.1 为什么不直接用游戏 `actors/sword.js` 套 58 骨少女骨架
游戏 `swordMotion` 的 `sword-frames.js` 每帧 20 个数由 `tools/bake-sword.mjs` 从 Quaternius UAL2 烘焙：
`[hipEuler(3), chestDeltaEuler(3), armR_upDir(3)+foreDir(3)+angle(1), armL_upDir(3)+foreDir(3)+angle(1)]`。
其中 `arm(48)`（offset 6）位于源胸腔 `-X` 侧 = 角色**右手臂**，`arm(24)`（offset 13）位于 `+X` 侧 = 角色**左手臂**；方向向量均从近端关节指向远端关节（肩→肘、肘→腕），且在去掉 T-Pose 相对旋转后的胸腔局部系里。但老游戏 `sword.js` 把源方向与旧骨架 `Hip/Chest` 局部四元数补偿和状态滞回限幅耦合在一起，换骨直接套会出现手不过胸、躯干偏转。因此直接写独立离线烘焙器 `tools/inject_battle_clips.py`。

### 16.2 离线烘焙与刃尖精确瞄准方法
1. **GLB 骨骼节点局部静息旋转全为单位四元数**（`build_rigged_glb` 只写 `translation`），所以骨局部坐标轴与模型轴一致（`+X` 左、`+Y` 上、`+Z` 前）。
2. **上肢双段方向对齐**：`qU = qfromvecs(u_rest, dU)` 把上臂肩→肘向量精确对齐源 `dU`；前臂在相对上臂的局部系里求 `qL = qfromvecs(v_rest, qinv(qU)*dF)`，使 `qU*qL*v_rest == dF` 严格成立（与臂长比例差异解耦）。接触相前适度肘伸展（`dF` 与 `dU` 混 38%）避免抱胸缩手。
3. **刃尖精确瞄准（关键）**：杖类武器建模时为了待机杖头朝上把 `yAxis` 取了反，导致其局部 `+Y`（水晶方向）在待机时与前臂反平行（实测夹角 168°–176°）。仅靠手腕小角度补偿永远修不正。做法是在 Python 中按与 `actor.js` 完全相同的公式算出武器局部刃轴 `v_blade_hand`（并已用浏览器导出 `tools/battle_data/weapon_local_axes.json` 交叉验证到小数点后 4 位一致），每帧根据刃向关键帧表 `BLADE_KEYS` 插值出目标刃向 `dBlade`（在 Chest 局部系），解腕局部四元数：
   `Q_UL = qU*qL`，`qW = qinv(Q_UL) * qfromvecs(qrot(Q_UL, v_blade_hand), dBlade) * Q_UL`。
   代入后 `Q_UL*qW*v_blade_hand == dBlade` 严格成立（Python FK 与浏览器 FK 均已校验误差 < 0.003）。
4. **握拳扣柄手指**：用 `finger_pose.finger_chain_local_q` 的 `grip` 预设（四指 MCP 56–68° 等曲率扣握 + 拇指内收压住食指），非循环动作首尾用 smoothstep 混入混出；`Hand` 旋转由瞄准解算覆盖，不会被 `st_idle` 垂手腕部姿态带偏。
5. **下半身弓步与力竭跪地**：以 `st_idle` 为底，叠加平滑包络驱动的前弓后蹬腿角与 `Hips` 前移/下沉，`cb_down` 单膝跪地经 FK 最低点搜索把膝/脚精确贴在绑定地面高度；非循环收尾混回待机基准（`cb_down` 保持末帧跪地）。
6. **幂等纯动画追加**：首次运行把干净 GLB 备份到 `assets/silver-girls/raw/pre_battle/`，每次从干净备份出发往 BIN 末尾 4 字节对齐追加新 accessor/bufferView/channel，保留原 41 条动画与网格/蒙皮字节不动，最终每份 GLB 共 **50 个动画**（体积只增约 0.2 MB）。
7. **离线重打包兼容注意**：`tools/repack_silver_girls.py` 是从 `rig_girls.build_rigged_glb` 全量重建，若以后跑全量重打或改动战斗动画，统一运行安全脚本 `python tools/rebuild_extra_animations.py`（按正确顺序先 `inject_battle_clips.py` 再 `ajian_retarget.py` 恢复全部 60 套）；切勿在已有 `aj_*` 时单独运行 `inject_battle_clips.py`，否则会把 `aj_*` 冲回 50 套。运行 `inject_battle_clips.py` 自带「干净备份不存在时若 GLB 已含 `cb_` 则报错」的保护，防止把脏备份当原稿；若重打过，请先删除 `assets/silver-girls/raw/pre_battle/girl{i}.glb` 旧备份再运行注入脚本即可把新重打结果作为干净底稿。

### 16.3 刀光与粒子避坑
- **刀光轨迹带宽度必须取自运动差而非整剑长度**：第一版 `BladeTrail` 把同一时刻 `baseY(0.1)` 与 `tipY(0.86)` 连成四边形，等于画了一块宽 0.76 m 的“剑形板子”，截图里像披风/蓝板盖在角色身上。改为只取靠近刃尖的窄段（`0.68` 到 `0.88/0.90` m，约 0.2 m 宽），相邻历史采样之间连成条带，宽度才来自刀尖真实位移，呈细亮刀弧。
- **假刀光月牙扇用细环加色叠加**：宽月牙（内半径 0.66R）半透明普通混合会像白纸扇挡住剑刃；改为窄环（内半径 0.92R）、`blending: 2`（Additive）、低不透明度渐隐。图鉴预览以真实刀尖轨迹为主，不再叠大扇面。
- **粒子方形纸屑问题**：`PointsMaterial` 默认无贴图渲染成正方块。在 `silver/vfx.js` 提供共享径向渐变圆点贴图 `getSoftDotTexture()` 并配合 `AdditiveBlending`（`blending: 2`），火花与场景星尘立刻变成圆形辉光粒子。

### 16.4 战斗手感与美术重制要点
- **软锁定与磁吸步**：`tryLight` 起招前 `_softFaceTarget` 在前方锥内找最近敌人转向并对 2.3–5.2 m 内目标做小幅磁吸前踏；命中判定时间改为各 `cb_*` 动作真实接触相位 × 播放时长，刀光在命中帧触发。
- **碰撞分离**：`_resolveBodySeparation` 每帧保证角色与敌人中心距不小于 `0.38 + e.radius*0.88`（角色承担 78% 推离），防止敌人贴身穿过玩家挡镜头；默认跟随镜头俯仰角提高到 0.36 越过敌人肩膀。
- **受击/格挡/倒地原生动作链**：`J` 播 `cb_slash1/2/3`，`K` 播 `cb_heavy`（返星增益时改播 `cb_thrust` 突进刺），`F` 播 `cb_guard`，受击播 `cb_hit`，倒地播 `cb_down` 定格，救援/复活播 `st_standUp` 起身，站立戒备自动回 `cb_idle` 循环。AI 同伴普攻也播放原生 `cb_*` 并发出刀尖轨迹。
- **敌人与圣堂美术**：`silver/knight.js` 独立构建高细节黑铁骑士（注意纹理乘色规律：灰度贴图会再乘材质 `color`，`color` 太暗会让甲片成一团黑，骑士主甲 tint 需给到 `0x9aa8cc~0xb8c4e4` 才能出金属拉丝与金饰层次）。圣堂加入自发光彩绘玻璃尖拱窗（`emissiveMap` + `alphaTest` 透明拱外区域）、水晶吊灯暖色点光、黑白金大理石星盘地面与蔷薇花瓮。
- **图鉴叠比专业对齐**：`enterCompareVisual` 采样原画左上角底色设给场景背景并隐藏深色地贴，扫描行像素差提取立绘人物上下包围盒，`_alignCompareStep` 用投影反算相机 `dist/ty` 使 3D 头脚与立绘头脚屏幕坐标重合（用户拖动/缩放时停止自动对齐）；新增 `exportPhoto()` 导出带金框与角色署名的 PNG。

### 16.5 验证
- `npm test` 全 8 项 PASS（`tests/silver.mjs` 更新为校验 50 个剪辑、9 个 `cb_` 来源标签、30 指骨等）。
- `npm run test:silver-browser` 7 阶段全过：新增断言 J 轻击实际播放 `cb_` 剪辑、F 弹反播放 `cb_guard`、图鉴「实战剑术 9」筛选按钮数 = 9 且不影响 41 主线收录、点击「壁纸」触发 PNG `download` 事件、叠比时地贴隐藏且场景背景为亮底。三页零 `pageerror`/console error/HTTP ≥ 400。
- 真人节奏输入仿真（每 0.4 s 一击、自动接近）7 秒内 9 次出招命中 8 次、击倒 1 敌、玩家正常受反击掉血，证明软锁定与碰撞分离有效。

## 17. 主游戏本体换人：五位少女替换同行者 + 原四人转为场景 NPC

### 17.1 可复现入口与备份约定
`python tools/integrate_silver_main.py` 将所有对压缩 bundle 的修改集中管理：首次运行把当时的 bundle 备份到 `tools/.bundle_backup_main/`（注意：`l-DPLZU` 的备份保留了之前「星门试炼/白银图鉴」菜单项，这是想要的底稿），每次重跑都从备份读取并重打，天然幂等。改完带 SRI 的脚本必须同步重算 HTML 内 `integrity="sha384-..."`：
- `index.html` ↔ `l-DPLZU-zM_u1o-v39.js`
- `cast.html` ↔ `l-B3xyq1-dn29P-v39.js`
- `l-MxOZSDh5AYPn-v39.js`（`makeView`）与 `l-jxrfwNPrmWvy-v39.js`（sim）均为动态 `import()`，无 HTML SRI。

### 17.2 模拟与选人层（`l-jxrfw` / `l-DPLZU`）
- `hero` 索引 0–4 固定映射 `[薇尔拉, 露克丝, 赤璃, 月眠, 青栀]`，对应 GLB 角色 id `[1, 2, 3, 5, 4]`（`actors/legacy-heroes.js` 导出 `HERO_INDEX_TO_GIRL_ID` 常量，bundle 内使用等价内联表）。
- 模拟 `u` 元数据扩为 5 项，原有技能类型分支刚好契合少女气质：`0` 起手免伤连斩→薇尔拉；`1` 霜潮冻结→露克丝；`2` 破韧重击→赤璃；`3` 群疗+长弹反（`3===e.hero` 分支）→月眠；新增 `hero 4` 在 `M` 技能表补第 5 项四段齿轮斩并把 `0===e.hero` 起手免伤改为 `(0===e.hero||4===e.hero)` 给青栀。
- 模拟 `players` 上限本就是 `.slice(0,2)`，双人 `We` 强制两不同索引，因此 **1 份/角色的池实例（共 5 实例）即可覆盖全部单人/双人组合**。
- `Ct()` 选人卡改用 `CARD_ART(a)` 输出 `concepts/girl{id}-front.jpg` 全幅立绘（沿用 `.card .portrait` 的 `z-index:-2` 与 `.mists` 渐变叠字），`index.html` 注入 `.choose .cards{grid-template-columns:repeat(5,...)}` 覆盖原 4 列 CSS；`F(e)` HUD 头像用离线渲染的 3D 头像 `art/silver-portraits/g{id}.webp`。
- `Ut` 中衣橱预加载固定传 `[0,1,2,3]`，保证老四人 NPC 的 `createHero` 所需 outfit 全部就绪（不依赖当前选中的新角色索引）。
- 老 `cast.html` 与其 `createStudio`（`l-B3xyq1` 和 `l-0R9e`）原本也从 `l-jxrfw` 导入 `H`（即 `u`）。为避免 `u` 扩成 5 人后老图鉴出现第 5 个坏按钮/元数据错配，这两处改为导入 `actors/legacy-heroes.js` 的 `LEGACY_HEROES`（原四人完整数据快照），`cast.html` 更名「故人图鉴」，保留原四人完整 3D 试演。绸廊/船坞菜单写死 `[2,0,1,3]`，天然只选前 4 位少女且不越界。

### 17.3 主游戏视图玩家角色接口契约（`l-MxOZ` `ie(t)`）
`ie(t)` 在 `t.type` 为空（玩家）时改调 `createSilverGameHero(t.hero, s)`（`s` 为场景），同步返回池内实例；异步 GLB 加载通过把 `preloadSilverHeroes()` 并入 `makeView.ready` 的 `Promise.all` 解决——`Ut` 必等 `Ve.ready` 后才 `bind`，因此 `ie` 内全部同步可用。

老 `createHero` 返回对象被 `makeView` 消费的字段（务必全部满足，漏一个就会被 `Ut` 的 `catch` 静默降级到「月庭绘卷」2D 模式！）：
1. `root`（`THREE.Group`，主游戏每帧写 `root.position`、`root.rotation.y`、`root.visible`，适配器绝不覆写）。
2. `animate(dt, time, playerState, camPos, players)`：
   - 非循环战斗状态（`light/heavy/skill/dodge/parry/hurt/heal/down`）用**相位锁帧**：切换剪辑 `play(clip, 0)`（fade 必须为 0，否则 `fadeT` 不推进永远停在 from 快照！），`paused=true` 后手动设 `player.time = phase * duration` 再让 `SilverActor.update(dt)` 走 `_apply`（paused 下仍调用 `_apply` 且推进刀光轨迹）。
   - 循环状态（`idle/run/sprint`）用 `play(clip, 0.14)` + 自由推进速度。
   - 普攻 `cb_slash1/2/3`、重击 `cb_heavy`、格挡 `cb_guard`、受击 `cb_hit`、倒地 `cb_down`（末帧跪地定格）、战技按人映射（青栀 `spin` 旋刃、露克丝/月眠 `magic`、薇尔拉 `cb_slash3`、赤璃 `cb_heavy`）。
3. `contacts` **必须是可迭代数组**（脚步扬尘模块执行 `for(const r of t.contacts)`，漏掉会抛 `TypeError: t.contacts is not iterable` 触发降级绘卷——踩坑实证）。提供 `[]` 即可安全跳过。
4. `dispose()` **非破坏释放**（`makeView.bind` 会调 `node.dispose()` 并 `scene.remove(root)`，随后重新 `s.add`；池实例不能真 dispose 掉 GLB 资源，只设 `inUse=false`、隐藏并清刀光）。Three 的 `Skeleton.dispose()` 会把 `boneTexture` 置 `null`，跨场景 GPU 纹理/骨骼纹理可由 Three 自动重建（已核实源码 `boneTexture=null`）。
5. `blades`（可选）：在主游戏原生刀光与命中火花中需要 `[{ sword: anchorObj3D, a: -1 }]`，其中 `anchorObj3D` 为武器组子节点且 `anchorObj3D.userData.tip = new Vector3(0, tipY, 0)`（`userData.tip` 必须存在，主游戏 `La` 直接 `.clone()` 它）。
6. `wisps` / `probe` / `cloth` / `expression` 在主游戏中均走可选链或仅在 `r.type` 分支访问，提供 `null` 或省略即可。

### 17.4 跨场景池复位与 NPC 生命周期踩坑
- 每次从标题重新开局，`Ut` 会新建 `makeView` 场景并重新 `bind`。旧场景的 `ot` 列表在新场景里为空，旧池实例的 `inUse` 标记不会被新场景清掉，导致出现「两个实例同时 inUse」。解法：`beginSilverHeroSession()` 在新 `makeView` 初始化时把所有池实例 `inUse=false` 并隐藏，只属于当前会话新 `ie` 出的实例会重新点亮 `inUse`。
- 同理，旧 `makeView` 的 NPC DOM 覆盖层若只 append 不清理，会在下次会话留下冻结的旧名牌（实测风鸣原出现两个烬羽标签）。解法：`installSilverNPCs` 创建前先 `document.getElementById('silver-npc-overlay')?.remove()`，并把 `silverNPCs.dispose()` 挂进 `makeView.dispose()`（注意 `silverNPCs.dispose(); const t = ...` 语句分号分隔，不要用逗号接 `const` 声明导致 SyntaxError）。

### 17.5 NPC 场景摆位几何原则
- 地面高度用主游戏视图的地面函数 `Pt(x, z)` 贴合（风鸣原听风驿地面海拔约 `y=7.83`，不是 `y=0`！直接用 0 会让 NPC 埋进土里或飘空）。
- 风鸣原听风驿玩家出生在 `(-121.5, -55)`，相机在 `(x≈-120.8, z≈-49.8)` 距玩家仅约 5.3 m。若把 NPC 摆在 `z=-51~-53`（玩家与相机之间），离镜头只有 1.9 m，会变成一个巨大的背影挡住玩家。正确做法是把迎宾弧线放在玩家前方（`z=-56.5` 到 `-58.5`，离相机 ≥6.7 m）并控制横向张角在视野内。名牌/气泡高度按索引交错（`2.05 + (i%2)*0.32`）并收窄气泡宽度，避免并排台词互相压字。

## 18. 参考 Ajian Motion 引入 10 套全身 MIT 动作（GLB 达 60 套）

### 18.1 许可边界（重要）
Ajian Motion 采用分层许可（见 `vendor/AJIAN-NOTICE.md`）：
- **MIT**：程序源码、示例动作（`examples/*.json`）、51 关节开放骨架模式（`rig.json`）、用项目自带输入经引擎生成的独立动作数据（JSON/BVH 轨迹）。
- **非商业人物专有协议**：阿笺 AC02 角色模型（`Ajian-AC02.ajian` 及嵌入 `Start.html` 的内容）——**本项目未下载、未加载、未嵌入任何阿笺人物文件**。克隆仓库（源码版本身就不含人物文件）在导出数据后已整体删除，仓库只保留 MIT 源轨迹 JSON、骨架 schema 与许可文本。

### 18.2 坐标与左右侧约定（易踩坑）
文档写「`+X` 指向人物自己的右方」，但 `rig.py` 实际静止坐标里 `leftUpperArm` 在 `x=-0.116`、`rightUpperArm` 在 `x=+0.116`（左标签在负 X）。少女骨架恰好也是 `UpperArm_R`（右手）在 `-X`、`UpperArm_L` 在 `+X`。因此脚本**按空间 X 正负号配对并在运行时用 `assert` 校验**：少女 `_R`（x<0）映射 Ajian 负 X 组（`7/8/9` 手臂、`69/70/71` 腿，即源 `left*` 标签），少女 `_L`（x>0）映射正 X 组（`33/34/35`、`83/84/85`）。不要按名字里的 left/right 字符串映射！

### 18.3 解包与全身重定向公式
- 源 207 列数据（3 骨盆 xyz + 51 局部四元数 xyzw 相对 `bind`）向量化经 `D[k] = D[h] @ B[h] @ Q[k] @ B[k]^T` 解出世界旋转矩阵，`D_rest` 同理；世界旋转差 `deltaWorld = D[j] @ D_rest[j]^T` 转为四元数映射到少女躯干/颈/头/手/脚：`q_local = qinv(Q_parent_world) * q_world_des`（按拓扑序单遍同时算 `world_q`/`world_p`，父节点必先算）。
- 腿部用源世界脚踝目标 `P_ankle`（按少女髋高/源髋高比 `s_pos` 缩放并叠加到少女绑定脚踝位置）与源膝盖垂直于髋踝弦的极向量做解析双骨 IK（余弦定理求膝点），并用垂直可达高度上限迭代下调 `Hips` 高度 3 次保证脚踝目标不被拉直破坏——膝盖方向和贴地稳定性远优于单纯方向叠加。
- `Hips` translation 写入 GLB 轨道，因此单步类动作保留真实位移；重播时图鉴 `playClip` 先把 `actor.outer.position` 归零。

### 18.4 轨迹后处理经验
- 示例轨迹里混有长距离行进（`run-hello` 原地骨盆前进 8.44 m）和进场走近道具的前导段（`raise-cup` 起始骨盆在 z=-2.34 先走 2.3 m 才拿杯）。处理：`in_place` 轨迹同时从髋部与脚踝目标扣除线性净位移 `(end-start)*p`（保留下肢相对倒腾和垂直起伏），循环动作末 10% 帧平滑混回第 0 帧并复制末帧实现精确闭环（`aj_run_wave` 成为唯一 `loop:true` 的 Ajian 循环）；`aj_pickup` 先按阈值裁掉走到 z≈-0.35 之前的接近段再 `in_place` 归零残余漂移。
- 高频片段自动裁窗：`chop-wrist` 用滑动窗口求右手腕速度积分，自动选出速度积分最大的 2.9 s 核心段（避开前 1.2 s 预备段）。

### 18.5 验证
- 五份 GLB 各含 60 套动画（41 原创/Stride + 9 Quaternius 剑术 + 10 Ajian 全身动作），`aj_run_wave` 为循环、其余 `aj_*` 为非循环定格，`extras.source` 含 `Ajian`。
- `npm test`、`npm run test:silver-browser`（新增 Ajian 筛选 10 按钮、`aj_sword_salute` 播放且 `seenClips` 保持 41 不变）、`npm run test:main-silver`（60 动作 GLB 下主游戏换人依旧零报错）全部 PASS。

## 19. 主游戏选人 Cover Flow 动态轮播（月门星象仪风格 + 240Hz 弹簧物理 + 96 帧 Canvas 转台）

### 19.1 几何参数与连续横向间距
- 舞台 `perspective: 1500px`、`perspective-origin: 50% 44%`，卡片为拱形月门轮廓（`border-radius` 上半径等于半卡宽）+ 内层描金细线 + 拱顶徽章/刻字。卡片尺寸按视口宽高双向约束（`--cf-w` / `--cf-h`），保证在 1280×720 与 1920×1080 下底部操作区都不溢出、不压简介栏。
- 偏移 `d = i - pos`：`rotateY = clamp(-37*d, -52, 52)`、`translateZ = -112*ad - 12*ad²`、`ty = min(14, 3.2*ad²)`、`scale = 0.93^ad`、`zIndex = 300 - round(20*ad)`；横向间距使用奇函数平滑映射 `x(d) = step2*d + (step1-step2)*tanh(d)`（`step1 = 0.79*cardW`、`step2 = 0.57*cardW`，乘舞台宽度系数），在中心导数连续，杜绝分段线性间距在跨过整数卡位时的横向速度折点。`ad > 2.78` 设 `visibility:hidden` 并关闭 `pointer-events` 与 `tabIndex=-1`、`aria-hidden=true`；`tabIndex` 采用漫游 tabindex（仅焦点卡为 0）。

### 19.2 240Hz 定步长弹簧与拖拽手感
- **不依赖 CSS transform transition**：卡片 `transition` 只保留 `border-color` 与 `box-shadow`，`pos/vel/targetPos` 全部由 JS 固定 `h=1/240s` 半隐式欧拉子步进积分（`K=310, C=31`，轻微阻尼比约 0.88 带来约 1% 微过冲；`prefers-reduced-motion` 下用 `K=420, C=41` 临界阻尼无过冲）。每帧允许消化最多 `0.12s` 墙钟 dt，首次进选人遇到 WebGL 着色器编译尖峰时弹簧也不会“慢放”失步。
- **跟手与松手**：按下超过 7px 才 `setPointerCapture`；`pointermove` 里不能判断 `e.button`（规范规定 move 事件 `button = -1`），左键过滤只在 `pointerdown` 做。拖拽越界用幂次阻尼橡皮筋（最大过冲约 ±0.42 卡），采样最近 90ms 的位置序列计算速度，松手保留 `vel` 给弹簧并以 `pos + vel*0.085` 投影落点吸附（单次手势最多跨 2 张），做到零速度断点交接。
- **空闲零写入**：缓存所有子元素引用与上一次的 transform / opacity / zIndex / dim / hidden 状态字符串，只有值变化才写 style；停稳后 `layoutWrites` 计数完全不变。卡面指针高光只改独立光斑元素的 `transform/opacity`；星象环只改外层 SVG 根的 `transform`（GPU 合成）。
- **悬停合成事件拦截**：卡片在静止鼠标下方移动时浏览器会补发 `pointerover`，主程序原处理器会执行 `Mt()` 重写全部 `.highlight` 并播放 `qe.ui("hover")`。bundle 补丁在主 `pointerover` 开头询问 `window.__silverCoverflow?.ignoreHover?.()`（键盘处于底部按钮导航，或距真实指针坐标变化超过 90ms 时返回 true），避免高亮被冲掉与“幽灵悬停声”。

### 19.3 96 帧加宽画幅转台与 Canvas2D 合成
- `tools/render_turntables.mjs` 为每个角色在**单个同步 `page.evaluate`** 内设置机位并连拍 96 帧（中途绝不让出主线程，否则图鉴自身 RAF `_loop` 每帧会重置 `camera.position` 回默认机位）。相机 `fov=34`、渲染缓冲 `540×600`（pixelRatio 固定 1）、位置 `(0, 1.02, 3.92)` 看向 `(0, 0.86, 0)`，`idle` 定格在 0.6s。必须显式带源矩形 `drawImage(scratch, 0, 0, 540, 600, col*360, row*400, 360, 400)` 做整帧等比缩放，不能省略源宽高（否则只裁左上角）。
- 输出 `12列×8行`（整图 4320×3200，单格 360×400，画幅比 0.9）WebP 质量 0.92（约 1.0–1.35MB/张），全 480 帧实测 alpha 包围盒左右均不触边，脚底中位数统一在 `y=346`。
- 前端每卡一张 `<canvas>` 容器固定 `aspect-ratio: 360/448`，按源比例绘制主图（绝不拉伸），先在 `y=346/400` 脚底处画压扁径向椭圆接触阴影，再在脚底以下裁剪区画 `scale(1,-1)` 镜像（`destination-out` 渐变淡出），因此**只反射人物与裙摆、绝不反射文字**，也不依赖 `-webkit-box-reflect` 双倍渲染开销。主卡目标角速度 24 帧/秒（4 秒/圈），滑行/拖拽时包络降到 0.25 倍，关闭自动旋转时以时间常数约 45ms 指数减速并硬停到 0；侧卡只做约 0.85 帧/秒的慢漂与速度耦合微摆，整数帧未变不触发重绘。

### 19.4 状态集成、三区焦点意图与双人反馈
- 单人 `focusCard` 同步写 `We[0]` 与 `localStorage`，点中心主卡或中心意图下按 Enter 调 `[data-action="enter"]`（主游戏负责 `qe.ui("start")` 与存档流程，不重复播音）。
- 显式维护 `focusZone`（`carousel / action / topbar`）与 `navButton`：方向键左右在轮播切卡（若当前在底部按钮行则在底部按钮间移动），方向键下从轮播落到主行动按钮、方向上回轮播；Enter/Space 在 `activateFromMenu` 中显式点击目标按钮或确认中心主卡，并一律 `preventDefault + stopPropagation`，彻底规避主游戏 `$t()[Je]` 索引滞后问题。bundle 同时把 `Yt` 与主 RAF 手柄轮询在 `choose` 模式下转交轮播模块（`pollGamepad` 支持十字键/摇杆重复节流、A 确认/分配、B 返回或回轮播、双人 Y/X 换槽、单人 Y 切自动旋转）。
- 双人：顶部槽位胶囊切换当前槽并把主卡滑到该槽现有角色；点侧卡滑到中央同时分配，点中心主卡分配至当前槽（不重复规则仍由主游戏回调交换保证）。分配时从源卡顶部飞出 `1P/2P` 圆徽沿弧线（WAAPI 三关键帧）落入目标槽并播放扩散光环；`1P` 暖金、`2P` 冰蓝圆徽固定于卡片拱顶正中，避免侧卡外上角被中央卡遮挡。切卡音效通过 `opts.playSound` 走主游戏 `qe.ui` 总线（自动遵守静音与音量总线设置）。

### 19.5 验证
`npm run test:coverflow` 全过，覆盖：默认记忆与刷新持久化；中心/邻卡/远卡渲染宽度对称递减（1440×900 下 `[181.2, 234.2, 308, 234.2, 181.2]`）与 z-index/旋转角；CSS transition 不含 transform；点卡与方向键首帧连续采样不瞬移、单帧位移有界、中途反向打断后稳定吸附；停稳后 `layoutWrites` 零增长；拖拽分数跟手与首尾橡皮筋过冲回弹；Canvas 实际像素哈希随转台变化、关闭自动旋转减速后像素完全静止；底部键盘高亮与 Enter 精确触发「返回」；点中心主卡用对应角色进游戏；双人 `[2,3]` 分配、徽章飞行元素存在与双色角标；手动旋转钮轻点约转 12 帧（45°）；模拟手柄十字键、Y 换槽与 A 分配；1280×720 底部按钮不溢出。原有 `npm test`、`npm run test:main-silver`、`npm run test:main-silver-extra` 均回归通过且零 pageerror/console error/HTTP ≥400。

## 20. 白银五姬主游戏动作深度打磨（命中帧对齐 / 方向步态 / 喝药与起身）

### 20.1 适配器问题定位与模拟层契约
主游戏视图把模拟层玩家实体 `r` 原样传给 `SilverMainHero.animate(dt, time, r, ...)`。实读核心模拟 `l-jxrfwNPrmWvy-v39.js` 确认：
- `D(e)` 自由移动状态仅 `idle / run / sprint`；其余 `light / heavy / skill / dodge / parry / hurt / heal / stun / dead` 均由 `phase = min(1, age/duration)` 驱动，`s.age`、`s.duration` 可用。
- 轻击 `s.combo` 为 0/1/2，前两段时长 `.455*tempo`、伤害时刻 `.155*tempo`（伤害相位 0.341），终结段时长 `.67*tempo`、伤害 `.24*tempo`（相位 0.358）；重击 `.95*tempo` 中 `.45*tempo`（相位 0.474），完美闪避反击 `attack.reverse` 时长 `.64s` 伤害 `.205s`，处决 `attack.execution` 时长 `.785s` 伤害 `.326s`。战技 `s.attack.hits` 为各角色 1 或 4 个伤害秒数数组（薇尔拉与青栀均为 4 段 `[.12,.24,.36,.5]`）。
- 闪避实际位移方向角为 `s.dodgeYaw`，角色面朝角为 `s.yaw`（锁定目标时面朝目标、位移可背离）；世界位移函数 `x += sin(a)*d, z += cos(a)*d`。角色本地坐标 `+Z` 前、`-X` 右、`+X` 左，故 `rel = wrapPi(dodgeYaw - yaw) > 0` 表示朝角色左方移动。自由移动 `moveSide = ix*cos(yaw) - iz*sin(yaw)` 同样在 `moveSide > 0` 时代表左移（旧代码 `moveSide > 0.2` 选 `st_sidestep_R` 为左右反相）；髋骨位移实测 `st_sidestep_L` 净 `+0.1108`（朝 `+X` 左）。
- 喝药 `heal` 在 `phase > 0.55` 时扣药瓶并回血；队友救起直接把 `down` 置 false 并 `state="idle"`（模拟层本身不播放起身过渡，需视图层补）。

### 20.2 物理峰值锚点与分段相位重映射
用 400 采样点在细剑与重剑两套骨骼上实测刀尖（`weaponGroup` 局部 `(0,0.85,0)`）线速度峰值相位：`cb_slash1=0.265`、`cb_slash2=0.258`、`cb_slash3=0.315`、`cb_heavy=0.393`、`cb_thrust=0.30`（均明显早于原 `BLADE_KEYS` 瞄准点 0.30/0.29/0.34/0.42，原映射使刀锋减速段才到伤害帧）。`warpPhase(phase, hitPhase, marker)` 两段分段线性映射把刀尖速度峰值精确压在 `s.attack.hits[0]/duration`；浏览器真实 `SilverMainHero.animate` 200 步回放测得刀尖速度峰值相位：轻击 1 `0.340`（目标 `0.3407`）、轻击 3 `0.355`（目标 `0.3582`）、重劈 `0.470`（目标 `0.4737`），误差均在数毫秒内。薇尔拉战技 4 段伤害用 `[cb_slash1, cb_slash2, cb_thrust, cb_slash3]` 分段播放、40ms 交叉淡入，每段以相邻伤害中点为边界并将该段伤害时刻映射到对应 marker。`magic` 在 staff 角色上右手最高在相位 0.15–0.17（`Hand_R` 高 1.46m），取 `magic` 锚点 0.17。

### 20.3 交叉淡入、刀光窗口与步态相位保持
- `ClipPlayer.update` 的 `fadeT` 推进不受 `paused` 限制，因此相位锁定模式也可安全使用 `player.play(clip, fade)`（play 内快照当前骨骼到 `fromQ`）后手动写 `player.time` 并保持 `paused=true`，每次渲染只做一次 `sa.update(dt)` 内的 `_apply` 混合。实测待机→轻击硬切参考关节角差 `1.659 rad`，75ms 淡入后首帧实际骨转角仅 `0.209 rad`（12.6%）。
- `BladeTrail.emit` 只是刷新 `active` 时长，旧代码每帧调用使刀光从起手亮到收势结束；改为仅在 `strikeWindowActive`（每段伤害秒数前 45–60ms 至后 85–140ms 窗口，按招式区分）内发射，收势后 `trail.active` 自然归零。武器自发光通过平滑 `_glowBoost` 在 0.58–3.1 间过渡。
- 方向步态：后退主导用 `st_walk / st_run` 负 `cycleRate` 倒放周期（手动推进 `_locoPhase = wrap01(_locoPhase + dt*rate)` 并写 `player.time`，不依赖全局 `clip.loop` 标志）；侧移用 `st_sidestep_L/R`；前进按 `groundSpeed = hypot(mf,ms)*(sprint?7.7:4.85)` 除以 `GAIT_STRIDE` 步幅得周期频率。共享 `_locoPhase` 与指数平滑 `_locoCycleRate` 保证步态切换时左右脚相位连续不重置。
- 前向闪避用 `st_jump` 的 `[0.17, 0.80]` 腾空段（实测髋骨高度在 0.18 相位完成下蹲起跳、0.475 相位达最高点 0.757、0.75 相位落地），映射后腾空顶点恰在闪避 `phase≈0.5`。

### 20.4 程序化喝药药瓶与救起起身
- 喝药叠加层在 `sa.update` 完成后对骨骼本地四元数右乘欧拉偏移：`UpperArm_R(-1.2*raise, 0, 0.4*raise)`、`LowerArm_R(-1.3*raise, 0, 0)`、`Head(-0.32*drink, 0, 0)`（离线标定手口距离约 0.088–0.12m），`raise` 在 0.30–0.66 相位保持 1，`drink` 覆盖 0.55 治疗时刻。右手挂发光药瓶组（瓶身球体+瓶颈+金口圈），按 `Hand_R` 世界缩放倒数补偿使瓶身保持真实米制尺寸（实测 `bottle` 世界 scale = 1.0），喝药时可见、`phase=0.55` 有药瓶辉光脉冲，喝完隐藏。
- 适配器追踪 `_prevDown`：从 `down` 恢复且当前 `idle` 时启动 0.7s `st_standUp`（120ms 交叉淡入自 `cb_down` 收尾跪姿），期间任何非 `idle` 动作输入立即打断起身以便战斗响应；池实例 `resetState()` 在每次重新绑定时清空所有过渡与药瓶状态。

### 20.5 验证与复现
- 离线：`node tests/silver-actions.mjs`（已并入 `npm test`）验证 warp 单调性与锚点精度、全英雄连招/重击变体对齐、四段战技分段与逐伤害帧对齐、非零 yaw 下闪避与移动方向符号、步幅周期、弹反持盾保持与喝药包络。
- 浏览器：`npm run test:silver-actions`（`tests/silver-actions-browser.mjs`）在主游戏真实池实例上跑同步确定性序列，断言交叉淡入首帧衰减比 <0.32、三处刀尖实测速度峰值与伤害帧误差 ≤0.035 相位、刀光命中开启收势归零、四段战技剪辑序列完整、闪避与锁定步态方向全对、药瓶位置/米制尺寸/显隐与起身序列，再恢复实时游戏跑真实 `J` 键普攻冒烟与零报错。关键帧验收图：`stills/silver-action-polish-sheet.jpg`。
- 选人展示转台：`node tools/render_turntables.mjs` 现以 `aj_sword_salute`（时长 46% 相位）定格姿态、`camera.position=(0,1.02,4.55)` 看向 `(0,0.99,0)` 重拍五份 96 帧贴图，脚底基准 `CF_FOOT_Y` 保持 346。

## 21. `cb_*` 全身重烘、方向受击侧倾、跳跃滞空与落地缓冲（v3 动作打磨）

### 21.1 原 `cb_*` 病灶诊断与源数据参考系陷阱
1. 原版 `inject_battle_clips.py` 只给双臂与胸头写旋转轨道，腿部固定写入一组 `UpperLeg_L +20° / LowerLeg_L -36°` 常值角度（左腿全程屈膝悬空），同时给 Hips 加 `lunge_m * env`（env 从 0→1→0）Z 位移，导致“单腿原地蹦 + 骨盆前冲后退回零点”；主模拟层 `fe` 本身在前 49% 相位推进根坐标 `~0.7m`，双重位移叠加后收势出现向后滑步。
2. `actors/sword-frames.js`（`bake-sword.mjs`）每行 20 个整数（×0.001）的含义：`0..2` 为源 `relative(63)`（髋相对 T-pose 四元数）的 `Euler('YXZ')`；`3..5` 为 `hip^-1 * chest` 的 `Euler('YXZ')`，其中 X 在中性起始帧恒为约 `0.377`（需减去中性参考帧消除基准偏置）；`6..11` 在烘焙源码中是**世界位置差向量乘 `chest_relative^-1`** 得到的近似方向，**不可再额外乘 `Q_chestRel` 逆变换**（试过会把手臂甩歪）。`12` 与 `19` 为左右肘夹角。
3. 最终烘焙方案（`tools/cb_baker_core.mjs`）放弃直接套用源手臂方向向量，改为**显式手腕位置轨迹 + 双骨骼解析 IK**：用目标手腕根空间位置反解肩/肘方向（肘极向量为角色外下方），用 `orientBone`（两段向量基矩阵换基法，源自 `sword.js` `orient`）生成 UpperArm 与 LowerArm 局部四元数，再单独用手腕四元数对准武器刃/杖轴（`vBladeHand = wg.quaternion * (0,1,0)`，即武器组本地 `+Y` 指向杖冠/剑尖）。

### 21.2 腿部脚钉 IK、预蓄与刀尖三段速度曲线
- 每条腿以 Hips 世界变换更新后的关节位置 `H` 和地面踝目标 `T`（y 恒为站姿踝高 `restAnkle.y`）用余弦定理求膝角，膝极方向 `(isLeft?+0.16:-0.16, 0.05, 1)`，保持骨长不变并把脚掌根四元数置为水平微外八（后脚外八 -0.24 rad）；Hips 只下沉 `-drop*stanceW`（站距最低净宽约束），不叠加 Z 来回包络；末段 0.85→1.0 平滑回守卫站姿，配合首尾精确相等的腕部 `wAim`（首尾均 0.88/0.92 同一常数）使 `p=0`、`p=1` 与 `cb_idle` 第 0 帧姿势完全一致。实测全部角色脚底相对站姿基准偏差在 -0.018m 以内。
- `sampleTipStrikeArc(g, w, h, f, strikeP, p)` 三段函数保证角速度峰值在 `strikeP`：第一段 guard→windup 用 smoothstep 收稳于 `wEnd = strikeP - 0.065`；第二段 windup→strike 用 `u*u` 二次缓入，在 `p = strikeP` 处导数最大；第三段 strike→follow→guard 用缓出与 smoothstep 衰减至 `p=1` 速度归零。每个角色武器的挥砍方向弧独立定义（`TIP_ARCS_BLADE` vs `TIP_ARCS_STAFF`）。
- `CB_SPECS` 的 `spec.marker` 取 `[0.34, 0.34, 0.355, 0.47, 0.32]` 贴近主模拟自然伤害相位，减小运行时重映射的拉伸比。打包 GLB 时仅剔除 `a.name.startsWith('cb_')` 的旧 animation 条目并在原 BIN 块尾部 4 字节对齐追加新 `bufferViews`/`accessors`，原 51 套非 `cb` 动画的 `bufferView.byteOffset` 与字节数据完全不变；重载验证每份 GLB 仍为 60 套剪辑。

### 21.3 每角色物理峰值自动标定闭环
`rebake:combat`（`tools/rebake_cb_clips.mjs`）打包完成后通过带 `?rev=<timestamp>` 的 URL 重新 `loadStaticGlb` 强制读盘，逐角色逐攻击剪辑采样 240 点，计算武器 `wg` 局部 `(0,0.85,0)` 尖端相邻帧位移速度最大处相位（限定在 `[0.1, 0.72]` 内避免首尾包络尖峰），写出 `actors/silver-clip-markers.js` 的 `GIRL_ATTACK_MARKERS`（键为 manifest girl ID `1..5`）。主适配器用 `HERO_GIRL_ID = [1,2,3,5,4]` 经 `markerFor(heroIndex, clip)` 映射到对应角色的实测峰值；星门试炼 `silver/game.js` 用 `u.profile.id` 直接查同一张表覆盖 `BATTLE_TIMING.hitFrac` 计算 `atk.hits`（回退均值也已更新）。实测主游戏重烘后轻击/终结/重劈物理峰值相位与模拟伤害帧误差分别为 0.0043 / 0.0068 / 0.0013 相位。

### 21.4 方向受击侧倾、重甲顿挫与 CCD 喝药
- `hitLeanPlan(s)` 计算推力相对角 `rel = wrapPi(knockYaw - yaw)`：`pushFwd = cos(rel)`（推力向前分量）、`pushLeft = sin(rel)`（推力向角色左侧 +X 分量）。在适配器 `sa.update` 之后用 `_addCharAxisRot`（把角色根空间轴 `(1,0,0)` 或 `(0,0,1)` 经 outer 世界四元数转到世界、再经 `parentWorldQ^-1` 转到骨骼父局部空间，`premultiply` 旋转，与绑定局部轴无关）对 Spine（36%）、Chest（64%）、Head（25%）叠加 `pitch = pushFwd*0.38*force*env`（绕 +X 正角向 +Z 前倾，负角向后仰）与 `rollZ = -pushLeft*0.42*force*env`（绕 +Z 负角使头顶移向 +X 左）。包络 `env = smooth01(age/0.04) * (1 - smooth01((age-0.05)/0.25))`，读 `s.reactionAge`（模拟层每次受击置 0 并逐帧累加）。
- 重甲硬直（`light/heavy/skill` 中 `reactionAge ∈ [0, 0.32)`）施加 `exp(-ra*9)` 衰减的小幅顿挫，不改变 `plan` 与 `player.time`。骨骼级测试测得左右推力下 `Head` 局部 X 差约 0.19m、前后推力 Z 差约 0.17m。
- CCD 喝药：先以 `_addCharAxisRot(Head, 1,0,0, -0.3*drink)` 后仰头部，再按 outer 朝向计算 `mouthWorld = headPos + up*0.075 + fwd*0.075`，对 `UpperArm_R`（权 0.85）与 `LowerArm_R`（权 0.95）循环 3 轮 CCD：由肩/肘当前位置 `P`、瓶口世界位置 `E = bottle.localToWorld(0,0.054,0)` 计算 `q_world = setFromUnitVectors(norm(E-P), norm(target-P))`，权重缩放后共轭到父局部空间 `q_local = inv(parentQ) * q_world * parentQ` 左乘到骨骼四元数。实测瓶口距嘴目标 **0.0065m**（原固定欧拉角在新 `cb_idle` 下偏差 20cm 的问题被彻底消除），且与任意基准姿态兼容。

### 21.5 跳跃滞空、地形跌落自动落地与星门试炼 `X` 跳跃
- 纯函数 `jumpHangTimeWarp(u) = u + 0.42*sin(2πu)/(2π)` 严格单调（导数范围 0.58–1.42），把 `st_jump` 的 `[0.15, 0.84]` 段映射到跳跃相位 `phase`，在 `phase≈0.5`（对应 `st_jump` 髋高顶点 0.475 附近）播放速率最低形成悬停。落地用 `landClipPhase` 驱动 `st_crouchDown`（前 60% 相位屈膝下蹲吸震，后 40% 微回弹）并叠加胸脊柱前压角。
- 主适配器自动地形跌落缓冲：在 `idle/run/sprint` 中用相邻帧 `root.position.y` 差分估计平滑垂直速度 `_vySmooth`，跌破 -1.9m/s 累计下落时间超过 0.07s 且速度回稳到 -1.0m/s 以上时触发 0.26s `_landAge` 缓冲；一旦进入非 loco/idle 计划立即取消。
- `SilverActor` 新增 `poseSegment(name, clipPhase, fade)`（`player.play` 切剪辑带交叉淡入、`paused=true` 并写 `player.time`，随后由 `a.update(dt)` 推进 `fadeT` 完成混合）。星门试炼 `tryJump` 改为总时长 `0.92s`（空中 `0.68s` + 落地 `0.24s`），空中段 `jumpHeight = 0.72 * sin(π*airU)^0.85` 施加到 `outer.position.y`，触地帧发射 `vfx.ring` 尘环与 `vfx.sparks` 碎光，落地期移速衰减 32%，攻击/重击/闪避/弹反通过 `_cancelJump` 立即清空跳跃状态；试炼闪避改用 `dodgePlan` 选片（前闪 `st_jump` 走 `dpSegmentAir` 腾空段）。自动化测试实测 `KeyX` 跳跃峰值高度 **0.72m**，经历 `st_jump` 与 `st_crouchDown` 后 `jumpY` 归零回到 `cb_idle`。

### 21.6 复现与验证命令
- 重烘 `cb_*` 与刷新峰值表：`npm run rebake:combat`（脚本幂等替换全部 `cb_*`，首次自动备份原 GLB 到 `assets/silver-girls/raw/pre_cb_ik_rebake/`）。
- 离线单测（并入 `npm test`）：`node tests/silver-actions.mjs`。
- 浏览器骨骼级 + 双游戏模式验收：`npm run test:silver-actions`（含刀尖峰值对齐、交叉淡入衰减、方向受击位移差、装甲顿挫不打断、显式/自动落地与攻击取消、CCD 瓶口距离 <4.5cm、试炼 `KeyX` 跳跃峰值 >0.42m 与落地归零）。
- 回归：`npm test`、`npm run test:silver-browser`、`npm run test:coverflow`、`npm run test:main-silver`、`npm run test:main-silver-extra` 全部通过，零 pageerror/console error/HTTP ≥400。

## 22. UAL2 真实全身动作重定向管线（取代程序化手腕 IK，v4 动作体系）

### 22.1 为什么放弃第 21 节的程序化手腕 IK
第 21 节 `cb_baker_core.mjs` 用显式手腕轨迹 + 解析 IK 编排骨架，虽消除了单腿悬空与骨盆 Z 回弹，但手腕位置是人工设的关键帧点，重心转移、髋胸扭转时序与脚步蹬地发力并非真实剑术数据，慢放验收时仍显僵硬、像“胳膊摆姿势”。本轮改用 Quaternius UAL2 Standard（CC0）真人/手 K 全身动作直接重定向：
- 源包：`Quaternius-Universal-Animation-Library-2-Standard.zip`（来源 GitHub `MightyBubble/Ludots-Assets`，提交 `fab331ef…`），SHA-256 实测 `4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68` 完全匹配，解压至 `third_party/ual2/`（含 `LICENSE.txt` CC0）。本机 Python `urllib` 有 SSL 证书校验问题，下载改用 `curl.exe -L` 完成。
- 两个 GLB：`UAL2_Standard.glb`（原地版，重定向使用）与 `UAL2_Standard_RM.glb`（根位移版），共 43 个动画、UE 骨骼命名（`pelvis, spine_01..03, clavicle_l/r, upperarm_l/r, lowerarm_l/r, hand_l/r, thigh_l/r, calf_l/r, foot_l/r, ball_l/r, neck_01, Head`），采样器均为 `LINEAR`。源角色脚尖方向 `ball_l - foot_l ≈ (0, -0.09, +0.15)`，即**源正前方为 +Z、+X 为角色左侧**（与目标 Silver Girl 本地 `+Z 前 / +X 左 / -X 右` 约定一致）。

### 22.2 最重要的索引陷阱：`json.nodes` ≠ `skins[0].joints` ≠ `player.bones`
Girl GLB 的 `json.nodes` 有 **61 个节点**（0 号是网格节点 `MoeGirlMesh`），而蒙皮 `skins[0].joints` 与运行时 `ClipPlayer` 的 `player.bones` 只有 **60 根骨骼**且从节点索引 1（`Root`）开始——两套下标**错开一位**！
- 早期联调把 GLB 节点索引直接当 `player.bones[i]` 下标写四元数，导致全身骨骼错一位（髋当脊、脊当胸、手当指），人物拧成麻花。
- 规则：**跨管线一律用骨骼 `nodeName` 字符串传递身份**。`build_ual2_actions.mjs` 打包时按 `nodeName -> json.nodes` 索引查 `channel.target.node`；`actors/extra-clips.js` 的 `installExtraClips(player)` 则通过 `player.bones` 的 `b.name` 建 `idxByName` 反查运行时骨骼下标，彻底绕开偏移问题。

### 22.3 重定向数学（`tools/ual2_fullbody_retarget.mjs`）
纯 Node ESM（仅用 Three 数学 `a1 as Q, V as V, f as M4`，无需 WebGL），`SkeletonData` 自解析 GLB JSON/BIN，自带 `sampleClip`（旋转 slerp 半球修正、平移线性插值）与 `fk` 链式正运动学，并预计算 `restWQ / restWP`：
1. **躯干链（`Hips/Spine/Chest/Neck/Head`）**：用源关节相对 `A_TPose` 参考系的世界旋转增量 `deltaW = qCur * qRef^-1` 乘目标绑定世界旋转 `restWQ`，保留完整髋胸拧转与骨盆倾斜，不受目标 T-pose 局部轴定义差异影响。
2. **四肢链（大小臂、大小腿）**：用源关节两点连线方向 `orientBone`（两段向量构造基矩阵换基）求世界旋转，再换算回父局部四元数，**骨长严格保持目标自身骨长**；实测手臂方向映射误差约 0°，彻底免疫源 T-pose 与目标 A-pose 肩角差异。
3. **右手腕武器轴标定**：在 `handRefClip`（剑类默认 `Sword_Regular_A` t=0；非剑类默认取自身起始帧，可 `handRefT` 指定）求目标自然手姿 `hNatCal` 下武器轴 `vBladeHand`（与 `SilverActor` 同公式计算刃轴；长杖/圣杖反向取杖首），用 `qFixCal = setFromUnitVectors(dCurCal, desiredRefTip)` 校准参考帧刀轴，再乘源手腕相对参考帧的世界增量。`weaponless: true` 时校准强度 `calW` 降至 0.25（放松手腕让源手腕主导，适合跳跃/喝药等非持剑定向场景），否则 `calW = 0.94`。
4. **髋部平移分档与脚钉 IK**：
   - 髋 Y 偏移 `offY` 分档：普通攻击 `clamp(raw*0.9, -0.2, 0.08)`；`isJump`（跳跃/低身突进）`[-0.3, 0.4]`；`isDown`（倒地）放宽至 `[-0.48, 0.06]`，确保仰面平躺贴地。
   - 非 `skipFootLock` 非循环段执行 `applyGroundedFootIK`：贴地窗口内锁脚踝 XZ 锚点与站姿踝高，骨盆按双脚可达性下沉，膝盖极方向随骨盆水平朝向（避免弓步膝内扣），其余轨道保持源旋转。`cb_guard / cb_hit / cb_slash*` 均经此处理；`cb_down`、`ual_slide` 等 `skipFootLock: true`。

### 22.4 切片窗口实测依据（避免凭名字猜源动作内容）
用 `SkeletonData` 直接打印源骨骼世界坐标（`head-pelvis` 身体轴向量、髋高、`hand_l/r - head` 相对位置）核对时间轴，纠正了多个凭直觉选错段的切片：
- `Hit_Knockback`：`t=0` 已是前屈冲击水平姿态（`bodyUp ≈ (0,0.32,0.95)`），`t=0.08–0.12` 弹起直立，`t=0.12` 头相对髋后移后仰，`t=0.2` 后倒开始，`t≥0.3` 平躺（`hipY≈0.08`）。因此 `cb_hit` 不能从 0 截到 0.23（会截成前扑深蹲），改用 **`Idle_Shield_Break [0, 0.5]`**（`t=0` 戒备直立，`t=0.05–0.15` 头胸猛地后仰 0.25m 顿挫、双臂甩开后稳住，`t=0.35–0.5` 回戒备，全程站立）；而 **`cb_down` 用 `Hit_Knockback [0.05, 0.58]` + `holdFrom:0.62`** 定格平躺段。
- `Sword_Block`：`t=0.14–0.72` 为持续架挡保持段，`cb_guard` 配 `handRefClip:'Sword_Block', handRefT:0.3, desiredRefTip:[-0.35,0.6,0.72]`，实测目标刀轴为 `(-0.28, 0.59, 0.75)`（仰角约 36°、向前 0.75、手在头前 0.2m）。注意若相机恰与刀轴同向（正前方偏上视角），透视会把斜向前的刀压缩成“朝天竖直”，验收胶片用侧向机位 `[-3.3, 1.4, 1.8]` 看清斜架角。
- `Slide_Start`：`t=0.3` 起 `hipY` 降到 0.09（屁股坐地的棒球滑垒），不适合刀剑前闪；改用 **`Shield_Dash [0, 0.38]`**（`hipY≈0.50` 低弓步、躯干前倾约 40°、左手前探右手持剑后引，`ual_slide` 设 `isJump:true, skipFootLock:true`），配 `s.dodgeYaw` 前闪位移是真正的压身冲刺。
- `Consume`：源动作是**左手举杯饮用**（`handL` 升至 `y≈1.49` 嘴高附近，`handR` 留在髋部高度），因此主游戏 `SilverMainHero` 药瓶从 `Hand_R` 改挂 **`Hand_L`**，药瓶口局部偏移 `(0, 0.054, 0)` 用 4 轮 CCD 驱动 `UpperArm_L`（权 0.85）与 `LowerArm_L`（权 0.95）贴合 `Head + up*0.075 + fwd*0.075`，左手手指套 `cb_idle` 卷曲握持四元数（`_rGrip` 现采自 `Hand_L` 手指）。`ual_consume` 设 `weaponless:true` 让右手放松垂在身侧持剑。实测瓶口距唇约 0.028–0.035m（测试阈值 <0.045m），测试 `handHeadDist` 同步改量 `b.Hand_L`（0.118m）。

### 22.5 打包与外挂包（GLB 60 套硬上限）
- `tools/build_ual2_actions.mjs`（`npm run rebake:combat`）做三件事：
  1. 对 5 份 Girl GLB 重定向 `UAL2_CB_SPECS` 9 套剪辑，**按动画名在原槽位原位替换** `json.animations` 中的 `cb_*`（不再 filter 后追加，保留全部动画槽位下标不变；其余 51 套 `st_*`/原动作/`aj_*` 的 accessor 与 BIN 字节完全不动），非循环动作总数断言恒为 60，写入 `extras: { label, loop, note, source: 'Quaternius UAL2 CC0 full-body retarget' }`（`tests/silver.mjs` 会检查 `cb_*` 的 `extras.source` 包含 `Quaternius`）。首次自动备份到 `assets/silver-girls/raw/pre_ual2_fullbody/`。注意旧动画轨道字节仍留在 BIN 尾部（每轮重跑文件增大约 0.3MB），不影响运行加载与槽位数。
  2. 生成 `actors/silver-extra-clips-data.js`（`SILVER_EXTRA_CLIPS` 8 套 + `EXTRA_REF_HIPS_LOCAL_Y`）：轨道只保留旋转与 `Hips` 平移，剔除手指旋转轨道减小体积（约 139KB）；`installExtraClips` 安装时按 `restP` 髋高比缩放平移并补齐 `ClipPlayer` 所需的 `_byBone` 结构。
  3. 启动本地 `server.cjs` + 无头 Chrome 加载打包后的 GLB，逐角色在真 `SilverActor` 武器组上采样计算刀尖/杖尖线速度峰值相位，刷新 `actors/silver-clip-markers.js` 的 `GIRL_ATTACK_MARKERS`（当前如 `cb_slash1` 0.31–0.32、`cb_slash2` 0.3067、`cb_slash3` 0.3567–0.3633、`cb_heavy` 0.5、`cb_thrust` 0.2633）。旧的 `tools/rebake_cb_clips.mjs` / `tools/cb_baker_core.mjs` 已废弃不再被 `package.json` 引用（切勿用旧脚本回烘，会覆盖 UAL2 全身数据）。
- 运行时装配点：`actors/silver-hero-actor.js`（主游戏 `preloadSilverHeroes` / `createSilverGameHero`）与 `silver/game.js`（星门试炼 `loadAll`）均调用 `installExtraClips(actor.player)`。主游戏 `phasePlanFor` 负责把 `dodge` 前闪映射到 `ual_slide`、`parry` 线性播 `cb_guard`、`hurt` 线性播 `cb_hit`、`stun` 播 `ual_stagger`、`heal` 播 `ual_consume` 加左手 CCD、`jump/air/land` 播 `ual_jump_start / ual_jump_air / ual_land`、救起走 `ual_getup`；试炼 `_syncActorLocomotion` 对 `overrideClip === 'ual_slide'` 用 `poseSegment('ual_slide', 1 - overrideTimer/0.40, 0.08)` 线性驱动。

### 22.6 星门试炼战斗手感联动打磨（`silver/game.js`）
- 轻击三段时长 `durs = [0.62, 0.70, 0.78]`，播放速率 `cd/dur` 约 1.21x/1.22x/0.92x；`hits[0] = GIRL_ATTACK_MARKERS[profile.id][clip] * dur`。排队条件放宽到 `u.atk.t > 0.25*u.atk.dur`；未排队自然收招时若 `stage < 2` 写入 `u.comboGraceT = 0.24, u.nextStage = stage+1`，下次 `tryLight` 在宽限期内从该段继续。
- `trySkill` 对玩家近战角色选用物理动作（薇尔拉 `cb_slash3` dur 0.92s、赤璃 `cb_heavy` dur 1.15s、青栀 `spin` dur 1.6s，法师 `magic` dur 2.05s 不变），`pendingSkills` 的 `burstT` 取 `marker * dur`，使 `_castSkillBurst` 的法阵/伤害爆发与刀尖峰值同帧；`u.skillTrailT` 在攻击窗口持续发刀光，且爆发窗内方向键不会提前解锁取消战技动作。

### 22.7 确定性胶片渲染与真实慢动作录像方法
- **逐帧验收胶片**（`tools/capture_verified_filmstrips.mjs`）：用 `preloadSilverHeroes()` + `createSilverGameHero(heroIdx, scene)` 拿生产 `SilverMainHero` 实例，**必须手动 `scene.add(inst.root)`**（`attachScene` 只初始化刀光不挂载角色根节点！），并在每行开始前隐藏其他 `pool` 实例与刀光。按 `dt = duration/160` 连续调用 `inst.animate(dt, simTime, s, camPos)` 让交叉淡入 `fadeT`、刀光历史与状态机真实推进，到达目标相位立即 `renderer.render` + `canvas.toDataURL` 抓帧，最后在 Canvas2D 拼 8 列带中文标签大图。注意默认相机偏移常量若用 `Vector3` 就不要当数组下标访问（`co[0]` 得 `undefined` 会让 `camera.position` 变 `NaN` 导致整行只剩地面环不可见角色）。
- **真实慢动作录像**（`tools/record_combat_showcase.mjs`）：主包主循环与 `silver/game.js` `_loop(now)` 都用 **rAF 回调时间戳参数**算 dt，只 hook `performance.now` 不会减速！正确做法是在 `addInitScript` 中包装 `window.requestAnimationFrame`：`virt += clamp(realTs - lastReal, 0, 100) * scale`，把 `virt` 传给游戏回调（缩放系数可运行中随时改且无跳变）。Playwright `recordVideo` 按真实墙钟时间抽帧，游戏内以 0.36–0.38 倍推进，因此导出的 WebM 每游戏秒约有 60+ 视频帧，慢放流畅。关键帧标签图用 `page.waitForFunction(..., { polling: 'raf' })` 等 `trailActive` 或 `clip === 目标剪辑` 且相位达标后再截屏，避免固定 `waitForTimeout` 截到前摇段。需要受击演示时可直接调游戏真实结算 `window.__silverGame.damageUnit(u, 16, enemy)`（先清 `u.inv/u.parryT/u.dodgeT` 与 `actor.lockTimer`），保证画面与标签一致。
- 本机无系统 `ffmpeg`，Playwright 官方 ffmpeg 已通过 `node node_modules/playwright-core/cli.js install ffmpeg` 安装于 `C:/Users/Administrator/AppData/Local/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe`（仅支持 VP9/PNG 编码与 webm muxer），视频交付为 `.webm`。

### 22.8 本轮验收结果与复现命令
- `npm run rebake:combat`（重烘 9 套 `cb_*` + 8 套外挂 + 峰值表）。
- `node tools/capture_verified_filmstrips.mjs` → `stills/combat-filmstrips-attacks.jpg`、`stills/combat-filmstrips-reactions.jpg`（已逐张肉眼核验）。
- `node tools/record_combat_showcase.mjs`（或 `REC_ONLY=trial` 只重录试炼）→ `stills/combat-main-slowmo.webm`、`stills/combat-trial-slowmo.webm` 及对应 `-frames.jpg`。
- 测试全过：`npm run test:silver-actions`、`npm test`、`npm run test:silver-browser`、`npm run test:coverflow`、`npm run test:main-silver`、`npm run test:main-silver-extra`。实测指标：交叉淡入首帧硬切比 0.126；轻击/终结/重劈刀尖峰值对齐误差约 0.009/0.003/0.004 相位；左臂 CCD 瓶口距 0.0345m（手-头距 0.118m）；前闪剪辑 `ual_slide`；方向受击左右头部位移差约 0.19m；倒地救起序列 `cb_down → ual_getup×4 → cb_idle`；试炼跳跃峰值 0.72m 且有 `ual_jump_air` 与 `ual_land` 落地回 `cb_idle`。

### 22.9 腿部变形根因与修复（脚钉 IK 停用 + GLB 紧凑打包 + 视频实解码核验）
1. **病灶**：用户实机录像截图指出腿部变形。离线对打包 GLB 逐帧测骨骼关节位置（用 `SkeletonData.sampleClip` 正规采样）发现：跑了 `applyGroundedFootIK` 的攻击动作中，膝屈曲（`hip->knee` 与 `knee->ankle` 夹角，0° 为直腿）高达 **170°**、双踝最小间距被压至 **0.12m**、左右腿前后交叉（左髋 x=-0.027 而左膝 x=+0.158）。隔离实验：同一切片设 `skipFootLock=true`（纯方向重定向）时大腿/小腿方向与源误差仅 **1.5° / 2.5°**、最大屈曲 100.9°；开启脚钉 IK 后大腿偏差飙到 56.4°、小腿偏差 129.6°。
2. **根因**：目标 Girl 骨骼 `UpperLeg` 到 `LowerLeg` 长度 `L1=0.31m`、`LowerLeg` 到 `Foot` 长度 `L2=0.16m`（大腿约为小腿两倍，且小腿局部平移为 -Y 而源 UE 人偶子骨偏移为 +Y），与源 UE 人偶 `0.40m/0.43m` 比例完全不同；`applyGroundedFootIK` 按 `hipScale` 缩放源脚位置硬拉脚踝到地面锁定目标，骨盆又因可达性循环反复下沉，二维膝解在短小腿目标上过弯成 170° 反折，并在非贴地帧（`Math.max(wL,0.4)`）也强行混入 40% 地面目标导致半空腿被拽地。
3. **修复**：
   - 彻底停用 `applyGroundedFootIK`（保留函数定义不再调用），腿骨完全采用纯方向 `orientBone` 重定向。实测 5 份 GLB 全部 `cb_*` 膝屈曲上限 93–125°（正常深弓步）、最低踝高 0.05–0.13m、`ual_slide` 经 `hipDropMin:-0.15` 后 5 人最低踝高均 >0.02m 不穿地。
   - 新增 `applyGentleFloorGuard`：绝不改任何腿骨四元数，只在最低趾高 <0.008（倒地 0.012）或踝高 <0.034（倒地 0.068）时计算抬升需求，用半径 3 帧三角核平滑后仅平移 `Hips`（上限 0.14m）。
   - 打包器 `build_ual2_actions.mjs` 新增 `compactGlbBinary`：收集仍被动画/网格/蒙皮/图片引用的 accessor 与 bufferView 重排紧凑 BIN（不支持 sparse 时安全回退原拼接），剔除历次替换残留的孤儿轨道字节。5 份 GLB 从膨胀到 18–19MB 回落到 13.59–16.78MB（比首轮前还小），所有非 `cb` 动画采样字节逐字节不变，全部 rig/browser 回归通过。
4. **录像体验与核验闭环**：
   - 教训：headless Chrome `<video>` seek 后 `drawImage` 会画出首帧缓存（加载屏），**不能**用它做视频帧核验；正确做法是用 Playwright ffmpeg 直接 `-ss t -i file.webm -frames:v 1` 解码 PNG（帧精确）。
   - `record_combat_showcase.mjs` 记录上下文创建墙钟 `t0Wall` 与开始慢放时刻差值作为 `actionStartSec`，录完调用 ffmpeg `libvpx-vp9`（`-crf 29 -b:v 0 -cpu-used 4 -row-mt 1`）精确裁掉片头选人/剧情字卡/加载屏，并自动点掉主游戏“跳过”字卡按钮。裁后主游戏 12.9s 全战斗、试炼 23.2s 全战斗。
   - 已用 ffmpeg 对两段裁后 `.webm` 实解码提取 16 帧全景 + 16 帧下半身放大 + 试炼前 0.2–4.6s 共 20 帧密集连续帧逐一肉眼核验：腿型、膝向与落脚全部正常无交叉反折。

### 22.10 细节二轮打磨：突刺刀轴、刀光曲线平滑与裙摆/头发次级运动
1. **`cb_thrust` 切片修正**：原先 `Sword_Dash [0.033, 1.15]` 混进了转身横扫段与刀尖朝后的长收势（源骨盆局部系测得 t=0.45–1.15 前臂朝向点积为 -0.64）。在骨盆正前参考系实测 `Sword_Dash` 于 **t≈0.32s** 达到直刺极限（手前伸 0.89m、前臂正前点积 0.99、剑尖距骨盆 1.73m），改切 `t0:0.08, t1:0.56, outDur:0.72` 并以 `handRefClip:'Sword_Dash', handRefT:0.32, desiredRefTip:[-0.04,0.16,0.986]` 在刺击峰值帧标定正前刀轴；重测各角色 `cb_thrust` 峰值表更新为约 0.357–0.3633。
2. **裙摆与头发次级运动离线烘焙**：Girl 骨架含 `Skirt_F/B/L/R`（父 `Hips`）与 7 根头发骨（`Hair_Back_0/1`、`Hair_Side_L/R_0/1`），此前重定向把它们锁在静止局部四元数。现由 `createSkirtHairState` + `applySkirtAndHairDynamics` 在重定向主循环中解算并写入轨道（同时流入 GLB `cb_*` 与外挂 `SILVER_EXTRA_CLIPS`）：
   - 裙摆按 Hips 局部空间计算每片外掀轴 `axis = cross(down, out)`，以“米制线性穿入深度 × 80 + 角度正则”软代价搜索刚好让开大腿/小腿胶囊的最小外掀角（胶囊半径按该角色静止裙摆点到大腿最小净距的 92% 自适应标定，静止 `cb_idle` 裙角为 0°，大开腿弓步时两侧裙片自然外掀 10–40°，前片不被误抬），再做指数时间平滑（`1-exp(-dt*18)`）。
   - 头发以头骨世界角速度反方向偏转作为目标倾角，用 K=170 / C=20 阻尼弹簧积分 `Hair_*_0` 根骨，`_1` 子骨追加 0.42 倍相对弯角，幅度限制在 ±0.5 rad 内，并在 `k=0` 预跑 14 次使循环接缝平滑闭合。
3. **刀光 Catmull-Rom 平滑与断链**：`silver/vfx.js` `BladeTrail` 由直线多边形改为对历史刀根/刀尖点做均匀 Catmull-Rom 细分（最多 48 个输出 quad 段，年龄线性插值渐隐）；`breakChain()` 只清历史点不中断当前刀光发射窗，在换剪辑（`SilverActor.poseSegment/playClip/setLocomotion` 与 `SilverMainHero.animate` 的 `player.play` 分支）或相邻帧刀尖位移超 `max(0.32m, 28*dt)` 时自动断链，杜绝跨剪辑/交叉淡入期把刀尖连成直角方框或跨身直带。滞空 `ual_jump_air` 实测目标躯干前倾角约 22°（自然空姿，胶片横飞感来自忍者收腿姿势）。
4. **验收**：新增 `tools/capture_detail_closeups.mjs` 生成 `stills/detail-polish-verified.jpg`；重跑 `npm test`、`npm run test:silver-actions` 与 4 组浏览器回归（`test:silver-browser`、`test:coverflow`、`test:main-silver`、`test:main-silver-extra`）全部通过；重录并裁片头的两段 `.webm` 经 ffmpeg 实解码 12 帧复核刀光与腿型正常。
