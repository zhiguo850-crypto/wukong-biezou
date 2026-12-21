#!/usr/bin/env node
/* 把花果山打成可离线打开的单文件 HTML。 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const fav = fs.readFileSync(path.join(root, "favicon.svg"));
const js = ["js/data.js", "js/audio.js", "js/game.js"]
  .map((f) => fs.readFileSync(path.join(root, f), "utf8"))
  .join("\n");

const favHref = "data:image/svg+xml;base64," + fav.toString("base64");
let out = html
  .replace('<link rel="icon" href="favicon.svg" type="image/svg+xml" />', '<link rel="icon" href="' + favHref + '" type="image/svg+xml" />')
  .replace('<link rel="stylesheet" href="css/style.css" />', "<style>\n" + css + "\n</style>")
  .replace(/\s*<script src="js\/data.js"><\/script>\s*<script src="js\/audio.js"><\/script>\s*<script src="js\/game.js"><\/script>/, "\n  <script>\n" + js + "\n  </script>");

if (out.includes("js/game.js") || out.includes("css/style.css")) {
  console.error("single-file build still references external assets");
  process.exit(1);
}

fs.writeFileSync(path.join(root, "花果山.html"), out);
fs.writeFileSync(path.join(root, "悟空别走.html"), out);
console.log("wrote 花果山.html and 悟空别走.html");
