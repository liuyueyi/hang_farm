#!/usr/bin/env python3
"""把 docs/ 图集里尚未使用的素材切出来，供地图区域扩展使用。

来源（CraftPix Free License，允许个人/商用使用与修改，禁止二次分发素材本身）：
- docs/PNG/Plants.png   多阶段作物、棕榈树、浆果灌木
- docs/PNG/Supplies.png 果篮 / 木箱 / 陶罐 / 麦捆等道具
- docs/craftpix-net-789196-.../PNG/Without_shadow  狐狸/鹿/野猪/野兔/松鸡

输出：public/assets/expanded/*.png + src/game/art/expanded-manifest.json
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
OUT = ROOT / "public" / "assets" / "expanded"
OUT.mkdir(parents=True, exist_ok=True)

PLANTS = DOCS / "PNG" / "Plants.png"
SUPPLIES = DOCS / "PNG" / "Supplies.png"
HUNT = DOCS / "craftpix-net-789196-free-top-down-hunt-animals-pixel-sprite-pack" / "PNG" / "Without_shadow"


def crop_alpha(im: Image.Image, pad: int = 0) -> Image.Image:
    b = im.getbbox()
    if not b:
        return im
    x0, y0, x1, y1 = b
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def reduce(im: Image.Image, w: int, h: int, colors: int = 48) -> Image.Image:
    im = im.resize((w, h), Image.Resampling.LANCZOS)
    alpha = im.getchannel("A")
    rgb = im.convert("RGB").quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def save(im: Image.Image, key: str, w: int, h: int, trim_soil: float = 0.0) -> None:
    if trim_soil > 0:
        cut = int(im.height * trim_soil)
        im = im.crop((0, 0, im.width, max(1, im.height - cut)))
    reduce(crop_alpha(im), w, h).save(OUT / f"{key}.png", optimize=True)


manifest: dict[str, str] = {}


def reg(key: str) -> None:
    manifest[key] = f"/assets/expanded/{key}.png"


# ---------------- 多阶段作物 ----------------
# 注意：已停用。Plants.png 的作物区只有 5 行，且第 0 行实为葡萄/浆果灌木，
# 无法覆盖游戏里的 7 种作物（小麦/玉米/南瓜/星辉麦/燕麦/甘蔗/月光莓），
# 早期按行号猜测的映射会把「小麦」画成紫色浆果丛、「南瓜」画成卷心菜。
# 作物贴图改由 src/game/art/textures.ts 的 makeCrop() 程序化绘制，
# 每种作物有专属造型与配色，也与游戏整体色调一致。
CROP_ROWS: dict[str, int] = {}
ROW_BOXES = [(0, 48), (48, 96), (96, 130), (130, 164), (164, 210)]
COL_BOXES = [(4, 33), (33, 66), (66, 99), (99, 132)]

plants = Image.open(PLANTS).convert("RGBA")
for crop, row in CROP_ROWS.items():
    y0, y1 = ROW_BOXES[row]
    for stage, (x0, x1) in enumerate(COL_BOXES[:3], start=1):
        cr = plants.crop((x0, y0, x1, y1))
        # 图集里每株底部都带一小撮土，裁掉底部约 22% 避免贴到瓦片上重复
        save(cr, f"crop_{crop}_{stage}", 38, 50, trim_soil=0.08)
        reg(f"crop_{crop}_{stage}")

# ---------------- 棕榈树 / 浆果灌木 ----------------
FLORA = {
    # 棕榈树（池塘/麦田区特色）
    "tree_palm_0": (258, 296, 315, 370, 60, 82),
    "tree_palm_1": (322, 296, 379, 370, 60, 82),
    # 带白花的饱满灌木（森林区）
    "deco_berry_0": (98, 244, 131, 269, 42, 32),
    "deco_berry_1": (482, 244, 515, 269, 42, 32),
}
for key, (x0, y0, x1, y1, w, h) in FLORA.items():
    save(plants.crop((x0, y0, x1, y1)), key, w, h)
    reg(key)

# 蘑菇来自 Supplies 图集（小蘑菇排），下面统一处理
sup = Image.open(SUPPLIES).convert("RGBA")
SUPPLY_ITEMS = {
    # 顶部一排的果篮（依次：胡萝卜、玉米、南瓜、麦捆、棉花、陶罐、葡萄、番茄、青菜）
    "prop_basket_carrot": (0, 0, 30, 43),
    "prop_basket_corn": (32, 0, 61, 45),
    "prop_basket_pumpkin": (64, 5, 93, 43),
    "prop_basket_wheat": (99, 7, 125, 43),
    "prop_basket_cotton": (130, 10, 157, 43),
    "prop_basket_jar": (163, 9, 189, 43),
    "prop_basket_grape": (197, 12, 220, 43),
    "prop_basket_tomato": (229, 13, 252, 43),
    "prop_basket_green": (261, 12, 284, 43),
    # 第二排：辣椒篮、鸡蛋篮、青菜、南瓜篮、草莓篮
    "prop_crate_chili": (4, 61, 28, 91),
    "prop_crate_egg": (37, 61, 60, 91),
    "prop_crate_greens": (70, 60, 93, 91),
    "prop_crate_pumpkin": (101, 60, 124, 91),
    "prop_crate_berry": (132, 60, 155, 91),
    # 木箱堆 / 麦捆 / 麻袋 / 蘑菇（坐标来自带网格放大图）
    "prop_haystack": (22, 136, 47, 163),   # 金黄干草大捆
    "prop_crates": (80, 124, 113, 156),    # 木箱堆
    "prop_sack": (240, 105, 272, 130),     # 谷物麻袋
}
for key, box in SUPPLY_ITEMS.items():
    save(sup.crop(box), key, 32, 36)
    reg(key)
# 蘑菇：Supplies 底部小蘑菇
save(sup.crop((192, 188, 226, 212)), "deco_mushroom", 28, 22)
reg("deco_mushroom")

# ---------------- 狩猎野生动物（Idle 正面帧） ----------------
WILD = {
    "wild_fox": "Fox",
    "wild_deer": "Deer",
    "wild_boar": "Boar",
    "wild_hare": "Hare",
    "wild_grouse": "Black_grouse",
}
for key, name in WILD.items():
    folder = HUNT / name
    files = sorted(folder.glob("*Idle*.png")) or sorted(folder.glob("*.png"))
    if not files:
        continue
    im = Image.open(files[0]).convert("RGBA")
    # 128x128：4 行 × 4 列，每行一个朝向；取第 0 行（正面）的第 0 帧
    fw, fh = im.width // 4, im.height // 4
    frame = im.crop((0, 0, fw, fh))
    save(frame, key, 44, 40)
    reg(key)

content = json.dumps(
    {"license": "CraftPix Free License", "source": "CraftPix.net / docs", "textures": manifest},
    indent=2,
    ensure_ascii=False,
)
(OUT / "manifest.json").write_text(content, encoding="utf-8")
(ROOT / "src" / "game" / "art" / "expanded-manifest.json").write_text(content, encoding="utf-8")
print(f"generated {len(manifest)} textures -> {OUT}")
