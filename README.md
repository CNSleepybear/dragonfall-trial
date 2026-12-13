# 龙城 · 逆月 DRAGONFALL

> V26 公开试玩 · 浏览器 WebGL 动作 RPG

![龙城 · 逆月](stills/dawn-cover.webp)

月蚀之夜，四位同行者踏入龙城。穿过月轮，点亮遗灯，敲响城中沉睡的钟。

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
python -m http.server 8080
```

然后打开 `http://localhost:8080/`。也可以使用任意静态网站服务器托管本目录。

## 资源结构

```text
index.html          游戏入口
reel.html           黎明之钟放映厅
cast.html           同行者图鉴
credits.html        版权与致谢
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
