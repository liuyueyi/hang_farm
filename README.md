# 🌙 星辉牧场 · Starlit Ranch

一款 **2.5D 卡通像素风** 的放置类挂机牧场页游。

农田与牲畜自动产出原料，牧场精灵来回搬运，工坊把原料加工成高附加值成品，自动出售或交付订单换取金币；攒够金币举行庆典「转生」，把金币兑换成星光，点亮永久天赋，再来一轮更快的经营。

**Phaser 3 + Vite + TypeScript** · 程序化像素美术 + Kenney / CraftPix 免费素材 · 单页应用

![新玩家首屏与下一步目标](docs/screenshots/start-guide.png)

---

## 快速开始

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

构建与预览：

```bash
npm run build        # tsc --noEmit && vite build → dist/
npm run preview      # http://127.0.0.1:4173
npm run typecheck    # 只做类型检查
```

需要 Node.js ≥ 18。

---

## 部署（GitHub Pages）

线上地址：**https://liuyueyi.github.io/hang_farm/**

仓库：https://github.com/liuyueyi/hang_farm

部署由 GitHub Actions 完成（`.github/workflows/deploy.yml`）：推送到 `main` 分支后自动 `npm ci` → `npm run build` → 上传 `dist/` 并发布到 Pages，无需手动操作。

**首次需要一次性开启 Pages**（之后每次推送全自动）：

> 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。

开启后回到 **Actions → Deploy to GitHub Pages**，点 **Re-run all jobs**（或随便推一个提交）即可完成第一次发布。

> 这一步无法自动化：`GITHUB_TOKEN` 只有 `pages: write`，创建 Pages 站点需要仓库管理员权限，`configure-pages` 的 `enablement: true` 会报 `Resource not accessible by integration`。工作流里仍保留该参数，站点已存在时它是空操作。

### 子路径部署是怎么处理的

项目页面的地址是 `https://liuyueyi.github.io/hang_farm/`，站点根在 `/hang_farm/` 而不是 `/`。为此：

- `vite.config.ts` 用 `base: './'`，产出的 `index.html` 引用 `./assets/...`，本地 dev（根路径）和 Pages（子路径）都能用
- 素材清单里写的是可读的根绝对路径（`/assets/kenney/...`），`src/game/art/external.ts` 在加载前会拼上 `import.meta.env.BASE_URL`，实际请求变成 `./assets/kenney/...`，不会 404
- `public/.nojekyll` 保证即使切换成「从分支部署」也不会被 Jekyll 处理

> 换成别的仓库名 / 自定义域名时不需要改代码：`base: './'` 与 `BASE_URL` 已经和路径解耦。

---

## 玩法

### 核心循环

```
农田/牲畜 → 精灵搬运 → 工坊加工 → 自动出售 / 交付订单 → 金币
                                              ↓
                    扩建农田 / 买牲畜 / 建工坊 / 升级 / 扩张地图
                                              ↓
                                     转生 → 星光 → 永久天赋
```

### 操作

| 操作 | 效果 |
|---|---|
| 点击**成熟农田** | 立即收获 |
| 点击**空地** | 种下当前选中的作物 |
| 点击**生长中的农田** | 显示生长进度 |
| 点击**牲畜** | 抚摸，产出进度 +0.9 秒（1 秒冷却） |
| 拖拽画面 | 平移视角 |
| 滚轮 | 缩放（0.24× – 2.0×） |

### 操作栏

操作栏按「建设 / 生产 / 运营」分三组，窄屏（<1180px）后两组自动只留图标：

| 按钮 | 说明 |
|---|---|
| 🏞️ 领地 | **扩张地图**（5 级）、**扩建畜栏**（7 种）；可扩张时按钮金色呼吸 |
| 🌱 农田 | 扩建一块农田（显示 `已开垦/上限`） |
| 🏗️ 工坊 | 建造 / 升级 **15 座**工坊 |
| 🐄 动物 | 购买 **7 种**牲畜 |
| 🧚 精灵 | **专职精灵**：开荒 / 渔夫 / 矿工 / 猎人 |
| ✨ 雇佣 | 增加自动搬运的牧场精灵（上限 8） |
| 🔧 工具 | 全局加速 +25%/级 |
| 🪙 市场 | 手动出售原料与成品，切换自动出售 |
| 🎪 庆典 | 转生：金币 → 星光 → 永久天赋 |

右下角浮动按钮：👁 极简模式（只留状态条与操作栏）、❓ 帮助、💾 存档。

右上角是**订单板**，交付订单可获得 1.5×–7.8× 的溢价金币，部分订单还给星光；点标题可折叠，标题角标显示当前可交付数量。

### 下一步目标

左侧中部的**目标卡**会跟着你的进度自动推进，不用自己猜该干什么：

```
收获 3 次作物 → 交付第一笔订单 → 开垦 6 块农田 → 雇佣 2 名精灵
→ 招募开荒精灵 → 建成 3 座工坊 → 养 3 种牲畜 → 扩张到溪畔牧场
→ 招募渔夫精灵 → 举办庆典 → 开垦全部五级领地
```

卡片显示当前目标的进度条和小提示，点右侧按钮能**一键跳到对应面板或定位到成熟农田**；目标完成后会自动切换下一个。全部达成后会变成「🏆 牧场大师」。标题栏可点击折叠，极简模式下自动隐藏。

### 地图扩张（核心新系统）

牧场从一块 16×14 的浮空小岛开始，分**五级**扩张，每一级解锁新的主题区域：

| 等级 | 名称 | 主题 | 尺寸 | 农田 | 工坊位 | 畜栏 | 地形 / 区域 |
|---|---|---|---|---|---|---|---|
| 1 | 青草小筑 | 🌱 青草牧场 | 16×14 | 12 | 6 | 4 | 小池塘 + 芦苇滩 |
| 2 | 溪畔牧场 | 💧 溪流湖泊 | 20×16 | 20 | 9 | 5 | 湖泊 + 河流 + 山 + 芦苇滩 |
| 3 | 星辉庄园 | ⭐ 星辉庄园 | 24×18 | 30 | 12 | 5 | 大湖 + 蜿蜒河流 + 双峰山 |
| 4 | 翠林秘境 | 🌲 翠林秘境 | 28×20 | 36 | 12 | 7 | 森林地带 + 野生动物 + 浆果灌木 |
| 5 | 金穗原野 | 🌾 金穗麦田 | 32×22 | 56 | 12 | 7 | 麦田地带 + 干草堆 + 果篮道具 |

扩张需要累计收入达标 + 支付金币，扩张后整座岛、地形、道路、建筑位全部重建。地形是**程序化栅格生成**的：河流是折线距离场，湖泊是椭圆，山体是圆形区域 + 等轴测锥体渲染；主题区域（森林 / 麦田 / 芦苇）是带半径的椭圆场，只铺在空白草地上，不会盖住农田与建筑。

- **森林区**：深绿林地瓦片 + 密集果树、浆果灌木、蘑菇，还有狐狸 / 鹿 / 野猪 / 野兔 / 松鸡五种野生动物在林间游走（点击可互动，纯装饰不参与经济）
- **麦田区**：金黄麦浪瓦片 + 干草捆、果篮、木箱、麻袋等 CraftPix 道具
- **芦苇滩**：水边浅滩瓦片 + 麦穗状芦苇，配棕榈树

第 4、5 级解锁新畜栏：**小猪**（产猪肉）与**火鸡**（产火鸡蛋），两者都有独立订单。

#### 扩张在场景里看得见

以前扩张入口只藏在「🏞️ 领地」弹窗里，玩家在牧场中完全看不到「还有地方可以长」。现在地图边缘有了一套**开荒营地**：

- **迷雾荒野**：下一级地图新增的格子被画成暗色雾地 + 暗色树影，一眼看出「那边还没开垦」
- **界碑木桩**：沿南 / 东边界每 2 格插一根尖头木桩 + 麻绳，圈出当前领地
- **帐篷 + 木牌**：营地里的木牌写着「🌾 下一站：翠林秘境 · 累计 2.0k 金 · 花费 1.3k 金」，可开垦时呼吸发光并跳出箭头，点击直接打开领地面板
- 木牌随相机**反向缩放**（`1/zoom`，clamp 0.55–3.4），放大到 2.4× 也不会糊住画面
- 满级后木牌变成「🌍 全境已开垦」

营地选址用 `campZone()` 固定在地图东南角，并让 `isOccupied()` 排除这块区域，保证帐篷木牌不会被树或栅栏压住；河流入海口也从东南角移到了南侧中段，避免营地泡在水里。

### 专职精灵（四类采集者）

牧场精灵（✨ 雇佣）负责在农田/工坊之间搬运；**专职精灵**则是常驻在某个地貌上的采集者，不占工人位、不需要路径导航，站在固定位置按周期产出原料：

| 精灵 | 常驻位置 | 产出 | 周期 | 招募价 | 解锁 |
|---|---|---|---|---|---|
| 🪓 开荒精灵 | 开荒营地帐篷旁 | 🪵 木材 | 8s | 300 | 一开始 |
| 🎣 渔夫精灵 | 最大湖泊岸边 | 🐟 鲜鱼 | 10s | 4.8k | 二级地图 |
| ⛏️ 矿工精灵 | 山脚岩石区 | 🪨 矿石 | 15s | 700k | 三级地图 |
| 🏹 猎人精灵 | 森林深处空地 | 🍖 兽肉（每 3 次 +1 🧶 兽皮） | 12s | 2.4M | 四级地图 |

- **升级**：最高 5 级，每级提速 35%（`1 + (lv-1) × 0.35`），价格按 1.9× 递增
- **开荒折扣**：开荒精灵每级让地图扩张便宜 5%，满级 **-25%**，领地面板会写明「🪓 开荒折扣 -20%」和已省金额
- **选址**：`core/gathering.ts` 按地貌挑位置 —— 渔夫站最大湖泊的岸边干地、矿工站山脚、猎人用 `forestOpenSpot()` 在森林里挑「离畜栏最远」的空地（否则会生在栅栏里）、开荒精灵站帐篷旁
- **离线也干活**：`stepSpecialists()` 挂在 `Simulation.step()` 里，离线结算自动快进
- **可见反馈**：场景里头顶有进度条，采集完成会弹跳，原地小幅踱步，点击打开精灵面板

新素材接上了完整的加工与订单闭环：**熏肉坊**（兽肉×2 → 🥓 熏肉）、**鱼罐头厂**（鲜鱼×3 → 🐠 鱼罐头）、**锻造坊**（矿石×2 + 木材×2 → ⚙️ 锭），并新增 9 个相关订单。

### 生产链（15 座工坊 / 3 个层级）

**一阶（原料 → 成品）**
- 🍞 面包坊：2 小麦 → 面包
- 🌾 磨坊：3 燕麦 → 燕麦片
- 🧵 织布坊：3 羊毛 → 毛呢
- 🧀 乳品厂：3 牛奶 → 奶酪
- 🧈 奶油坊：4 牛奶 + 2 鸭蛋 → 黄油
- 🍯 蜂坊：3 蜂蜜 → 蜜罐
- 🥫 罐头厂：2 南瓜 + 2 玉米 → 果酱罐头
- 🍬 榨糖厂：3 甘蔗 → 砂糖
- 🎂 星辉工坊：2 星辉麦 + 1 月光莓 → 星辉蛋糕
- 🥓 熏肉坊：2 兽肉 → 熏肉（需四级地图）
- 🐠 鱼罐头厂：3 鲜鱼 → 鱼罐头（需四级地图）
- ⚙️ 锻造坊：2 矿石 + 2 木材 → 锭（需五级地图）

**二阶（成品 + 原料 → 更高成品）**
- 👕 裁缝铺：2 毛呢 → 成衣
- 🍺 酒馆：2 燕麦片 + 2 砂糖 → 麦酒

**三阶**
- 🔭 观星台：1 星辉蛋糕 + 2 砂糖 → 星石

成品也能作为配方输入 —— 精灵会从仓库里搬运成品送到工坊，二级加工链因此成立。

### 新增作物与牲畜

| 作物 | 生长 | 产量 | 解锁 | 用途 |
|---|---|---|---|---|
| 🌾 燕麦 | 20s | 3 | 900 | 磨坊 |
| 🎋 甘蔗 | 48s | 3 | 30,000 | 榨糖厂 |

| 牲畜 | 产出 | 周期 | 解锁 | 用途 |
|---|---|---|---|---|
| 🦆 鸭子 | 鸭蛋 | 14s | 4,000 | 奶油坊 |

### 畜栏扩建

每种畜栏可扩建 3 级，每级 **+4 容量**，基础上限 10–12 只。在「🏞️ 领地」面板中操作。

### 天气与昼夜

5 种天气轮流出现，各自加成不同的环节（细雨 +40% 生长、微风 +35% 工人、星夜 +45% 加工、丰收季全面加成）。一昼夜 5 分钟，夜里会亮起路灯、浮出星空和弯月。

### 离线收益

关掉页面也会继续运转。回来时弹出结算，默认上限 8 小时，点亮「星辉余韵」天赋可延长到 24 小时。

### 界面布局（内容变多也不挤）

内容一多，顶栏 / 仓库 / 订单 / 操作栏很容易堆成四五层、把牧场压没。现在改成**四个角落各管一块**：

| 区域 | 内容 | 防挤手段 |
|---|---|---|
| 左上 | 状态条 | 单行不换行（金币/产出/星光/天气/庆典），`flex-wrap: nowrap` |
| 左中 | 专职精灵条 + 仓库 | 精灵条只显示 4 个 chip + 进度；仓库单行横滑、点标题可折叠、数量为 0 的淡出 |
| 右上 | 订单板 | 收窄到 244px，标题可折叠，角标显示可交付数量 |
| 底部 | 操作栏 | 分三组 + 虚线分隔，文案压缩（`农田 2/12`、`领地 1/5`），窄屏只留图标 |

- **极简模式**（右下 👁）：隐藏精灵条、仓库、订单板，只留状态条 + 操作栏，适合纯看牧场
- 断点：`<1180px` 操作栏后两组图标化，`<1100px` toast 下移避免压住状态条，`<760px` 隐藏精灵条与仓库物品名
- `scripts/clip-check.mjs` 在 28 个分辨率样本上自动检测 `dockBar / topOrders / dockTop` 三类重叠

---


| 新玩家首屏（目标引导 + 夜空背景） | 开荒营地（雾地 + 木牌 + 帐篷） |
|---|---|
| ![目标引导](docs/screenshots/start-guide.png) | ![营地](docs/screenshots/frontier-camp.png) |

| 初始牧场 | 星辉庄园（三级 · 12 工坊） |
|---|---|
| ![初始](docs/screenshots/farm-new-assets.png) | ![庄园](docs/screenshots/expanded-tier2.png) |

| 翠林秘境（四级 · 森林 + 野生动物） | 金穗原野（五级 · 麦田 + 干草道具） |
|---|---|
| ![森林](docs/screenshots/forest-tier.png) | ![麦田](docs/screenshots/wheat-tier.png) |

| 开荒营地（雾地 + 木牌 + 帐篷） | 专职精灵面板 |
|---|---|
| ![营地](docs/screenshots/frontier-camp.png) | ![精灵](docs/screenshots/specialists-panel.png) |

| 领地面板（含开荒折扣） | 满级全景（五级 · 15 工坊 · 四类精灵） |
|---|---|
| ![领地](docs/screenshots/territory.png) | ![满配](docs/screenshots/tier4-full.png) |

| 极简模式（只留状态条与操作栏） |
|---|
| ![极简](docs/screenshots/hud-lite.png) |

---

## 项目结构

```
src/
├── core/                 纯逻辑层（不依赖 Phaser / DOM）
│   ├── bignum.ts         大数 {m, e}
│   ├── types.ts          全部类型定义
│   ├── formulas.ts       派生数值 + 物品读写分流
│   ├── state.ts          初始状态 / 存档归一化 / 转生
│   ├── simulation.ts     tick 引擎
│   ├── actions.ts        玩家操作（含 expandMap / expandPen / hireSpecialist）
│   ├── gathering.ts      ★ 专职精灵：选址、产出、开荒折扣
│   ├── orders.ts         订单生成
│   ├── terrain.ts        ★ 地形栅格生成（河/湖/山/岸）
│   ├── save.ts           localStorage 读写
│   └── bus.ts            事件总线
│
├── data/                 纯数据表
│   ├── crops.ts          7 种作物
│   ├── animals.ts        7 种牲畜 + 原料价格
│   ├── buildings.ts      15 座工坊 + 15 种成品
│   ├── specialists.ts    ★ 4 类专职精灵（产出/价格/配色）
│   ├── weather.ts / perks.ts / orders.ts
│   ├── layout.ts         ★ 五级地图布局 + 地形参数 + campZone()
│   └── labels.ts         物品图标/名称统一工具
│
├── game/                 Phaser 渲染层（只读 state）
│   ├── art/              PixelCanvas / 调色板 / 程序化贴图
│   ├── world/            地面/布景/农田/牲畜/工坊/工人/天气/昼夜/相机
│   │                     + SpecialistLayer（专职精灵）/ FrontierLayer（雾地与营地）
│   └── scenes/RanchScene.ts  ★ 支持 world:rebuild 整图重建
│
├── ui/                   DOM 界面层
│   ├── Hud.ts / OrdersPanel.ts / Modal.ts / Toast.ts
│   └── panels/           领地 / 工坊 / 动物 / 精灵 / 市场 / 庆典 / 存档 / 帮助
│
├── main.ts               启动装配
└── style.css             设计系统
```

**架构铁律**：`game/` 和 `ui/` 永远不写 `state`，所有修改都通过 `actions.ts` 或 `simulation.step()`。

---

## 技术要点

- **等轴测投影**：`isoX=(gx-gy)*32+offsetX`，`isoY=(gx+gy)*16`，`depth=屏幕 y`；角色脚底对齐 `tileCenter`，栅栏按近/远侧分层；`setGridSize()` 支持地图尺寸动态变化
- **导航避障**：`core/navigation.ts` 用 A* 绕开水面/岩石/建筑，工人走到工坊门前，牲畜不会踩进水里或翻出栅栏
- **程序化地形**：河流折线距离场 + 湖泊椭圆 + 山体圆形区域 → 逐格地表类型（`water/shallow/rock/pasture/path/grass`）
- **程序化美术**：Canvas 2D 逐像素绘制，含山体（草裙 + 岩层 + 雪顶）、浅水岸、岩石地、Q 版小精灵工人、7 种作物的三阶段形态等贴图
- **专职精灵**：`data/specialists.ts`（数值）+ `core/gathering.ts`（按地貌选址、产出、折扣）+ `game/world/SpecialistLayer.ts`（渲染、头顶进度条、点击命中），采集逻辑挂在 `Simulation.step()` 内，离线同样推进
- **雾地渲染**：`FrontierLayer` 把下一级地图的新增格子画成暗色地块，木牌用 `Container` + `1/zoom` 反向缩放保证任意缩放下可读
- **二级加工**：`RecipeInput.id` 从 `RawId` 放宽到 `ItemId`，工人会从 `inventory` 或 `goods` 中正确取货
- **大数系统**：`{m, e}` 尾数-指数表示，可 JSON 序列化
- **离线结算**：0.2–2s 自适应步长快进，与在线共用 `step()`
- **双层 UI**：Phaser 画世界，DOM 画界面，事件总线解耦
- **外部贴图**：`RanchScene.preload()` 依次加载 `public/assets/kenney/`（CC0 地形）与 `public/assets/craftpix/`、`public/assets/expanded/`（动物/树木/花朵/道具/野生动物），`buildTextures()` 跳过已存在的同名纹理键

---

## 美术素材来源

当前版本混合使用两类免费素材与程序化贴图。

**A. Kenney.nl — CC0 1.0（可商用、无需署名）**

| 素材包 | 用途 | 链接 |
|---|---|---|
| Isometric Miniature Farm | 农田土块、干草堆 | https://kenney.nl/assets/isometric-miniature-farm |
| Nature Kit | 草地 / 道路 / 水面 / 浅滩 / 岩地菱形瓦片、岩石 | https://kenney.nl/assets/nature-kit |

**B. CraftPix.net — Free License（允许个人/商用使用与修改，禁止二次分发素材本身）**

| 素材包 | 用途 | 链接 |
|---|---|---|
| Free Top Down Animals Farm Pixel Art Sprites | 鸡/羊/牛/鸭/猪/火鸡/羊羔/公牛 | https://craftpix.net/freebies/free-top-down-animals-farm-pixel-art-sprites/ |
| Free Top Down Hunt Animals Pixel Sprite Pack | 狐狸/鹿/野猪/野兔/松鸡（森林野生动物） | https://craftpix.net/freebies/free-top-down-hunt-animals-pixel-sprite-pack/ |
| Plants.png / Supplies.png 图集（随包附送） | 棕榈树、浆果灌木、果篮/木箱/麻袋/干草道具 | `docs/PNG/` |

三套预处理脚本把 `docs/` 里的源素材切图、裁透明边、缩放、降色数后输出，可重复运行且不改动源文件：

| 脚本 | 输出 | 内容 |
|---|---|---|
| `prepare-cc0-assets.py` | `public/assets/kenney/` | Kenney 地形瓦片、干草、岩石 |
| `prepare-craftpix-assets.py` | `public/assets/craftpix/` | 鸡/羊/牛/鸭/猪/火鸡/羊羔/公牛、阔叶果树、灌木、花朵 |
| `prepare-expanded-assets.py` | `public/assets/expanded/` | 棕榈树、浆果灌木、蘑菇、果篮/木箱/麻袋/干草道具、5 种野生动物 |

> **作物为什么是程序化的**：`Plants.png` 的作物区只有 5 行，其中第 0 行实际是葡萄/浆果灌木，覆盖不了游戏里的 7 种作物。早期按行号猜的映射会把「小麦」画成紫色浆果丛、「南瓜」画成卷心菜，所以作物贴图改回 `textures.ts` 的 `makeCrop()`，每种作物有专属造型与配色（小麦三束金穗、玉米带苞叶果穗、南瓜藤上大南瓜……），也和游戏整体色调更统一。

**工人重设计**：原先的 Kenney 拟真骑士已弃用，现由 `textures.ts` 的 `makeWorker()` 程序化绘制 **Q 版牧场小精灵**——大脑袋、圆眼睛带高光、粉色腮红、草帽、尖耳朵、绿袍子，两帧腿部交替行走动画。不依赖任何外部图片，风格与场景统一。

三套脚本分别生成 `cc0-manifest.json`、`craftpix-manifest.json` 与 `expanded-manifest.json`，`src/game/art/external.ts` 按序合并加载（后加载的覆盖同名键）。要替换更多素材：把对应 PNG 按纹理键命名放进 `public/assets/`，并加入 manifest 即可，程序化生成器会自动让位。

**仍为程序化**：15 座工坊、农舍/谷仓、山体、栅栏、粒子/UI、7 种作物的三阶段贴图，以及森林/麦田/芦苇三种主题地表瓦片。最初给出的 pixlab24 链接需要登录才能下载原图，且是 16×16 俯视岛屿素材，因此没有采用。

---

## 测试脚本

```bash
npm run dev

node scripts/shots.mjs          # 生成 docs/screenshots/ 下的文档截图
node scripts/specialist-shots.mjs # 专职精灵 / 开荒营地 / 极简模式 / 满级全景截图
node scripts/expand-test.mjs    # 验证连续扩张
node scripts/expand-full.mjs    # 全建成：Tier4 · 56 地 / 164 动物 / 15 工坊
node scripts/theme-shots.mjs    # 森林 / 麦田主题区域截图
node scripts/tier1-shot.mjs     # 溪畔牧场截图
node scripts/demo.mjs           # 经济模拟
node scripts/prestige.mjs       # 转生验证
node scripts/offline-check.mjs  # 离线结算验证
node scripts/clip-check.mjs     # 角色避障/深度穿模验证
python scripts/prepare-cc0-assets.py     # 重新生成 Kenney CC0 贴图（需先把 zip 放进 tmp/）
python scripts/prepare-craftpix-assets.py # 重新生成 CraftPix 动物/树木/花朵（源在 docs/）
python scripts/prepare-expanded-assets.py # 重新生成作物/道具/野生动物（源在 docs/）
```

验证类脚本的临时截图统一写入 `tmp/screenshots/`（已忽略）；正式文档截图仍归档在 `docs/screenshots/`。

---

## 已知限制

- 音效未实现（`settings.sfx` 已预留字段）
- 无云存档，仅 `localStorage`（可通过「存档」面板导出/导入 JSON）
- 大型地图在手机上自动缩到很小（按屏宽适配），建议横屏或桌面游玩

---

## 设计文档

完整的系统设计、数值表、公式推导、成长节奏、美术规范与技术架构见 **[DESIGN.md](DESIGN.md)**。

---

_存档版本 v1 · 文档版本 2.2_
