const { app, BrowserWindow, ipcMain, desktopCapturer, dialog, Menu, Tray, nativeImage, screen, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { startWatching, stopWatching } = require('./watcher.cjs');

const isDev = !app.isPackaged;

// ========== 通用：查找资源文件 ==========
function findAsset(fileName) {
  const searchPaths = isDev
    ? [
        path.join(__dirname, '../../public', fileName),
        path.join(__dirname, '../public', fileName),
        path.join(__dirname, '../resources', fileName),
        path.join(__dirname, '../../../public', fileName),
      ]
    : [
        path.join(process.resourcesPath, 'public', fileName),
        path.join(process.resourcesPath, fileName),
        path.join(process.resourcesPath, 'app.asar.unpacked', 'public', fileName),
      ];

  for (const p of searchPaths) {
    try {
      if (fs.existsSync(p)) {
        console.log('[Asset] ✅ 找到:', p);
        return p;
      }
    } catch (_) { /* skip */ }
  }
  console.error('[Asset] ❌ 未找到:', fileName);
  return null;
}

let ballWindow = null;
let watcherWindow = null;
let focusWindow = null;
let chatWindow = null;
let tray = null;
let currentFolder = null;
let regionOverlay = null;

// ========== 小球窗口（入口） ==========
function createBallWindow() {
  const iconPath = findAsset('ball-icon.png');
  console.log('[Ball] 图标路径:', iconPath || '(未找到)');

  let iconDataURL = '';
  if (iconPath) {
    try {
      const img = nativeImage.createFromPath(iconPath);
      if (!img.isEmpty()) {
        const resized = img.resize({ width: 80, height: 80, quality: 'best' });
        iconDataURL = resized.toDataURL();
        console.log('[Ball] nativeImage 生成成功, dataURL 长度:', iconDataURL.length);
      }
    } catch (e) {
      console.error('[Ball] nativeImage 失败:', e.message);
    }
  }

  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.close();
    ballWindow = null;
  }

  ballWindow = new BrowserWindow({
    width: 100,
    height: 100,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  });

  const escapedIconURL = iconDataURL.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  const ballHTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:100px;height:100px;overflow:hidden;background:transparent;cursor:pointer;user-select:none;}
.ball{width:80px;height:80px;border-radius:50%;background:linear-gradient(135deg,#667eea,#764ba2);
  display:flex;align-items:center;justify-content:center;margin:10px;
  filter:drop-shadow(0 2px 10px rgba(102,126,234,0.5));transition:all 0.3s;overflow:hidden;}
.ball.has-timer{width:100px;height:100px;margin:0;border-radius:50%;flex-direction:column;gap:2px;}
.ball-img{width:80px;height:80px;border-radius:50%;object-fit:cover;pointer-events:none;
  -webkit-user-drag:none;user-drag:none;}
.ball.has-timer .ball-img{width:50px;height:50px;border-radius:50%;margin-bottom:2px;}
.ball-emoji{font-size:28px;color:#fff;display:none;}
.ball .timerText{font-size:11px;color:#fff;font-family:monospace;font-weight:bold;display:none;}
.ball.has-timer .timerText{display:block;}
</style></head><body>
<div class="ball" id="ball">
  <img src="${escapedIconURL}" class="ball-img" id="ballImg" alt="半度星球" draggable="false"
       onerror="this.style.display='none';document.getElementById('ballEmoji').style.display='block';"
       onload="this.style.display='block';document.getElementById('ballEmoji').style.display='none';" />
  <span class="ball-emoji" id="ballEmoji" style="display:${iconDataURL ? 'none' : 'block'};">🪐</span>
  <span class="timerText" id="timer">00:00</span>
</div>
<script>
const {ipcRenderer}=require('electron');
let isDragging=false;
let startX,startY;
document.addEventListener('dragstart',(e)=>{e.preventDefault();return false;});
document.getElementById('ball').addEventListener('mousedown',(e)=>{
  if(e.detail===2){ipcRenderer.send('ball-double-click');return;}
  isDragging=true;startX=e.screenX;startY=e.screenY;
});
document.addEventListener('mousemove',(e)=>{
  if(!isDragging)return;
  const dx=e.screenX-startX,dy=e.screenY-startY;
  startX=e.screenX;startY=e.screenY;
  ipcRenderer.send('ball-drag',{dx,dy});
});
document.addEventListener('mouseup',()=>{isDragging=false;});
ipcRenderer.on('update-ball',(e,data)=>{
  const ball=document.getElementById('ball');
  if(data.timerText){
    ball.classList.add('has-timer');
    document.getElementById('timer').textContent=data.timerText;
  }else{
    ball.classList.remove('has-timer');
    document.getElementById('timer').textContent='';
  }
});
</script></body></html>`;

  const base64HTML = Buffer.from(ballHTML, 'utf-8').toString('base64');
  ballWindow.loadURL(`data:text/html;base64,${base64HTML}`);

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  ballWindow.setPosition(width - 130, height - 150);

  ballWindow.on('closed', () => { ballWindow = null; });
}

// ========== 小球显示/隐藏 ==========
function ensureBallShown() {
  if (!ballWindow || ballWindow.isDestroyed()) {
    createBallWindow();
  }
  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.show();
    ballWindow.setAlwaysOnTop(true, 'floating');
  }
}

function hideBall() {
  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.hide();
  }
}

// ========== 窗口展开/收起 ==========
function showAllWindows() {
  if (watcherWindow && !watcherWindow.isDestroyed()) { watcherWindow.show(); watcherWindow.focus(); }
  if (focusWindow && !focusWindow.isDestroyed()) focusWindow.show();
  if (chatWindow && !chatWindow.isDestroyed()) chatWindow.show();
  hideBall();
}

function hideAllWindows() {
  if (watcherWindow && !watcherWindow.isDestroyed()) watcherWindow.hide();
  if (focusWindow && !focusWindow.isDestroyed()) focusWindow.hide();
  if (chatWindow && !chatWindow.isDestroyed()) chatWindow.hide();
  ensureBallShown();
}

function backToBall() {
  ensureBallShown();
}

function getDistPath() {
  if (isDev) return null;
  return path.join(__dirname, '../dist/index.html');
}

// ========== 文件监听窗口 ==========
function createWatcherWindow() {
  Menu.setApplicationMenu(null);

  watcherWindow = new BrowserWindow({
    width: 900,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    title: '半度星球 · 文件监听',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    watcherWindow.loadURL('http://localhost:5173/#/pc-watcher').catch(() => {
      loadFallbackPage(watcherWindow, '文件监听');
    });
  } else {
    watcherWindow.loadFile(getDistPath(), { hash: '/pc-watcher' });
  }

  watcherWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      watcherWindow.hide();
      backToBall();
    }
  });

  watcherWindow.on('closed', () => { watcherWindow = null; });
}

// ========== 练习室窗口 ==========
function createFocusWindow() {
  focusWindow = new BrowserWindow({
    width: 270,
    height: 220,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    minWidth: 220,
    minHeight: 150,
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  });

  const focusHTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:100%;height:100vh;overflow:hidden;background:rgba(30,30,50,0.75);
  border-radius:14px;color:#fff;font-family:'Microsoft YaHei',sans-serif;
  user-select:none;-webkit-app-region:drag;display:flex;flex-direction:column;}
.header{padding:10px 14px 6px;font-size:13px;font-weight:bold;
  display:flex;align-items:center;gap:6px;
  border-bottom:1px solid rgba(255,255,255,0.1);-webkit-app-region:drag;}
.list{flex:1;overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:6px;}
.room{background:rgba(255,255,255,0.1);border-radius:8px;padding:8px 10px;font-size:12px;
  display:flex;justify-content:space-between;align-items:center;-webkit-app-region:no-drag;}
.room .name{font-weight:500;}
.room .timer{font-family:monospace;font-size:14px;font-weight:bold;color:#ffd700;}
.empty{text-align:center;color:rgba(255,255,255,0.4);font-size:12px;padding:20px 0;}
.close-btn{margin-left:auto;cursor:pointer;width:20px;height:20px;
  display:flex;align-items:center;justify-content:center;
  border-radius:50%;background:rgba(255,255,255,0.15);font-size:12px;-webkit-app-region:no-drag;}
.close-btn:hover{background:rgba(255,80,80,0.6);}
</style></head><body>
<div class="header"><span>🎯</span><span>练习室</span><span class="close-btn" id="closeBtn">✕</span></div>
<div class="list" id="roomList"><div class="empty">暂无练习室</div></div>
<script>
const {ipcRenderer}=require('electron');
document.getElementById('closeBtn').addEventListener('click',()=>{ipcRenderer.send('hide-focus-window');});
ipcRenderer.on('focus-rooms-data',(e,rooms)=>{
  const list=document.getElementById('roomList');
  if(!rooms||rooms.length===0){list.innerHTML='<div class="empty">暂无练习室</div>';return;}
  list.innerHTML=rooms.map(r=>{
    return '<div class="room"><span class="name">'+(r.name||'练习室')+'</span><span class="timer">'+(r.timerText||'--:--')+'</span></div>';
  }).join('');
});
</script></body></html>`;

  const base64FocusHTML = Buffer.from(focusHTML, 'utf-8').toString('base64');
  focusWindow.loadURL(`data:text/html;base64,${base64FocusHTML}`);

  focusWindow.setPosition(20, 60);

  focusWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      focusWindow.hide();
      backToBall();
    }
  });

  focusWindow.on('closed', () => { focusWindow = null; });
}

// ========== 搭子聊天窗口 ==========
function createChatWindow() {
  chatWindow = new BrowserWindow({
    width: 350,
    height: 520,
    frame: false,
    transparent: true,
    resizable: true,
    minWidth: 280,
    minHeight: 350,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    chatWindow.loadURL('http://localhost:5173/#/pc-chat').catch(() => {
      loadFallbackPage(chatWindow, '搭子聊天');
    });
  } else {
    chatWindow.loadFile(getDistPath(), { hash: '/pc-chat' });
  }

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  chatWindow.setPosition(width - 380, 80);

  chatWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      chatWindow.hide();
      backToBall();
    }
  });

  chatWindow.on('closed', () => { chatWindow = null; });
}

// Vite 未启动时的友好提示页
function loadFallbackPage(win, title) {
  const fallbackHTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box;}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;
  height:100vh;background:#1a1a2e;color:#fff;font-family:'Microsoft YaHei',sans-serif;gap:16px;}
h2{font-size:20px;color:#667eea;}
p{color:#aaa;font-size:14px;text-align:center;line-height:1.6;}
code{background:rgba(255,255,255,0.1);padding:4px 10px;border-radius:6px;font-size:13px;}
</style></head><body>
<h2>🪐 ${title} · 开发模式</h2>
<p>Vite 开发服务器未启动</p>
<p>请在终端运行：<br/><code>npm run dev</code></p>
<p style="margin-top:10px;">然后重启 Electron 即可</p>
</body></html>`;

  const base64 = Buffer.from(fallbackHTML, 'utf-8').toString('base64');
  win.loadURL(`data:text/html;base64,${base64}`);
}

// ========== 托盘 ==========
function createTray() {
  const trayIconPath = findAsset('tray-icon.png');

  let icon;
  if (trayIconPath) {
    try {
      icon = nativeImage.createFromPath(trayIconPath);
      console.log('[Tray] ✅ 托盘图标:', trayIconPath);
    } catch (e) {
      console.error('[Tray] 加载失败:', e.message);
    }
  }

  if (!icon || icon.isEmpty()) {
    icon = nativeImage.createFromDataURL(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAXklEQVQ4T2NkYPj/n4EBBJgYKAQMUBUwUlMBNS1goKYB1NROSQ0jQEiQkYpgBPj/////AwKMlPoFqQKqa6C2AWwMDAz///8HAMb////DJEBNA0YoNoCyAAAAAElFTkSuQmCC'
    );
  }

  tray = new Tray(icon);
  tray.setToolTip('半度星球 · PC伴侣');

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示所有窗口', click: () => { showAllWindows(); } },
    { label: '文件监听', click: () => { if (watcherWindow && !watcherWindow.isDestroyed()) { watcherWindow.show(); watcherWindow.focus(); hideBall(); } } },
    { label: '练习室', click: () => { if (focusWindow && !focusWindow.isDestroyed()) { focusWindow.show(); hideBall(); } } },
    { label: '搭子聊天', click: () => { if (chatWindow && !chatWindow.isDestroyed()) { chatWindow.show(); hideBall(); } } },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; if (currentFolder) stopWatching(); app.quit(); } },
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => { showAllWindows(); });
}

// ========== 生命周期 ==========
app.whenReady().then(() => {
  // ✨ 新安装检测：标记文件不存在 → 清除旧 session
  const userDataPath = app.getPath('userData');
  const installFlag = path.join(userDataPath, '.installed');

  if (!fs.existsSync(installFlag)) {
    console.log('[Init] 检测到新安装，正在清除旧 session...');
    session.defaultSession.clearStorageData({
      storages: ['cookies', 'localstorage', 'indexdb', 'websql', 'serviceworkers']
    });
    // 确保目录存在
    if (!fs.existsSync(userDataPath)) {
      fs.mkdirSync(userDataPath, { recursive: true });
    }
    fs.writeFileSync(installFlag, Date.now().toString());
    console.log('[Init] ✅ 新安装，已清除 session，标记文件已创建');
  } else {
    console.log('[Init] 已安装，保留 session');
  }

  createBallWindow();
  createWatcherWindow();
  createFocusWindow();
  createChatWindow();
  createTray();
  showAllWindows();
  console.log('[Init] ✅ PC端启动完成');
});

app.on('before-quit', () => { app.isQuitting = true; });
app.on('window-all-closed', () => {});
app.on('activate', () => { showAllWindows(); });

// ========== IPC ==========

ipcMain.on('ball-drag', (_event, { dx, dy }) => {
  if (!ballWindow) return;
  const [x, y] = ballWindow.getPosition();
  ballWindow.setPosition(x + dx, y + dy);
});

ipcMain.on('ball-double-click', () => {
  showAllWindows();
});

ipcMain.on('update-ball-timer', (_event, data) => {
  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.webContents.send('update-ball', data);
  }
});

ipcMain.on('update-focus-rooms', (_event, rooms) => {
  if (focusWindow && !focusWindow.isDestroyed()) {
    focusWindow.webContents.send('focus-rooms-data', rooms);
  }
});

ipcMain.on('hide-focus-window', () => {
  if (focusWindow && !focusWindow.isDestroyed()) focusWindow.hide();
  backToBall();
});

ipcMain.on('hide-chat-window', () => {
  if (chatWindow && !chatWindow.isDestroyed()) chatWindow.hide();
  backToBall();
});

ipcMain.on('minimize-to-ball', () => {
  hideAllWindows();
});

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(watcherWindow, {
    properties: ['openDirectory'],
    title: '选择要监听的绘画文件夹',
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  currentFolder = result.filePaths[0];

  startWatching(currentFolder, (fileInfo) => {
    if (watcherWindow && !watcherWindow.isDestroyed()) {
      watcherWindow.webContents.send('new-file', fileInfo);
    }
  });

  return currentFolder;
});

ipcMain.handle('stop-watching', async () => {
  if (currentFolder) { stopWatching(); currentFolder = null; }
  return true;
});

ipcMain.handle('take-screenshot', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 },
    });
    if (sources.length === 0) return null;
    console.log('[Screenshot] 截图成功');
    return sources[0].thumbnail.toDataURL();
  } catch (err) {
    console.error('[Screenshot] 截图失败:', err);
    return null;
  }
});

ipcMain.handle('capture-region', async () => {
  try {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.size;

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height },
    });
    if (sources.length === 0) return null;

    const fullScreenDataUrl = sources[0].thumbnail.toDataURL();

    return new Promise((resolve) => {
      regionOverlay = new BrowserWindow({
        fullscreen: true,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        webPreferences: {
          contextIsolation: false,
          nodeIntegration: true,
        },
      });

      const overlayHTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box;}
body{width:100vw;height:100vh;overflow:hidden;cursor:crosshair;user-select:none;background:rgba(0,0,0,0.3);}
#sel{position:fixed;border:2px dashed #fff;background:rgba(102,126,234,0.15);display:none;pointer-events:none;}
#hint{position:fixed;bottom:40px;left:50%;transform:translateX(-50%);color:#fff;
  font-family:'Microsoft YaHei',sans-serif;font-size:14px;
  background:rgba(0,0,0,0.65);padding:10px 24px;border-radius:10px;pointer-events:none;
  transition:opacity 0.3s;}
img#bg{position:fixed;top:0;left:0;width:100vw;height:100vh;object-fit:fill;opacity:0;pointer-events:none;}
</style></head><body>
<img id="bg" />
<div id="sel"></div>
<div id="hint">🖱️ 拖拽选择截图区域 · 按 Esc 取消</div>
<script>
const {ipcRenderer}=require('electron');
let sx,sy,selecting=false;
const selEl=document.getElementById('sel');
const hint=document.getElementById('hint');
const bg=document.getElementById('bg');

ipcRenderer.on('region-init',(e,data)=>{
  bg.src=data.dataUrl;
  bg.onload=()=>{bg.style.opacity='1';};
});

document.addEventListener('mousedown',(e)=>{
  sx=e.clientX;sy=e.clientY;selecting=true;
  selEl.style.display='block';hint.style.opacity='0';
});
document.addEventListener('mousemove',(e)=>{
  if(!selecting)return;
  const x=Math.min(sx,e.clientX),y=Math.min(sy,e.clientY);
  const w=Math.abs(e.clientX-sx),h=Math.abs(e.clientY-sy);
  selEl.style.left=x+'px';selEl.style.top=y+'px';
  selEl.style.width=w+'px';selEl.style.height=h+'px';
});
document.addEventListener('mouseup',(e)=>{
  if(!selecting)return;selecting=false;
  const x=Math.min(sx,e.clientX),y=Math.min(sy,e.clientY);
  const w=Math.abs(e.clientX-sx),h=Math.abs(e.clientY-sy);
  if(w<15||h<15){ipcRenderer.send('region-cancel');return;}
  const canvas=document.createElement('canvas');
  const scaleX=bg.naturalWidth/window.innerWidth;
  const scaleY=bg.naturalHeight/window.innerHeight;
  canvas.width=Math.round(w*scaleX);canvas.height=Math.round(h*scaleY);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(bg,Math.round(x*scaleX),Math.round(y*scaleY),Math.round(w*scaleX),Math.round(h*scaleY),0,0,canvas.width,canvas.height);
  ipcRenderer.send('region-selected',canvas.toDataURL('image/png'));
});
document.addEventListener('keydown',(e)=>{
  if(e.key=='Escape')ipcRenderer.send('region-cancel');
});
</script></body></html>`;

      const base64OverlayHTML = Buffer.from(overlayHTML, 'utf-8').toString('base64');
      regionOverlay.loadURL(`data:text/html;base64,${base64OverlayHTML}`);

      regionOverlay.webContents.on('did-finish-load', () => {
        regionOverlay.webContents.send('region-init', { dataUrl: fullScreenDataUrl });
      });

      ipcMain.once('region-selected', (_e, dataUrl) => {
        if (regionOverlay && !regionOverlay.isDestroyed()) regionOverlay.close();
        regionOverlay = null;
        resolve(dataUrl);
      });

      ipcMain.once('region-cancel', () => {
        if (regionOverlay && !regionOverlay.isDestroyed()) regionOverlay.close();
        regionOverlay = null;
        resolve(null);
      });
    });
  } catch (err) {
    console.error('[Region Screenshot] 失败:', err);
    return null;
  }
});

ipcMain.handle('screenshot-to-chat', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 },
    });
    if (sources.length === 0) return null;
    const dataUrl = sources[0].thumbnail.toDataURL();
    if (chatWindow && !chatWindow.isDestroyed()) {
      chatWindow.webContents.send('incoming-screenshot', { dataUrl, time: Date.now() });
    }
    return dataUrl;
  } catch (err) {
    console.error('[Screenshot] 截图失败:', err);
    return null;
  }
});

ipcMain.handle('select-images', async () => {
  const result = await dialog.showOpenDialog(watcherWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
  });
  if (result.canceled) return [];
  return result.filePaths.map(fp => {
    const ext = path.extname(fp).toLowerCase().slice(1);
    const buffer = fs.readFileSync(fp);
    const base64 = buffer.toString('base64');
    return { filePath: fp, fileName: path.basename(fp), dataUrl: `data:image/${ext};base64,${base64}` };
  });
});

ipcMain.on('open-chat-window', () => {
  if (chatWindow && !chatWindow.isDestroyed()) {
    chatWindow.show();
    chatWindow.focus();
  }
  hideBall();
});

