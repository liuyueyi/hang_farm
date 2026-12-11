#!/usr/bin/env python3
"""把 Kenney CC0 素材包处理成游戏可直接加载的像素贴图。

素材来源（均为 CC0 1.0，可商用、无需署名）：
- Isometric Miniature Farm  https://kenney.nl/assets/isometric-miniature-farm
- Nature Kit                https://kenney.nl/assets/nature-kit
- Foliage Pack              https://kenney.nl/assets/foliage-pack

运行前把三个 zip 放到 tmp/ 下（文件名见 SOURCES），再执行：
    python scripts/prepare-cc0-assets.py
输出：public/assets/kenney/*.png + manifest.json
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TMP = ROOT / "tmp"
OUT = ROOT / "public" / "assets" / "kenney"
OUT.mkdir(parents=True, exist_ok=True)

SOURCES = {
    "farm": TMP / "kenney-iso-farm.zip",
    "nature": TMP / "kenney-nature-kit.zip",
    "foliage": TMP / "kenney-foliage-pack.zip",
    "dungeon": TMP / "kenney-isometric-miniature-dungeon.zip",
}

# 源色 -> 目标色；按最近颜色匹配，保留透明通道
PALETTES: dict[str, dict[str, tuple[tuple[int, int, int], tuple[int, int, int]]]] = {
    "grass": {"teal": ((47, 231, 197), (122, 190, 94)), "dirt": ((242, 140, 93), (150, 112, 72))},
    "path": {"teal": ((47, 231, 197), (126, 193, 96)), "dirt": ((242, 140, 93), (206, 170, 112))},
    "water": {"teal": ((47, 231, 197), (76, 158, 214)), "dirt": ((242, 140, 93), (76, 158, 214))},
    "shallow": {"teal": ((47, 231, 197), (126, 202, 224)), "dirt": ((242, 140, 93), (126, 202, 224))},
    "rock": {"teal": ((47, 231, 197), (138, 142, 138)), "dirt": ((242, 140, 93), (118, 122, 118))},
    "soil": {},
    "prop": {},
}

# key -> (来源包, zip 内路径, 输出宽, 输出高, 配色)
MAPPING: dict[str, tuple[str, str, int, int, str]] = {
    "tile_grass": ("nature", "Isometric/ground_grass_NE.png", 64, 32, "grass"),
    "tile_path": ("nature", "Isometric/ground_pathTile_NE.png", 64, 32, "path"),
    "tile_water": ("nature", "Isometric/ground_grass_NE.png", 64, 32, "water"),
    "tile_shallow": ("nature", "Isometric/ground_grass_NE.png", 64, 32, "shallow"),
    "tile_rock": ("nature", "Isometric/ground_grass_NE.png", 64, 32, "rock"),
    "tile_soil": ("farm", "Isometric/dirtFarmland_S.png", 64, 32, "soil"),
    "deco_hay": ("farm", "Isometric/hayBales_S.png", 30, 24, "prop"),
    # worker_0 / worker_1 不再用 Kenney 骑士贴图覆盖；工人改由程序化绘制的 Q 版小精灵呈现
    "tree_0": ("foliage", "PNG/Default size/foliagePack_006.png", 52, 72, "prop"),
    "tree_1": ("foliage", "PNG/Default size/foliagePack_007.png", 52, 72, "prop"),
    "tree_2": ("foliage", "PNG/Default size/foliagePack_008.png", 52, 72, "prop"),
    "deco_bush": ("foliage", "PNG/Default size/foliagePack_018.png", 40, 30, "prop"),
    "deco_rock": ("nature", "Isometric/rock_largeA_NE.png", 36, 30, "prop"),
    "deco_flower_0": ("nature", "Isometric/flower_yellowA_NE.png", 20, 20, "prop"),
    "deco_flower_1": ("nature", "Isometric/flower_redA_NE.png", 20, 20, "prop"),
    "deco_flower_2": ("nature", "Isometric/flower_purpleA_NE.png", 20, 20, "prop"),
    "deco_flower_3": ("nature", "Isometric/flower_yellowB_NE.png", 20, 20, "prop"),
}


def load_from_zip(pack: str, member: str) -> Image.Image:
    import zipfile

    path = SOURCES[pack]
    if not path.exists():
        raise SystemExit(f"缺少素材包：{path}")
    with zipfile.ZipFile(path) as zf:
        with zf.open(member) as fh:
            return Image.open(fh).convert("RGBA")


def remap(im: Image.Image, palette: str) -> Image.Image:
    if palette == "worker":
        # 把棕色皮甲重染成橄榄绿工装，保留肤色和深色轮廓
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if a == 0 or r < 45:
                    continue
                if r < 165 and r > g > b and b < 120:
                    px[x, y] = (min(255, int(r * 0.72)), min(255, int(r * 1.28)), min(255, int(r * 0.62)), a)
        return im
    rules = PALETTES[palette]
    if not rules:
        return im
    px = im.load()
    lookup = {src: dst for src, dst in rules.values()}
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            best = min(lookup, key=lambda c: (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2)
            dist = (r - best[0]) ** 2 + (g - best[1]) ** 2 + (b - best[2]) ** 2
            if dist < 60 ** 2:
                px[x, y] = (*lookup[best], a)
    return im


def process(key: str, pack: str, member: str, w: int, h: int, palette: str) -> None:
    im = load_from_zip(pack, member)
    im = remap(im, palette)
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    # 先高质量缩放到目标尺寸，再降色数，得到能被 NearestFilter 放大的像素画
    im = im.resize((w, h), Image.Resampling.LANCZOS)
    alpha = im.getchannel("A")
    rgb = im.convert("RGB").quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    out.save(OUT / f"{key}.png", optimize=True)


def main() -> None:
    manifest = {}
    for key, (pack, member, w, h, palette) in MAPPING.items():
        process(key, pack, member, w, h, palette)
        manifest[key] = f"/assets/kenney/{key}.png"
    content = json.dumps(
        {"license": "CC0-1.0", "source": "Kenney.nl", "textures": manifest}, indent=2, ensure_ascii=False
    )
    (OUT / "manifest.json").write_text(content, encoding="utf-8")
    (ROOT / "src" / "game" / "art" / "cc0-manifest.json").write_text(content, encoding="utf-8")
    print(f"generated {len(manifest)} textures -> {OUT}")


if __name__ == "__main__":
    main()
