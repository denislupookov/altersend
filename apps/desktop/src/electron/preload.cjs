const { contextBridge, ipcRenderer, webUtils } = require('electron')

const P2P_WORKER = 'workers/main.js'

contextBridge.exposeInMainWorld('bridge', {
  pkg: () => ipcRenderer.sendSync('pkg'),
  platform: process.platform,

  startP2P: () => ipcRenderer.invoke('pear:startWorker', P2P_WORKER),
  disconnectP2P: () => ipcRenderer.invoke('pear:disconnectWorker', P2P_WORKER),
  invokeTransfer: (method, ...args) =>
    ipcRenderer.invoke('pear:worker:invoke', P2P_WORKER, method, ...args),

  onTransferEvent: (cb) => {
    const listener = (_evt, message) => cb(message)
    ipcRenderer.on('pear:worker:event:' + P2P_WORKER, listener)
    return () => ipcRenderer.removeListener('pear:worker:event:' + P2P_WORKER, listener)
  },

  pickFiles: (mode) => ipcRenderer.invoke('app:pickFiles', mode),
  pickDirectory: () => ipcRenderer.invoke('app:pickDirectory'),
  pickSaveFile: (defaultName) => {
    if (typeof defaultName !== 'string' || defaultName.length === 0 || defaultName.length > 255) {
      throw new Error('pickSaveFile: defaultName must be a non-empty string up to 255 chars')
    }
    if (defaultName.includes('/') || defaultName.includes('\\') || defaultName.includes('\0')) {
      throw new Error('pickSaveFile: defaultName must not contain path separators or null bytes')
    }
    return ipcRenderer.invoke('app:pickSaveFile', defaultName)
  },
  getPathForFile: (file) => webUtils.getPathForFile(file),
  getDownloadFolder: () => ipcRenderer.invoke('app:getDownloadFolder'),
  getSystemTrayEnabled: () => ipcRenderer.invoke('app:getSystemTrayEnabled'),
  setSystemTrayEnabled: (enabled) => ipcRenderer.invoke('app:setSystemTrayEnabled', enabled),
  setSystemTrayLabels: (labels) => ipcRenderer.invoke('app:setSystemTrayLabels', labels),
  getAccountCode: () => ipcRenderer.invoke('account:getCode'),
  setAccountCode: (code) => ipcRenderer.invoke('account:setCode', code),
  clearAccountCode: () => ipcRenderer.invoke('account:clearCode'),
  getAccountToken: () => ipcRenderer.invoke('account:getToken'),
  setAccountToken: (token) => ipcRenderer.invoke('account:setToken', token),
  saveAccountCode: (contents, defaultName) =>
    ipcRenderer.invoke('account:saveCode', contents, defaultName),
  chooseDownloadFolder: () => ipcRenderer.invoke('app:chooseDownloadFolder'),
  revealWindow: () => ipcRenderer.invoke('app:revealWindow'),
  appRestart: () => ipcRenderer.invoke('app:restart'),
  showInFolder: (filePath) => ipcRenderer.invoke('app:showInFolder', filePath),
  openFile: (filePath) => ipcRenderer.invoke('app:openFile', filePath),
  openExternalUrl: (url) => {
    if (typeof url !== 'string' || !(url.startsWith('https://') || url.startsWith('mailto:'))) {
      throw new Error('openExternalUrl: only https and mailto URLs allowed')
    }
    return ipcRenderer.invoke('app:openExternalUrl', url)
  },
  onDeepLink: (cb) => {
    const listener = (_evt, url) => cb(url)
    ipcRenderer.on('app:deep-link', listener)
    return () => ipcRenderer.removeListener('app:deep-link', listener)
  },
  onExternalFiles: (cb) => {
    const listener = (_evt, files) => cb(files)
    ipcRenderer.on('app:external-files', listener)
    return () => ipcRenderer.removeListener('app:external-files', listener)
  },
  externalFilesReady: () => ipcRenderer.invoke('app:externalFilesReady'),
  shareExtensionState: () => ipcRenderer.invoke('app:shareExtensionState'),
  openShareSettings: () => ipcRenderer.invoke('app:openShareSettings'),
  onRuntimeUpdated: (cb) => {
    const listener = () => cb()
    ipcRenderer.on('runtime:updated', listener)
    return () => ipcRenderer.removeListener('runtime:updated', listener)
  },
  setSentryEnabled: (enabled) => ipcRenderer.invoke('sentry:setEnabled', enabled),
  setThemePreference: (preference) => ipcRenderer.invoke('theme:setPreference', preference),
  requestCameraAccess: () => ipcRenderer.invoke('app:requestCameraAccess'),
  clipboardReadText: () => ipcRenderer.invoke('app:clipboardReadText')
})
