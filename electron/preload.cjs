const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,

  selectFolder: () => ipcRenderer.invoke('select-folder'),
  stopWatching: () => ipcRenderer.invoke('stop-watching'),
  selectImages: () => ipcRenderer.invoke('select-images'),

  onNewFile: (callback) => {
    ipcRenderer.on('new-file', (_event, fileInfo) => callback(fileInfo));
  },
  removeNewFileListener: () => {
    ipcRenderer.removeAllListeners('new-file');
  },

  takeScreenshot: () => ipcRenderer.invoke('take-screenshot'),
  captureRegion: () => ipcRenderer.invoke('capture-region'),
  screenshotToChat: () => ipcRenderer.invoke('screenshot-to-chat'),

  onIncomingScreenshot: (callback) => {
    ipcRenderer.on('incoming-screenshot', (_event, data) => callback(data));
  },
  removeIncomingScreenshotListener: () => {
    ipcRenderer.removeAllListeners('incoming-screenshot');
  },

  openChatWindow: () => ipcRenderer.send('open-chat-window'),
  hideChatWindow: () => ipcRenderer.send('hide-chat-window'),
  minimizeToBall: () => ipcRenderer.send('minimize-to-ball'),

  updateFocusRooms: (rooms) => ipcRenderer.send('update-focus-rooms', rooms),
  hideFocusWindow: () => ipcRenderer.send('hide-focus-window'),

  updateBallTimer: (data) => {
    ipcRenderer.send('update-ball-timer', data);
    if (data.timerText || data.rooms) {
      ipcRenderer.send('update-focus-rooms', data.rooms || []);
    }
  },
});
