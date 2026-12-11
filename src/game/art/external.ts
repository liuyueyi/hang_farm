import type Phaser from 'phaser';
import cc0 from './cc0-manifest.json';
import craftpix from './craftpix-manifest.json';
import expanded from './expanded-manifest.json';

/* ============================================================
   外部贴图
   public/assets 下的图片在 preload 阶段注册为 Phaser 纹理；
   buildTextures() 会跳过已存在的键，因此这里出现的文件会直接
   替换同名程序化贴图。未列出的键仍由 Canvas 程序化绘制。

   加载顺序：先 Kenney（CC0 地形/干草/岩石），再 CraftPix（docs 新增的
   动物/树木/灌木/花朵）。同名键（tree 系列、deco_bush、deco_flower 系列）
   由后加载的 CraftPix 覆盖；worker 系列已不在任一 manifest 中，
   由程序化绘制的 Q 版小精灵呈现。

   路径：manifest 里写的是站点根绝对路径（/assets/...），便于阅读；
   实际加载前会拼上 Vite 的 BASE_URL。部署到 GitHub Pages 这类子路径
   （/hang_farm/）时，base 为 './'，最终解析为 ./assets/...，不会 404。
   ============================================================ */

const BASE = import.meta.env.BASE_URL || './';

/** 把 manifest 里的根绝对路径改写为相对部署基路径的 URL */
function assetUrl(path: string): string {
  if (!path.startsWith('/')) return path;
  const base = BASE.endsWith('/') ? BASE : `${BASE}/`;
  return base + path.slice(1);
}

export const EXTERNAL_TEXTURES: Record<string, string> = Object.fromEntries(
  Object.entries({
    ...cc0.textures,
    ...craftpix.textures,
    ...expanded.textures
  }).map(([key, url]) => [key, assetUrl(url)])
);

// 保留旧名称以兼容可能的引用
export const CC0_TEXTURES = EXTERNAL_TEXTURES;

export function preloadCC0(scene: Phaser.Scene): void {
  for (const [key, url] of Object.entries(EXTERNAL_TEXTURES)) {
    scene.load.image(key, url);
  }
}
