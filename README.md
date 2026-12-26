# 龙城 · 逆月 DRAGONFALL

> V44 烬潮原 · 公开试玩版　｜　浏览器 WebGL 动作 RPG

[进入龙城](https://cnsleepybear.github.io/dragonfall-trial/)　·　[直达烬潮原](https://cnsleepybear.github.io/dragonfall-trial/silver-play.html?wild=1)　·　[长夜巡礼与铸器坊](https://cnsleepybear.github.io/dragonfall-trial/pilgrimage.html)

![龙城 · 逆月](stills/dawn-cover.webp)

月蚀之夜，白银五姬踏入龙城。穿过月轮，点亮遗灯，敲响城中沉睡的钟。

## V44 · 烬潮原

从主菜单进入「烬潮原」，或运行 `npm start` 后打开[野外入口](http://127.0.0.1:7100/silver-play.html?wild=1)。也可在「长夜巡礼」选角色后出发。M 打开舆图，T 朝向目标，B 打开铸器坊，E 互动。

一张连续地图，三组守印者，三块残碑与三处隐藏秘匣。解开北坡刻盘后可以挑战三阶段隐王。精英回猎支持指定部位与断药誓，王战可重复计时。五位角色有独立武器树和配装。[行猎手册](docs/WILDLAND.md)

`npm test` 包含野外地形、生态、配装和跑图回归。`npm run test:wild` 验证五名角色全流程。`npm run test:field` 和 `npm run test:forge` 使用 Playwright 与可用的 Chrome。可用 `CHROME_PATH` 指定浏览器。

## V43 · 长夜巡礼

从主菜单进入「长夜巡礼」，或运行 `npm start` 后打开 [巡礼地图](http://127.0.0.1:7100/pilgrimage.html)。可在霜钟渡、焚樱社、沉星宫挑战巡礼、问剑和守灯，或从巡令进入每周轮换的残月连狩。新增场景是独立单人战场。原主线、双人和星门试炼仍可从标题进入。

推荐第一次选择赤璃，带上「纸鹤」。走入预警外，或等红边转金按 F。破韧后靠近按 E 断契。巡礼清场后可点灯选择下一场，也可以携烬撤离。战败回到原区域，靠近青色魂火按 E 取回。

[战斗、配装、每日刷新与本地存档说明](docs/PILGRIMAGE.md)

## V42 · 折月

基于 `86266fb`。在仓库根目录运行 `npm start`，打开 [本地试玩](http://127.0.0.1:7100/)。保留原存档结构。以下均为本地内容，文末的公开站链接可能仍是旧版本。

| 去哪里 | 试什么 |
| --- | --- |
| [落星庭](http://127.0.0.1:7100/) | 选赤璃，接近第一个残月影。前两刀轻击命中同一目标后，金线消失前按重击突刺，或继续轻击横扫。 |
| [风鸣原](http://127.0.0.1:7100/?vale=1) | 看门上的两盏铃。沿路边流光找到未敲响的铃，改追归灯祠时流光转向支线。 |
| [悬月关](http://127.0.0.1:7100/?vale=spire) | 等断鸢侯锁向再走青色箭羽所在间隙，或在双金边出现时弹反。试战不写入主线进度。 |
| [星门试炼](http://127.0.0.1:7100/silver-play.html) | 灯分别强化闪避、弹反或破韧。奥兰生命过半后会用「断风回响」，首轮安全的对角线将在 0.92 秒后受击。 |

**连段取舍**　轻击两次后接重击的「折月」消耗 29 耐力，对正前方窄角目标造成 74 破韧。命中原目标只结算一次回报，恢复 10 耐力并缩短 1.5 秒战技冷却。触发窗口为第二刀命中后 0.76 秒。改锁、脱离距离、受击、翻滚或使用其他招式会影响接续。第三次轻击的范围更宽，耗费 15 耐力。弹反回锋和完美闪避返月的优先级更高。双人分别计算窗口。

**动作与镜头**　鞋底支撑使用每套模型的蒙皮顶点，在角色根节点之下做有限位移。风鸣原按局部坡面校正，保留空中和击倒段。循环侧移去掉净横移，单次侧闪保持原始位移。步频跟随当前移动速度，武器跟随持握姿态。薇尔拉四次攻击分摊原有 126 基础伤害与 48 破韧。主线只加载选出角色的 GLB，图鉴和动作工具仍可一次加载全员。

**验收**　`npm test` 执行 23 组离线测试，含两条完整路线、五人动作、坡面与星门四幕。执行 `npm install` 后可用 `npm run test:fold` 验证主线 WebGL 实战出招及刃尖触点，`npm run test:paint` 验证第五人绘卷入口。浏览器可通过 `CHROME_PATH` 指定。`npm run test:all` 包含 38 个任务，含已有高画质、移动触控和帧率检查。修改主入口脚本后需按实际 LF 文件内容重算 index.html 中的 SHA-384，`tests/silver.mjs` 会核对。

## 经典 Cover Flow 动态 3D 选人界面

主游戏进入「开始旅程 / 双人同行 / 风鸣原 / 王城远征」的选人界面已升级为经典 **3D Cover Flow 轮播卡牌**（`silver/coverflow.js` + `silver/coverflow.css`，可复现挂载脚本 `tools/integrate_coverflow.py`）：

- **月门星象仪风格化舞台**：1500px 透视舞台，卡片采用拱形月门轮廓（双层描金细线、竖排典藏编号、底部角色专属色光环）而非通用圆角卡片；中央主卡 `scale(1)`、`rotateY(0)`、最高 `z-index` 与专属色发光描边，两侧以约 `±37°` 向内旋转、沿 Z 轴非线性后退、缩放与暗角渐深，配 `tanh` C∞ 连续横向层叠间距（邻卡无速度折点）、地面透视星轨网格与随速度加转的星象仪双环背景，叠加细胶片颗粒质感与镌刻分隔线简介区。
- **240Hz 定步长物理弹簧轮播**：卡片 transform 与 opacity **完全不挂 CSS transition**，统一由 JS 固定 240Hz 子步进的阻尼弹簧（`K=310, C=31`，微过冲回稳）驱动；拖拽跟手直接映射分数位置，松手保留指针采样速度自然衔接惯性滑行，首尾支持**橡皮筋阻尼过冲**与回弹，短按边界键带弹性轻推反馈。空闲停稳后**零 DOM 样式写入**；卡片在鼠标下方滑动触发浏览器重新命中产生的合成 `pointerover` 会被拦截，避免乱抢键盘高亮或误播悬停音。
- **96 帧加宽画幅 3D 转台 + Canvas2D 单帧绘制**：每角色 **96 角度（12×8 网格，360×400 单格）**透明 WebP 精灵图（`art/silver-turntables/g1~g5.webp`，脚本 `tools/render_turntables.mjs` 在单次同步渲染批次内连拍，相机 `dist=3.92, lookY=0.86` 标定，全 480 角度长武器**零裁边**、脚底统一落在 346/400）。前端用每卡一张小 Canvas 按整数帧 `drawImage` 精确等比裁绘（不拉伸变形），并把**仅人物、不反射文字**的地面倒影与脚底接触阴影直接画进同一画布；主卡以 24fps（4 秒一圈）旋转、运动中自动降速缓动，开关时机械飞轮式平滑加减速。
- **手动旋转与氛围反馈**：主卡支持**鼠标右键 / Shift+拖动**、下方独立「⟳ 按住旋转」按钮按住拖动旋转（轻点一下转 45°，触屏与左键均可）；切卡瞬间有合成器级 WAAPI 金色流光扫过卡面、简介文字错位淡入；切换音效直接复用主游戏 `qe.ui` 音频总线（自动遵循游戏静音设置）。
- **默认记住上次角色**：`localStorage['dragonfall.lastSelectedHero.v1']` 持久化记录最后选中/出战的少女（返回主菜单重进选人、刷新页面均默认将她放在正中央最大位置）。
- **多种切换方式与分层键盘/手柄导航**：鼠标左键跟手拖拽、触屏滑动、轨迹板手势识别滚轮、两侧 `‹ ›` 徽章钮、底部菱形刻度点、键盘 `←` `→` / `A` `D` / `Home` / `End`。底部动作区采用显式三区意图状态机（`carousel / action / topbar`）：方向键上下在轮播与主行动按钮间切换、左右在底部按钮间移动，Enter 精确点击当前高亮按钮或确认中心主卡，绝不落入主游戏 `$t()[Je]` 旧索引误点；同时拦截 `Yt` 并接入原始 `pollGamepad`（十字键/左摇杆切卡、A 确认/分配、B 返回/回轮播、双人 Y 切 1P/2P 槽）。遵循 `prefers-reduced-motion` 自动关闭自动转台并采用无过冲弹簧。
- **双人同行体验**：顶部 `1P · 角色名`（暖金）与 `2P · 角色名`（冰蓝）槽位胶囊点击切换槽位并自动滑向该槽角色；点侧卡同时滑到中央并分配至当前槽位（若另一槽已是该角色则交换，保证两人不重复），点正中央主卡直接分配至当前槽；徽章飞到对应槽位胶囊并泛起光环（`1P / 2P` 专属配色圆徽固定在拱顶正中，不被邻卡遮挡），快捷键 `Q` / `E` 换槽。

### 白银五姬实战与展示动作深度打磨

#### 1. 9 套 `cb_*` 打斗剪辑升级为 UAL2 真实全身动作重定向（取代程序化手腕摆姿势）
早期版本只重定向手臂（腿是固定屈膝常值），随后的 v3 程序化手腕轨迹 IK 仍是“先摆手腕点再反推身体”，攻击重心与脚步发力缺乏真人剑术质感。现改为直接重定向 **Quaternius Universal Animation Library 2（CC0）** 的全身动作数据（源文件 `third_party/ual2/UAL2_Standard.glb`，下载包 SHA-256 已校验匹配 `4008ea20…95f2a68`），用 `npm run rebake:combat`（`tools/build_ual2_actions.mjs` + `tools/ual2_fullbody_retarget.mjs`）按**骨骼名**映射直接替换 5 份 GLB 内的 9 个 `cb_*` 槽位（GLB 动画总数恒为 60，其余 51 套 `st_*` / 原动作 / `aj_*` 及槽位顺序完全不变）：
- **全身发力链**：`pelvis / spine / chest / neck / head` 用源相对 `A_TPose` 的世界旋转增量驱动目标躯干拧腰与重心前倾后仰；四肢用源关节连线方向经两段向量基矩阵换基（`orientBone`，骨长不变、T/A-pose 差异免疫）；右手腕用 `handRefClip` 参考帧做武器轴标定（细剑/重剑指向持剑警戒角、长杖/圣杖杖首朝上 `vBladeHand` 取反），既保留原手腕剑术花样又不丢杖首朝向。
- **腿部纯方向重定向 + 轻量防穿地保护（重要修正）**：早期 UAL2 版曾叠加一套双脚贴地 IK（`applyGroundedFootIK`）强拉脚踝到地面目标，但 Girl 骨骼大腿 `0.31m`、小腿 `0.16m`（比例约 2:1），与源 UE 人偶（`0.40m / 0.43m`）差异巨大，硬拉脚踝导致膝部屈曲暴增至 **170°**、双踝间距被压到 `0.12m`、双腿剪刀交叉。现已彻底停用该脚钉 IK，保留与源大腿方向误差仅 **0.0°–2.6°** 的纯方向腿骨重定向（膝屈曲角与源动作一致，攻击深弓步约 105–125°），仅叠加 `applyGentleFloorGuard`：**绝不修改任何腿骨旋转**，只在脚趾/脚踝低于地面安全线（踝高 <0.034m、趾高 <0.008m）时按三角核平滑抬升骨盆（上限 0.14m）防穿地；跳跃/低身突进与倒地用独立的 `isJump / isDown` 髋高区间（`ual_slide` 髋降上限 -0.15m，倒地可到 -0.48m 平躺贴地）。同时打包器加入 `compactGlbBinary` 紧凑重排，剔除历史替换遗留的孤儿轨道字节（重复烘焙不再让 GLB 膨胀，紧凑后反而更小）。
- **9 套切片窗口**（均按源原生时间轴人工核验后选定）：`cb_idle`=`Idle_Shield_Loop`；`cb_slash1`=`Sword_Regular_A` 主段+`Rec` 收势；`cb_slash2`=`Sword_Regular_B`+`Rec`；`cb_slash3`=`Sword_Regular_C [0.4,1.12]`；`cb_heavy`=`Sword_Heavy_Combo [2.2,3.06]`；`cb_thrust`=`Sword_Dash [0.033,1.15]`；`cb_guard`=`Sword_Block [0.14,0.72]` 架挡保持段（实测刀轴仰角约 36°、向前分量约 0.75 斜架身前）；`cb_hit`=`Idle_Shield_Break [0,0.5]` 站立头胸猛然后仰顿挫恢复段（不扑倒、不深蹲）；`cb_down`=`Hit_Knockback` 倒地平躺段保持。GLB `extras.source` 保留 `Quaternius UAL2 CC0` 许可溯源标签。

#### 1b. 外挂动作包 `actors/extra-clips.js`（8 套真实全身动作，不增加 GLB 60 套计数）
`actors/silver-extra-clips-data.js` 以 base64 Float32 紧凑存储额外全身轨道，`installExtraClips(player)` 按骨骼名映射安装到任意角色 `ClipPlayer`（髋部平移按角色站姿髋高比例缩放），因此无需重打包 60 套限制即可用原生全身动作：
- `ual_consume`（`Consume` 左手举杯饮用）：主游戏药瓶改挂**左手 `Hand_L`** 并用 4 轮 CCD 驱动 `UpperArm_L / LowerArm_L` 对嘴（实测瓶口距唇约 0.028–0.035m），右手持剑自然下垂于身侧，不再出现右手举剑+药瓶抢嘴。试炼 `R` 喝药也播放同一 `ual_consume`。
- `ual_jump_start / ual_jump_air / ual_land`（`NinjaJump` 三段）：起跳、滞空循环、落地屈膝吸震；主游戏与试炼（`X` 键 0.72m 抛物线跳跃）统一使用。
- `ual_getup`（`LayToIdle` 撑地起身）：倒地（`cb_down`）被救起后由真实状态机触发撑地起身再回到 `cb_idle`；`ual_stagger`（`Idle_Shield_Break` 完整段）用于力竭硬直。
- `ual_slide`（`Shield_Dash [0,0.38]` 低弓步压身突进）：前闪从原来的原地踮脚小跳 `st_jump` 改为低身弓步前冲；左右闪/后闪保留 Stride 侧步/后撤。主游戏适配器与试炼 `Space` 同步接入。

#### 2. 每角色实测物理峰值表对齐命中帧
`rebake:combat` 打包后会用无头 Chrome 重新加载 5 份 GLB，在真骨骼上实测每角色 5 套攻击剪辑的**武器尖端线速度峰值相位**，自动生成 `actors/silver-clip-markers.js`（`GIRL_ATTACK_MARKERS`）。主游戏 `silver-action-math.js` 用 `markerFor(heroIndex, clip)` 配合分段相位重映射把刀尖物理峰值压到 `s.attack.hits[0]/duration`（实测误差约 0.004–0.009 相位）；星门试炼 `silver/game.js` 按角色 ID 查同一张表计算 `atk.hits`，刀光只在命中窗口激活。薇尔拉战技在主游戏为 4 段真实挥剑连击（`cb_slash1 → cb_slash2 → cb_thrust → cb_slash3`），段段对齐 4 次伤害 tick。

#### 2b. 星门试炼连段手感与近战专属战技升级（`silver/game.js`）
- **轻击原速节奏与连段宽限**：三段时长改为 `[0.62, 0.70, 0.78]s`（播放速率约 1.2x / 1.2x / 0.92x，不再以 1.85 倍速度赶工导致轻飘）；除出招中 `t > 0.25*dur` 输入排队外，收招后新增 **0.24s 连段宽限期**（`comboGraceT`），晚半拍按 J 也能接续 `cb_slash2 / cb_slash3` 而不是退回第 1 段。
- **近战角色专属物理战技**：`trySkill` 不再全员播通用 `'magic'`，薇尔拉（`profile.id=1`）用 `cb_slash3` 终结斩、赤璃（`id=3`）用 `cb_heavy` 蓄力碎星重劈、青栀（`id=4`）用 `spin` 旋刃风暴，露克丝/月眠保留 `magic` 法杖施法；`pendingSkills` 法阵爆发时刻 `burstT` 直接取该角色实测武器速度峰值相位 `marker * dur`，刀锋触地瞬间同步引爆法阵、刀光与伤害，爆发窗口内方向键不会误取消动作。

#### 3. 方向受击侧倾与重甲冲击顿挫（主游戏）
- 从模拟层 `knockYaw` 与 `yaw` 计算推力本地分量叠加到 `Spine / Chest / Head`，配合新版 `cb_hit` 站立后仰硬直自然叠加：实测左右推力头部横向位移差约 0.19m、前后约 0.18m。
- **重甲硬直冲击**：在 `light / heavy / skill` 出招中受击（`s.reactionAge` 窗口）叠加衰减顿挫，不打断相位锁定的挥砍动作。

#### 4. 交叉淡入与相位锁定平滑性
`ClipPlayer` 的 `poseSegment` / 相位锁定模式在 `paused=true` 时仍由 `player.update(dt)` 推进 `fadeT` 混合权重，因此相位任意跳变都带 0.065–0.16s 交叉淡入（实测硬切首帧角度跳变比 0.126，无瞬移感）；刀光仅在命中窗发射并带连续轨迹衰减。

#### 5. 验证与实机验收产物
- **逐帧精确验收胶片**（用生产环境 `SilverMainHero.animate` 按真实 dt 连续推进截取，非手摆静态姿势）：`node tools/capture_verified_filmstrips.mjs` 生成 `stills/combat-filmstrips-attacks.jpg`（横斩/反斩/终结/重劈/突刺/4段战技/长杖普攻）与 `stills/combat-filmstrips-reactions.jpg`（格挡/受击/低身突进/左手喝药/跳跃三段/平躺倒地/撑地起身），每张 8 帧连续动作标签均带实测剪辑名与刀尖相位。
- **实机真实慢动作录像**（`node tools/record_combat_showcase.mjs`，在 `requestAnimationFrame` 回调时间戳层做 0.36–0.38 倍时钟缩放，主游戏与试炼都真实减速；关键帧按刀光激活或剪辑相位条件触发截取）：`stills/combat-main-slowmo.webm`（主游戏赤璃 0.38x，7 帧峰值全部命中对应剪辑与刀光窗）与 `stills/combat-trial-slowmo.webm`（试炼赤璃 0.36x，实机三段连击 `cb_slash1→2→3`、重击、`cb_heavy` 战技、`cb_guard`、`ual_slide`、`cb_hit` 真实受伤结算、`ual_consume`、跳跃与落地缓冲），附对应 `*-frames.jpg` 关键帧标签图。文件为 VP9 WebM，浏览器可直接播放。两段录像完成后均用 ffmpeg `libvpx-vp9` 精确裁掉片头加载/剧情字卡（主游戏从第一帧起就是战斗画面），并已用 ffmpeg 从成品 `.webm` 实解码抽取全景帧、下半身放大帧及密集连续帧核验腿型。
- **动作专项与回归测试**：`npm test` 已并入 `tests/silver-actions.mjs`；`npm run test:silver-actions` 跑真实骨骼与双游戏页面浏览器验收（含刀尖峰值对齐误差 <0.035 相位、交叉淡入首帧比 <0.2、左手 CCD 瓶口距 <4.5cm、救起 `ual_getup` 回 `cb_idle`、方向受击位移差、装甲顿挫不打断、前闪 `ual_slide`、试炼 `KeyX` 跳跃峰值 0.72m 与落地缓冲归零）。`npm run rebake:combat` 可随时一键从 UAL2 源 GLB 重烘并刷新峰值表。


## 主线换角：白银五姬替换同行者，原四人转为场景 NPC

自本轮起，五位「白银萌姬馆」少女**直接成为主游戏本体的可玩同行者**，覆盖单人旅程、双人同行（任意选两人组合）、风鸣原、王城远征、悬火绸廊/沉钟船坞/归潮台挑战等主游戏玩法；**原四位同行者（绫夜、白凛、烬羽、沧衡）进入场景成为 NPC**。

- **五位可玩角色（选人索引 0–4）**：
  | 索引 | 角色 | 称号/定位 | 战技（主游戏机制 + 少女专属动作/配色） |
  | --- | --- | --- | --- |
  | 0 | 薇尔拉 | 时计侦探 · 时计双刃速攻 | **时隙斩**：四段连斩，起手瞬间免伤（`cb_slash` 剑术 + 细剑刀光） |
  | 1 | 露克丝 | 紫金贵女 · 紫晶魔导 | **紫晶霜潮**：晶潮魔法波冻结路径敌人（星杖 `magic` 施法动作） |
  | 2 | 赤璃 | 蔷薇剑姬 · 蔷薇重剑破韧 | **蔷薇重绽**：震地重击重创韧性（`cb_heavy` 重劈） |
  | 3 | 月眠 | 月光修女 · 月华圣杖回复 | **月华圣咏**：击退并为同伴和自己回血，弹反时间更长 |
  | 4 | 青栀 | 机巧少女 · 齿轮连斩 | **齿轮风暴**：四段机巧连斩，起手瞬间免伤（`spin` 旋刃动作） |
  - 选人界面改为 5 张全幅立绘卡 + 各自 3D 头像；游戏内 HUD 头像、队伍血条、技能名与图标全部换成五少女资料；双人 `We` 依然互不相同（`L.slice(0,2)` 原生支持任意两人组合）。
  - **战斗与动作**：主游戏 3D 角色对象接口由 `actors/silver-hero-actor.js` 适配（复用 GLB 60 套动作库 + 8 套 UAL2 外挂全身动作：移动 `st_run`/`st_sprint`、三段普攻 `cb_slash1/2/3`、重击 `cb_heavy`、格挡 `cb_guard`、前闪低身突进 `ual_slide`/侧后闪 Stride、受击 `cb_hit`、倒地 `cb_down` 与救起 `ual_getup`、左手喝药 `ual_consume`），动作相位锁定到模拟 `phase` 使剑刃接触与伤害判定同步；同时提供 `blades` 锚点让主游戏原生刀光特效跟随武器，叠加自身刀尖轨迹发光条。
- **原四人作为场景 NPC**（`actors/silver-npcs.js`）：
  - 使用游戏原 `createHero` + 衣橱模型完整渲染，带待机呼吸动作，玩家靠近时自动转头看向玩家。
  - **位置**：主城「落星庭」出生广场灯笼前方两侧迎宾弧线（进城第一眼可见全部四位）；进入「风鸣原」时自动移动到听风驿钟门前的迎宾弧线，地面高度随场景地形 `Pt(x,z)` 贴合；侧线 Boss 竞技场（绸廊/船坞/潮台）自动隐藏以免干扰战斗。
  - **交互表现**：头顶浮动名牌「名字」，玩家在近处停步时只显示一位故人的对白，交战时隐藏。
  - 原 `cast.html` 保留四位原同行者完整 3D 试演，改名为「**故人图鉴**」（与主菜单「白银图鉴」并列互通）。

### 验证与复现脚本

- 一键复现主游戏 bundle 集成补丁（自带原 bundle 干净备份与 SRI 重算）：`python tools/integrate_silver_main.py`（注意：若重跑此脚本，不会触碰独立页 `silver-play.html` / `silver-codex.html`）。
- `npm test`：18 项离线回归（含 5 人各自战技/普攻/弹反模拟、双人 `[0,4]` 协战、白银五姬动作映射纯函数单测，以及纸鸢追踪 `lanterns.mjs`、光照雾场渲染 `vale-render.mjs` 和零传送零无敌纯输入双路线通关模拟 `crossing.mjs` 及 `crossing.mjs --lanterns`）。
- `npm run test:all`：一键串行执行 **31 次全量玩法回归**（18 项离线测试 + 7 个浏览器套件 + 8077 临时服务下的 `ik-check`、4 角色 `contact-check` 移动端手势、`main-motion` 战斗与缩放校验）；自动清理临时服务并只还原本次运行前原本干净的测试截图文件，不覆盖已有未提交改动。
- `npm run test:silver-actions`：五少女动作打磨专项（离线映射单测 + 主游戏真实骨骼浏览器测试：交叉淡入衰减首帧硬切跳变、刀尖线速度峰值实测对齐模拟伤害帧（误差 <5ms）、刀光仅命中窗口激活且收势归零、薇尔拉 4 段战技 4 个真实挥剑剪辑、按 `dodgeYaw-yaw` 的前后左右闪避、锁定侧移/倒放后退步态、喝药药瓶到嘴+仰头+治疗时刻辉光与米制尺寸校验、倒地救起 `ual_getup` 衔接、前闪 `ual_slide` 等）；验收胶片 `stills/combat-filmstrips-attacks.jpg` 与 `stills/combat-filmstrips-reactions.jpg`）。
- `npm run test:main-silver`：主游戏换角 + 老 NPC 浏览器端到端（5 人选人卡、青栀主城 3D 渲染/W/J/Q 实战、4 个 NPC 名牌与气泡、切场景池释放、风鸣原站位、故人图鉴 SRI 与 4 标签、零 pageerror/console error/HTTP ≥400）。
- `npm run test:main-silver-extra`：双人同行两少女同屏、风鸣原覆盖层单例与去重、绸廊挑战菜单与进入验证。
- `npm run test:coverflow`：Cover Flow 深度打磨专项测试（默认记忆与刷新持久化、弹簧连续轨迹与中途反向打断、无 CSS transform transition、中心/邻卡/远卡宽度与角度及 z-index 层级、拖拽跟手分数偏移、首尾橡皮筋过冲回弹、空闲零 layout 写入、Canvas 实际像素旋转与开关静止、底部按钮键盘意图精确触发、点主卡进游戏选对人、双人 `[2,3]` 分配与徽章飞入动画、旋转垫轻点 45°、原始手柄轮询切卡/换槽/分配、1280×720 紧凑视口不溢出、零报错）。
- Cover Flow 验收图：`stills/coverflow-default-center.jpg`、`coverflow-lux-selected.jpg`、`coverflow-coop.jpg`。原选人/主城验收图：`stills/main-silver-select.jpg`、`main-silver-spawn-npc.jpg`、`main-silver-combat.jpg`、`main-silver-coop.jpg`、`main-silver-vale.jpg`、`legacy-cast-archive.jpg`。

---

### 参考 Ajian Motion 新增的 10 套全身动作（MIT）

参考并接入了开源程序化人体动画引擎 [Ajian Motion](https://github.com/Ajian-Motion/ajian-motion)（fork 参考自 CNSleepybear/ajian-motion）：
- **许可边界**：严格按其 `NOTICE` 仅使用 MIT 许可的引擎代码、示例动作轨迹、51 关节骨架模式及由其引擎生成的动作数据；**完全不使用、不加载阿笺 AC02 角色模型或人物资产**。许可与 NOTICE 归档在 `vendor/AJIAN-LICENSE.txt`、`vendor/AJIAN-NOTICE.md`，并列入 `credits.html`。
- **自包含可复现数据**：源轨迹（10 条）与骨架模式存放在 `tools/ajian_data/`（`curated_tracks.json` 3.0MB、`rig_schema.json`），不依赖外部克隆目录。
- **重定向方法**（`tools/ajian_retarget.py`）：向量化解包源 51 关节世界位置与旋转 → 躯干/颈/头/手/脚用相对静止姿态的世界旋转差映射；腿部取源膝盖弯曲平面 + 源世界脚踝目标按身高比例做女孩双骨 IK 与髋高可达上限约束；手臂做双段方向对齐。按空间左右侧（`-X` / `+X`）配对关节并用断言校验，避免左右标签约定差异。
- **动作清单（`aj_*` 10 套）**：向前迈步、向后退步、侧向迈步（均含真实跨步位移）、转身回看、转身招手、**原地小跑招手（循环，扣除了源 8.4 m 前进行程）**、**俯身拾物（裁去走近桌面前导并归零净漂移）**、左迈献礼、腕部疾切（自动按腕部速度裁取最密集 2.9 s 段）、骑士持剑礼（用 Ajian `--scene` 事件配方 `bow+arm+look+nod` 自定义生成并加剑/杖刃尖瞄准）。
- **接入位置**：五份正式 GLB 现为 **60 套动画**；「白银图鉴」动作页新增 `Ajian 全身 10` 筛选分组（独立青绿标签，不计入 41 主线点亮，附来源与说明）；独立「星门试炼」页 `B` 键动作库扩至 60 套，且非战斗礼仪动作可随时按 WASD 移动打断。

## 星门试炼 · 白银五姬（全新角色与白银图鉴）

五位「白银萌姬馆」少女正式接入《龙城 · 逆月》本体，拥有独立的角色档案、专属武器与战技、60 套动作（41 套标准/原创 + 9 套 CC0 剑术 + 10 套 Ajian MIT 全身动作）、可玩的遗灯守卫战，以及全新的**白银图鉴**（不替换原有四位同行者的剧情内核）。

- **主游戏入口**：标题主菜单新增「星门试炼 · 白银五姬」（键盘 `↑ ↓` 选择，`Enter` 进入；手柄同样支持），左上角页脚链接新增「白银图鉴」；旧「同行者图鉴」（`cast.html`）顶部导航也加入了「白银图鉴」直达链接。
- **星门试炼可玩模式**（`silver-play.html`）：
  - 五位新角色全部可出战：**薇尔拉**（时隙定格：时滞星盘控场）、**露克丝**（紫晶星辉：爆发+晶盾）、**赤璃**（蔷薇夜宴：破韧灼烧法阵）、**青栀**（机巧齿轮风暴：齿轮环绕+追踪弹幕）、**月眠**（月华圣咏：群疗+复苏倒地同伴）。
  - 队伍编制支持独行、三人小队、五人全团；AI 同伴会跟随、索敌普攻与自动释放战技；按 `1–5` 或 `Tab`（或点击左侧小队条）随时切换操控角色，替补角色可换入救场，靠近倒地同伴按 `E` 救援。
  - **真剑术动作与刀光**：五位角色 GLB 内额外烘焙了 9 套 `cb_*` 实战剑术（源自 Quaternius UAL2 CC0 剑术采样，经双轴方向对齐 + 腕关节刃尖精确瞄准 + 握拳扣柄手指预设离线烘焙，工具 `tools/inject_battle_clips.py`）。轻击三连段、蓄力重劈、反击突刺、弹反格挡、受击后仰、力竭跪地均原生播放完整动作剪辑，接触帧与伤害判定帧严格对齐；刀光采用跟随刀尖历史轨迹的窄带发光条（`BladeTrail`）叠加细窄发光新月弧。战斗带软锁定面向与贴身碰撞分离，倒地按 `E` 救援时播放 `st_standUp` 起身。
  - 战斗操作与主游戏一致：`J`/左键三段轻击、`K`/右键重击、`Space` 闪避（带无敌帧与完美闪避「返星」）、`F` 弹反（金闪奖励与破韧）、`Q` 战技、`R` 饮药、`E` 点亮/休整三座星纹遗灯。补充：`V` 慢走、`C` 蹲伏、`X` 跳跃、`B` 打开游戏内 **41 套动作实时试演抽屉**（可在大世界战场里表演全部原创与 Stride 动作）、鼠标拖动转镜头/滚轮缩放、`Esc` 暂停。手柄标准映射同步支持（左摇杆移动、LT 疾跑、右摇杆镜头）。
  - 关卡共四幕（残月影偶 → 失誓银卫 → 混编围猎 → 小 Boss「银骸执事 · 奥兰」）。Boss 的「四方断风」复刻主游戏扇区预警玩法：**四向红纹扇区留对角空隙**，赤纹转金最后 0.3 秒按 `F` 可直接锁定金闪弹反。通关记录与 S/A/B 评级按队伍人数分档保存在本机。
- **全新白银图鉴**（`silver-codex.html`）：
  - **角色档案**：背景故事、星庭战姿、专属战技说明与**舞台战技特效预览**、五维能力条、点击复制的代表色卡，以及与星门试炼通关纪录联动的战绩栏；一键「带她去星庭出战」。
  - **动作图鉴（41 套）**：原创 12 + Stride 29（步态循环 / 跳跃与蹲姿 / 转向与步法 / 翻越与上下台），支持筛选、搜索、循环/定格标记、¼ 倍速、单帧步进、进度拖动与「演完自动回待机」。每试演一个动作点亮一枚金点，五位角色各有一枚收录印章，全部保存在 localStorage。集齐 5 枚角色印章解锁「圆桌礼特别编舞」合影，点亮 41/41 动作获得「星辉传说」称号徽章（同时显示在试炼选人页）。
  - **机位与原画叠比**：脸部/近景/正面/3-4 侧/侧/背/**右手骨骼跟拍特写**机位；「原画对比」支持正面、背面原画大图及**原画 × 实时 3D 拖动分隔线叠比**（自动采样原画底色统一舞台背景、扫描立绘人物包围盒自动对齐 3D 身高与鞋底线）；动作图鉴另附「实战剑术 9」分组可预览全部烘焙剑招与刀光，「📷 壁纸」按钮可一键导出带角色署名的 PNG 高清壁纸。另有「NPR 工坊」（NPR↔PBR 连续混合、锐化、描边、边缘光、背景预设、线框拓扑查看、下载 GLB）。支持键盘与手柄操作。
- **战斗与渲染实现**：`silver/actor.js` 在 `ClipPlayer` 之上叠加程序化上身动作层（可与奔跑/待机下半身自由组合，实现跑打），专属武器按前臂共线刃轴（手腕角约 25°）与虎口方向精确挂到 `Hand_R` 骨并做米制缩放换算；杖/权杖采用杖头朝上持握；敌人与星庭场景为程序化哥特白银风格模型，配 `silver/vfx.js` 特效池与 `silver/sound.js` WebAudio 合成音效，无需外部音频资源。

### 验收与测试

- `npm test` 已加入 `tests/silver.mjs`：离线检查 5 人元数据、五份正式 GLB 各含 41 套动画与 30 根指骨、步态步幅参数、主菜单入口、SRI 完整性哈希与许可证文件。
- `npm run test:silver-browser`：自动在独立端口（默认 8142）启动 `server.cjs` 并用 Playwright 跑真实浏览器端到端验收（主菜单/旧图鉴跳转、图鉴点亮持久化与叠比、五人全团战斗/遗灯/动作抽屉/切换/暂停，并断言零 `pageerror`、零 console error、零 HTTP ≥ 400）。
- 正式验收截图存档于 `stills/`：`main-menu-silver-entry.jpg`、`silver-trial-select.jpg`、`silver-trial-party-combat.jpg`、`silver-trial-natural-a.jpg`、`silver-trial-natural-b.jpg`、`silver-codex-actions.jpg`、`silver-codex-battle.jpg`、`silver-codex-lineup.jpg`、`silver-codex-compare.jpg`。
- 第三方许可：Stride 动作库（MIT License, Copyright (c) 2026 jakey）及上游 Motion Lab（MIT License, Copyright (c) 2026 blendi）许可文本与声明已归档至 `vendor/STRIDE-LICENSE.txt`、`vendor/MOTION-LAB-LICENSE.txt`、`vendor/STRIDE-NOTICES.md`，并在 `credits.html` 列出。

## V40 · 风鸣原

在本地启动静态服务后，打开 [风鸣原选人](http://localhost:8080/?vale=1)，从听风驿出发，进度按队伍单独保存。也可在王城远征中，从望月津向西过桥。按 `M` 切换舆图，靠近遗灯按 `E` 休整。在已点亮的遗灯旁打开舆图，可传送至其他已点亮的遗灯。

沿东路到白芒渡敲响芦雪铃，沿西路到丹枫林敲响丹枫铃。先后顺序自选。双铃响后北上悬月关，击败断鸢侯。远离敌人时，风鸣原内疾跑不消耗体力。

**悬月关**　断鸢侯的生命降到 54% 时进入「断线」。看他举剑、展开六面鸢旗，「四方断风」会在地上标出四个扇区。等他锁定方向后向侧面走进空隙，或在赤纹转金时按 `F` 弹反，接 `K` 重击。击败他后到石晷中央按 `E` 敲响天风古钟。

[直接试战断鸢侯](http://localhost:8080/?vale=spire) 使用 4 级赤璃从关前开始。双铃已响，死亡后在关前重试。试战全程不写入队伍存档。

**归灯祠**　按 `M` 选择「追踪归灯祠」。在纸鸢丘拾取断线纸鸢，到镜草泽月轮下的遗灯前按 `E` 寄放。放灯后，归灯祠会成为新的休憩与传送点。移动或转动视角可以收回镜头。支线不影响敲钟顺序，已有纸鸢的队伍可以直接去镜草泽。

[归灯祠试映](http://localhost:8080/?vale=lights) 从镜草泽岸边开始，已携带纸鸢。沿初始视角向前走到遗灯，停下按 `E`。试映不写入存档，刷新可以重看。

精致 3D 以风鸣原的山路高程、树冠和水岸生成雾场。冷雾随风移动，拱门和林木在逆光下投出光束。听风驿的双像与烛台标记入口，穿过镜草泽时可以看见水面倒影和脚步波纹。北关石晷为决战留出完整的闪避空间。

主游戏和绸廊回放默认使用「精致 3D」，不再根据触屏自动降档。主游戏保留已保存的手动选择。「流畅 3D」使用距离雾和简化的水面光照。「月庭绘卷」按同一份路线和地标绘制。

四位同行者的 3D 攻击、弹反与受击叠加了骨盆、胸肩和手臂的动作采样，保留原本的落脚、剑刃目标和命中时机。手臂重定向使用胸腔坐标系中的骨段方向与肘平面，在接近伸直和反向的奇异区连续衰减，并以固定半球插值避免肩肘跳变。V41 增加最大 12 mm 的虚拟锁骨联动，并在中立状态或切换旧版时完全复位。在 [绸廊慢放](http://localhost:8080/court.html?play=1&test=1&quality=high) 按 `T` 循环对照 V39 原版、V40 旧版和 V41 新版，空格暂停，按 `.` 逐帧查看。

[优化前后关键帧](stills/motion-v40-v41.jpg) · [三联动作对比](stills/motion-v40-v41-sequence.jpg) · [2.83 秒慢放对比视频](stills/motion-v40-v41.webm)

### 面部与表情修复

以 `art/cast.webp` 的角色艺术图为基准，分别设置四名角色的眼裂、虹膜比例和下颌强度，不再共用一套放大圆眼。烬羽恢复石榴红虹膜、较直的鼻线、收紧下颌和薄唇；角膜反射保留虹膜色相，张嘴、眉毛和视线位移均限制在局部小幅度内。几何修改保留稳定的绑定坐标，避免表情驱动再次破坏基础脸形。侧脸进一步校准鼻梁、鼻尖和鼻底曲线；发束按独立通道收薄发冠、打开刘海并分离发梢，避免亮粉色圆壳轮廓。绫夜、白凛和沧衡分别使用独立的双马尾、高马尾和深色分束收束参数，并校准冷银、冰蓝与深青发色。

[艺术图／修复前／修复后](stills/face-art-before-after.jpg) · [五机位修复对照](stills/face-before-after-sequence.jpg) · [四名角色修复近景](stills/cast-face-restored.jpg) · [侧脸鼻线与发束对照](stills/jinyu-profile-before-after.jpg) · [三人侧脸与发束对照](stills/cast-profile-before-after.jpg) · [四人战斗表情同帧矩阵](stills/combat-expression-matrix.jpg) · [受击／翻滚／死亡矩阵](stills/combat-expression-critical.jpg)

### 开发与验证

- `npm test` 依次执行模型、动作、路线和战斗回归。
- `node tests/rig.mjs` 检查四名角色的标准骨骼、绑定数据、权重归一化、零权重顶点及左右手臂权重隔离。
- `node tests/face.mjs` 检查四名角色面部几何的有限位移、稳定绑定坐标和局部表情变形上限。
- `node tests/sword.mjs` 检查中性骨架与非零绑定旋转骨架的端点、归一化四元数、关节连续性，以及虚拟锁骨在中立状态和版本切换时的复位。
- `node tests/vale.mjs` 检查旧进度、双向过桥、路面、灯下传送、双人队伍、战斗和关节连续性。
- `node tests/vale-render.mjs` 检查两档光照过渡、湿地雾场、返城还原和远近物件剔除。
- `node tests/lanterns.mjs` 检查归灯指引、旧存档、双人寄放、打断镜头和往返传送。
- `node tests/duel.mjs` 对照判定与预警的角度、范围和金闪，回归闪避、打断、弹反、转阶段、四名角色及双人通关。
- `node tests/crossing.mjs --lanterns` 沿南坡捡纸鸢、寄放并继续完成双铃与北关战斗。
- `node tests/crossing.mjs` 以 60 Hz 输入从听风驿过双铃、涉水、登关并完成战斗。
- 游戏直接读取 `actors/sword-frames.js`。要重新生成，解压 [Quaternius UAL2 Standard 存档](https://github.com/MightyBubble/Ludots-Assets/blob/fab331eff1cb9c552c60399ea10186ef675cd460/animations/Quaternius-Universal-Animation-Library-2-Standard.zip) 后执行 `node tools/bake-sword.mjs <UAL2_Standard.glb 的路径>`。脚本针对该版骨架及帧区间编写，压缩包 SHA-256 为 `4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68`。运行游戏无需载入原始动作包。

## V39 · 回锋

四位同行者更新了面部轮廓、眼神光与动态发丝。轻重击调整了落脚与收势，弹反、回锋和轻击分别使用不同的火花、停顿和击音。悬火绸廊加入灯火反射与局部间接光。

- [回锋慢放](https://cnsleepybear.github.io/dragonfall-trial/court.html?play=1&test=1&quality=high)　从第 525 帧开始半速播放。按 `B` 开关击音，空格暂停，按 `.` 逐帧查看弹反、回锋和轻击。
- [灯下巡览](https://cnsleepybear.github.io/dragonfall-trial/court.html?shot=6&light=1&quality=high)　按 `G` 对照间接光，`L` 切换曝光，`N` 预览命灯亮度。

## 悬火绸廊

从 [月门余照](https://cnsleepybear.github.io/dragonfall-trial/?vista=afterlight) 选择「悬火绸廊」，点燃誓灯，迎战照夜侯。挑战单独记录成绩，保留主线进度。

- [烬羽特写](https://cnsleepybear.github.io/dragonfall-trial/court.html?portrait=1)　按 `P` 切换五个近景，空格定格，`F7` 对照皮肤、眼睛和发束的光照。
- [实战回放](https://cnsleepybear.github.io/dragonfall-trial/court.html?play=1)　拖动时间条或按 `.` 逐帧查看重击、弹反和衣摆运动。回放不写入个人纪录。
- [绸廊巡览](https://cnsleepybear.github.io/dragonfall-trial/court.html)　按数字键 `1–9` 选择机位，`F8` 切换烘焙，`F9` 切换动态光影，`F10` 切换光影增强。按 `H` 隐藏界面，`C` 存图。

## 在线体验

- **[开始试玩](https://cnsleepybear.github.io/dragonfall-trial/)**：从南岸踏入龙城，支持单人旅程与本地双人同屏。
- **[王城远征](https://cnsleepybear.github.io/dragonfall-trial/?realm=1)**：从祁阙身后的长桥出发，使用独立存档。
- **[黎明之钟](https://cnsleepybear.github.io/dragonfall-trial/reel.html)**：31 秒第一章短片，可切换 WebGL 2 实时演绎或视频播放，不写入存档。
- **[同行者图鉴](https://cnsleepybear.github.io/dragonfall-trial/cast.html?hero=0#portrait)**：查看角色近景、庭院全身与动作试演。
- **[版权与致谢](https://cnsleepybear.github.io/dragonfall-trial/credits.html)**：查看试玩授权范围及第三方许可。

## 同行者

| 角色 | 身份 | 战斗定位 | 战技 |
| --- | --- | --- | --- |
| [绫夜](https://cnsleepybear.github.io/dragonfall-trial/cast.html?hero=0#portrait) | 逐星使 | 双刃 · 速攻 | **星返**：双刃连斩三次，起手瞬间免伤。 |
| [白凛](https://cnsleepybear.github.io/dragonfall-trial/cast.html?hero=1#portrait) | 霜歌者 | 霜剑 · 控制 | **雪寂**：向前放出霜潮，冻结路径上的敌人。 |
| [烬羽](https://cnsleepybear.github.io/dragonfall-trial/cast.html?hero=2#portrait) | 焚花令 | 重剑 · 破韧 | **天烬**：重击震裂地面，重创周围敌人的韧性。 |
| [沧衡](https://cnsleepybear.github.io/dragonfall-trial/cast.html?hero=3#portrait) | 听潮客 | 玉剑 · 回复 | **回澜**：击退近身敌人，为自己和同伴恢复生命；弹反时间更长。 |

## 试玩内容

- **单人与双人同行**：独自入城，或使用方向键与数字小键盘进行本地双人同屏；同屏时首个手柄控制 2P。
- **动作战斗**：轻重攻击、闪避、弹反、战技与饮药；利用「迎击」破韧，以「返月」闪避反击。
- **探索与成长**：点亮遗灯、收集月尘并升级，寻找故人的三段旧事，解锁额外药瓶。
- **王城远征**：沿两翼登城敲钟，开启传送与捷径；远征进度与原有旅程分开保存。
- **画面模式**：精致 3D、流畅 3D 与「月庭绘卷」透视模式；无法启用 WebGL 的设备可使用绘卷模式。
- **本机存档**：进度保存在当前浏览器。清除网站数据或更换设备后，进度不会自动恢复。

## 操作指南

| 动作 | 1P　键鼠 | 2P　小键盘 | 手柄 |
| --- | --- | --- | --- |
| 移动 / 疾跑 | WASD / Shift | 方向键 / 0 | 左摇杆 / LT |
| 轻击 / 重击 | J / K 或鼠标左 / 右键 | 1 / 2 | X / Y |
| 闪避 / 弹反 | 空格 / F | 3 / 4 | A / LB |
| 战技 / 饮药 | Q / R | 5 / 6 | RB / B |
| 互动 / 锁定 | E / Tab | Enter / 7 | RT / 右摇杆按下 |
| 转动视角 | 鼠标拖动 / Z / C | 共享视角 | 右摇杆 |

- 鼠标滚轮缩放，`V` 回正视角，`M` 打开舆图，`Esc` 暂停。
- 3D 模式下按 `P` 暂停取景；精致 3D 模式可按 `F4` 切换水面反射。
- 手柄：`Start` 暂停，`View` 开关舆图；十字键选择，A 确认，B 返回。
- 没有数字小键盘时，2P 可使用数字行 `7`、`8`、`9`、`0`、`-`、`=`，依次对应轻击、重击、闪避、弹反、战技和饮药。
- 靠近倒下的同伴，互动并消耗一瓶药即可救援。

## 本地运行

本仓库是已构建的静态站点，无需安装依赖或编译。请通过 HTTP 服务访问，不要直接双击 HTML 文件。

```bash
npm run dev
```

然后打开 `http://localhost:7100/`。需要沿用文中的 8080 端口链接时，执行 `npm run dev -- --port 8080`。也可以使用 `python -m http.server 8080` 或任意静态网站服务器托管本目录。

浏览器动作对照工具需要执行一次 `npm install`。预览服务运行在 8077 端口时，可用 `npm run compare:motion` 录制并合成 V40／V41 对比图与慢放视频，用 `npm run compare:face` 生成艺术图与面部修复对照，用 `npm run compare:profile` 生成烬羽侧脸鼻线与发束对照，用 `npm run compare:cast` 生成另外三名角色的侧脸与发束对照，用 `npm run compare:combat` 生成四人战斗表情同帧矩阵，用 `npm run compare:critical` 生成受击、翻滚与死亡矩阵，用 `npm run compare:expressions` 一次完成全部八状态验收，用 `npm run verify:main` 检查主游戏输入、画面、帧率与浏览器错误。单独录制或合成动作对照时，分别执行 `npm run capture:motion` 与 `npm run compose:motion`。

## 资源结构

```text
index.html          游戏入口
reel.html           黎明之钟放映厅
cast.html           同行者图鉴
court.html          绸廊巡览、角色特写与战斗回放
credits.html        版权与致谢
actors/             角色材质、头部烘焙数据、动作与布料
vale/               风鸣原地形、道路、植被、水面和舆图
silk/               悬火绸廊与烘焙光照
tide/               归潮台
harbor/             沉钟船坞
dusk/               场景材质与空间音效
art/                标题、纹章、场景与字体资源
stills/             截图、角色近景及动作录像
vault/              游戏二进制资源
vendor/             第三方许可文本
l-*.js / l-*.css    已构建的脚本与样式
```

## 版权与许可

© 2026 龙城 · 逆月。欢迎分享试玩网址和自己的游玩体验。

本次开放浏览器试玩，游戏工程、角色模型、贴图、动画与音乐的再分发及商用授权不包含在内。第三方内容依各自许可使用：

- [Three.js · MIT License](vendor/THREE-LICENSE.txt)
- [Noto · SIL Open Font License](vendor/NOTO-OFL.txt)
- [Quaternius · Universal Animation Library 2](https://quaternius.com/packs/universalanimationlibrary2.html) · [CC0 1.0](vendor/QUATERNIUS-CC0.txt)　剑术、格挡与受击动作采样
- Poly Haven · CC0 1.0　[Rock 01](https://polyhaven.com/a/rock_01) 和 [Mossy Rock](https://polyhaven.com/a/mossy_rock)
