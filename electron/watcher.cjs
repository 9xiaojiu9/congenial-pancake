const chokidar = require('chokidar');
const path = require('path');
const fs = require('fs');

let watcher = null;
let onFileCallback = null;

const VALID_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'];

function startWatching(folderPath, callback) {
  stopWatching();
  onFileCallback = callback;

  console.log('[Watcher] 开始监听:', folderPath);

  watcher = chokidar.watch(folderPath, {
    ignored: /(^|[\/\\])\../,
    persistent: true,
    depth: 3,
    ignoreInitial: true,
  });

  watcher.on('add', (filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    console.log('[Watcher] 检测到新文件:', filePath, 'ext:', ext);
    if (!VALID_EXT.includes(ext)) {
      console.log('[Watcher] 跳过非图片文件:', ext);
      return;
    }

    setTimeout(() => {
      try {
        if (!fs.existsSync(filePath)) {
          console.log('[Watcher] 文件已不存在:', filePath);
          return;
        }
        const buffer = fs.readFileSync(filePath);
        const base64 = buffer.toString('base64');
        const extClean = ext.slice(1);
        const dataUrl = `data:image/${extClean};base64,${base64}`;

        console.log('[Watcher] 文件读取成功:', filePath, 'size:', buffer.length);

        if (onFileCallback) {
          onFileCallback({
            filePath,
            fileName: path.basename(filePath),
            dataUrl,
            ext: extClean,
          });
        }
      } catch (err) {
        console.error('[Watcher] 读取文件失败:', filePath, err.message);
      }
    }, 200);
  });

  watcher.on('error', (err) => {
    console.error('[Watcher] 错误:', err);
  });
}

function stopWatching() {
  if (watcher) {
    watcher.close();
    watcher = null;
  }
  onFileCallback = null;
  console.log('[Watcher] 已停止监听');
}

module.exports = { startWatching, stopWatching };
