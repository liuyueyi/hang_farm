#!/usr/bin/env python3
"""把 docs/ 下新增的 CraftPix 像素素材处理成游戏可加载的贴图。

素材来源（CraftPix.net Free License，允许个人/商用使用与修改，禁止二次分发素材本身）：
- Free Top Down Animals Farm Pixel Art Sprites   https://craftpix.net/freebies/free-top-down-animals-farm-pixel-art-sprites/
- Free Top Down Hunt Animals Pixel Sprite Pack   https://craftpix.net/freebies/free-top-down-hunt-animals-pixel-sprite-pack/
- Plants / Supplies（随上述资源附送的 PNG 图集，docs/PNG/）

这些素材是 top-down 俯视像素画，游戏世界是 2.5D 等轴测。处理策略：
- 动物：取"正面朝向观众"的帧（精灵表第 0 行），裁掉透明边，缩放到与现有动物相当的尺寸。
- 树木/灌木/花朵：从 Plants.png 图集按连通块坐标裁切，缩放到现有尺寸。
- 保留原始像素风格：LANCZOS 缩放后降色数，配合 Phaser NearestFilter 放大。

运行：
    python scripts/prepare-craftpix-assets.py
输出：public/assets/craftpix/*.png + src/game/art/craftpix-manifest.json
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
OUT = ROOT / "public" / "assets" / "craftpix"
OUT.mkdir(parents=True, exist_ok=True)

FARM = DOCS / "craftpix-net-291971-free-top-down-animals-farm-pixel-art-sprites" / "PNG" / "Without_shadow"

# ---------- 动物 ----------
# key -> (精灵表文件, 行, 列, 输出尺寸)
# 精灵表为 6 列 x 8 行：行 0-3 为 idle/正面/侧面/背面（不同素材顺序略有差异），
# 这里选第 0 行第 0 列（正面朝向观众，能看到脸）。
ANIMALS: dict[str, tuple[str, int, int, int, int, str]] = {
    # 现有动物；tint=white 把小鸡提亮成白色，充当鸭子
    "animal_chicken": ("Chick_animation_without_shadow.png", 0, 0, 34, 34, ""),
    "animal_sheep": ("Sheep_animation_without_shadow.png", 0, 0, 46, 40, ""),
    "animal_cow": ("Calf_animation_without_shadow.png", 0, 0, 52, 44, ""),
    "animal_duck": ("Chick_animation_without_shadow.png", 0, 0, 40, 40, "white"),
    # 新增动物（配合已解锁的更多畜栏）
    "animal_pig": ("Piglet_animation_without_shadow.png", 0, 0, 44, 38, ""),
    "animal_turkey": ("Turkey_animation_without_shadow.png", 0, 0, 46, 42, ""),
    "animal_lamb": ("Lamb_animation_without_shadow.png", 0, 0, 42, 38, ""),
    "animal_bull": ("Bull_animation_without_shadow.png", 0, 0, 56, 48, ""),
}


def crop_alpha(im: Image.Image, pad: int = 0) -> Image.Image:
    b = im.getbbox()
    if not b:
        return im
    x0, y0, x1, y1 = b
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def pixel_reduce(im: Image.Image, w: int, h: int, colors: int = 48) -> Image.Image:
    im = im.resize((w, h), Image.Resampling.LANCZOS)
    alpha = im.getchannel("A")
    rgb = im.convert("RGB").quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def tint_white(im: Image.Image) -> Image.Image:
    """把暖色像素提亮成奶白色，保留轮廓/眼睛/阴影，用于把小鸡变成白鸭。"""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # 轮廓/深色眼睛保持；橙黄色的喙和身体转奶白
            if r > 150 and g > 90 and b < 140 and r > b + 40:
                px[x, y] = (250, 250, 244, a)
            elif r > 100 and g > 60 and b < 100:
                px[x, y] = (232, 234, 224, a)
    return im


def process_animal(key: str, sheet: str, row: int, col: int, w: int, h: int, tint: str) -> None:
    im = Image.open(FARM / sheet).convert("RGBA")
    fw, fh = im.width // 6, im.height // 8
    frame = im.crop((col * fw, row * fh, (col + 1) * fw, (row + 1) * fh))
    frame = crop_alpha(frame)
    if tint == "white":
        frame = tint_white(frame)
    pixel_reduce(frame, w, h).save(OUT / f"{key}.png", optimize=True)


# ---------- 植物图集 ----------
# key -> (图集文件, 裁剪框 x0,y0,x1,y1, 输出尺寸)
PLANTS = DOCS / "PNG" / "Plants.png"
FLORA: dict[str, tuple[str, int, int, int, int, int, int]] = {
    # 三种阔叶树：从图集里挑最饱满的成品树（带完整树干）
    "tree_0": ("Plants.png", 261, 147, 313, 210, 52, 66),   # 黄果圆冠树
    "tree_1": ("Plants.png", 261, 217, 315, 290, 52, 72),   # 大绿叶树
    "tree_2": ("Plants.png", 325, 147, 377, 210, 52, 66),   # 红果圆冠树
    # 灌木 / 花朵
    "deco_bush": ("Plants.png", 98, 244, 131, 269, 42, 30),     # 带白花的饱满灌木
    "deco_flower_0": ("Plants.png", 60, 395, 91, 432, 26, 30),  # 向日葵
    "deco_flower_1": ("Plants.png", 8, 246, 30, 262, 22, 20),   # 绿灌木
    "deco_flower_2": ("Plants.png", 38, 246, 62, 265, 22, 20),  # 另一灌木
    "deco_flower_3": ("Plants.png", 160, 240, 192, 270, 22, 22),  # 小株植物
}


def process_flora(key: str, atlas: str, x0: int, y0: int, x1: int, y1: int, w: int, h: int) -> None:
    im = Image.open(DOCS / "PNG" / atlas).convert("RGBA")
    cr = crop_alpha(im.crop((x0, y0, x1, y1)))
    pixel_reduce(cr, w, h).save(OUT / f"{key}.png", optimize=True)


def main() -> None:
    manifest: dict[str, str] = {}
    for key, (sheet, row, col, w, h, tint) in ANIMALS.items():
        process_animal(key, sheet, row, col, w, h, tint)
        manifest[key] = f"/assets/craftpix/{key}.png"
    for key, (atlas, x0, y0, x1, y1, w, h) in FLORA.items():
        process_flora(key, atlas, x0, y0, x1, y1, w, h)
        manifest[key] = f"/assets/craftpix/{key}.png"
    content = json.dumps(
        {"license": "CraftPix Free License", "source": "CraftPix.net / docs", "textures": manifest},
        indent=2,
        ensure_ascii=False,
    )
    (OUT / "manifest.json").write_text(content, encoding="utf-8")
    (ROOT / "src" / "game" / "art" / "craftpix-manifest.json").write_text(content, encoding="utf-8")
    print(f"generated {len(manifest)} textures -> {OUT}")


if __name__ == "__main__":
    main()
