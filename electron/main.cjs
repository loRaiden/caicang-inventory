const { app, BrowserWindow, dialog, session, shell } = require('electron')
const path = require('node:path')

let mainWindow = null
let server = null

async function startDesktop() {
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR
  const baseDir = portableDir || (app.isPackaged ? app.getPath('userData') : path.resolve(__dirname, '..'))
  const dataDir = path.join(baseDir, 'data')
  process.env.DB_PATH = path.join(dataDir, 'warehouse.db')
  process.env.DIST_PATH = app.isPackaged
    ? path.join(process.resourcesPath, 'dist')
    : path.resolve(__dirname, '../dist')

  const serverEntry = path.resolve(__dirname, '../electron-dist/server.cjs')
  const serverModule = require(serverEntry)
  server = serverModule.server
  if (!server.listening) {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve)
      server.once('error', reject)
    })
  }
  const address = server.address()
  if (!address || typeof address !== 'object') throw new Error('本地服务启动失败')

  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    title: '材仓管家',
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  })
  mainWindow = window
  window.once('ready-to-show', () => window.show())
  window.on('closed', () => { mainWindow = null })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(`http://127.0.0.1:${address.port}`)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('console-message', (event) => {
    if (event.level >= 2) console.error(`[页面] ${event.message} (${event.sourceId}:${event.lineNumber})`)
  })
  window.webContents.on('did-fail-load', (_event, code, description) => {
    console.error(`页面加载失败：${code} ${description}`)
  })
  await window.loadURL(`http://127.0.0.1:${address.port}/`)
}

const hasLock = app.requestSingleInstanceLock()
if (!hasLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    session.defaultSession.on('will-download', (_event, item) => {
      item.setSavePath(path.join(app.getPath('downloads'), item.getFilename()))
    })
    try {
      await startDesktop()
    } catch (error) {
      console.error(error)
      await dialog.showMessageBox({
        type: 'error',
        title: '材仓管家启动失败',
        message: '材仓管家启动失败',
        detail: error instanceof Error ? error.stack || error.message : String(error),
      })
      app.quit()
    }
  })

  app.on('before-quit', () => {
    if (server) server.close()
  })
  app.on('window-all-closed', () => app.quit())
}
