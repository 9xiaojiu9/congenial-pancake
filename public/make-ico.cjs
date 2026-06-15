const { nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const pngPath = path.join(__dirname, 'ball-icon.png');
const icoPath = path.join(__dirname, 'ball-icon.ico');

const img = nativeImage.createFromPath(pngPath);
if (img.isEmpty()) {
  console.error('读取 PNG 失败');
  process.exit(1);
}

const resized = img.resize({ width: 256, height: 256 });
fs.writeFileSync(icoPath, resized.toPNG());
console.log('✅ ball-icon.ico 已生成，大小:', fs.statSync(icoPath).size, 'bytes');
process.exit(0);
