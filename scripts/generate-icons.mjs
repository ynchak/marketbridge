/**
 * Генерация PNG-иконок расширения из SVG-исходника.
 *
 * Chrome требует растровые иконки фиксированных размеров, поэтому рисуем
 * из одного вектора: src/assets/icon.svg -> public/icons/icon{16,32,48,128}.png
 *
 * Запуск: npm run icons
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = resolve(ROOT, "src/assets/icon.svg");
const OUT_DIR = resolve(ROOT, "public/icons");
const SIZES = [16, 32, 48, 128];

const svg = readFileSync(SRC, "utf8");
mkdirSync(OUT_DIR, { recursive: true });

for (const size of SIZES) {
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: size } });
  const png = resvg.render().asPng();
  writeFileSync(resolve(OUT_DIR, `icon${size}.png`), png);
  console.log(`icon${size}.png — ${png.length} bytes`);
}
