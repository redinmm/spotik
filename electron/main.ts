import { app, BrowserWindow, ipcMain, dialog, protocol, net } from 'electron'
import path from 'path'
import fs from 'fs'
import { pathToFileURL } from 'url'
import { parseFile } from 'music-metadata'

const AUDIO_EXTENSIONS = new Set(['.mp3', '.flac', '.wav', '.ogg', '.m4a'])

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
      standard: true
    }
  }
])

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#000000',
    title: 'Spotik',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  return win
}

function toMediaUrl(filePath: string): string {
  return `media://local/${encodeURIComponent(filePath)}`
}

function fromMediaUrl(requestUrl: string): string {
  try {
    const u = new URL(requestUrl)
    const encoded = u.pathname.replace(/^\//, '')
    return decodeURIComponent(encoded)
  } catch {
    const raw = requestUrl.replace('media://local/', '').replace('media://', '')
    return decodeURIComponent(raw)
  }
}

async function walkDir(dir: string): Promise<string[]> {
  const results: string[] = []
  let entries: fs.Dirent[]
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true })
  } catch {
    return results
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.')) continue
      const nested = await walkDir(full)
      results.push(...nested)
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      if (AUDIO_EXTENSIONS.has(ext)) {
        results.push(full)
      }
    }
  }
  return results
}

type TrackPayload = {
  id: string
  filePath: string
  src: string
  title: string
  artist: string
  album: string
  duration: number
  cover: string | null
}

function makeId(filePath: string): string {
  let hash = 0
  for (let i = 0; i < filePath.length; i++) {
    hash = (hash << 5) - hash + filePath.charCodeAt(i)
    hash |= 0
  }
  return 't_' + Math.abs(hash).toString(36) + '_' + filePath.length.toString(36)
}

async function extractTrack(filePath: string): Promise<TrackPayload> {
  const baseName = path.basename(filePath, path.extname(filePath))
  let title = baseName
  let artist = 'Неизвестный исполнитель'
  let album = 'Неизвестный альбом'
  let duration = 0
  let cover: string | null = null

  try {
    const metadata = await parseFile(filePath, { duration: true })
    const common = metadata.common
    const format = metadata.format

    if (common.title && common.title.trim()) title = common.title.trim()
    if (common.artist && common.artist.trim()) artist = common.artist.trim()
    if (common.album && common.album.trim()) album = common.album.trim()
    if (typeof format.duration === 'number' && isFinite(format.duration)) {
      duration = Math.max(0, format.duration)
    }

    const picture = common.picture && common.picture[0]
    if (picture && picture.data) {
      const mime = picture.format || 'image/jpeg'
      const b64 = Buffer.from(picture.data).toString('base64')
      cover = `data:${mime};base64,${b64}`
    }
  } catch (err) {
    console.warn('Metadata read failed for', filePath, err)
  }

  return {
    id: makeId(filePath),
    filePath,
    src: toMediaUrl(filePath),
    title,
    artist,
    album,
    duration,
    cover
  }
}

async function scanFolder(folderPath: string, onProgress?: (current: number, total: number) => void): Promise<TrackPayload[]> {
  const files = await walkDir(folderPath)
  files.sort((a, b) => a.localeCompare(b, 'ru'))
  const tracks: TrackPayload[] = []
  const total = files.length
  let current = 0
  const batchSize = 8
  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize)
    const parsed = await Promise.all(batch.map((f) => extractTrack(f)))
    tracks.push(...parsed)
    current += batch.length
    if (onProgress) onProgress(current, total)
  }
  return tracks
}

app.whenReady().then(() => {
  protocol.handle('media', async (request) => {
    try {
      const filePath = fromMediaUrl(request.url)
      if (!path.isAbsolute(filePath)) {
        return new Response('Bad path', { status: 400 })
      }
      const fileUrl = pathToFileURL(filePath).toString()
      return net.fetch(fileUrl)
    } catch (err) {
      console.error('media protocol error', err)
      return new Response('Not found', { status: 404 })
    }
  })

  ipcMain.handle('dialog:selectMusicFolder', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Выберите папку с музыкой'
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('library:scanFolder', async (_event, folderPath: string) => {
    if (!folderPath || typeof folderPath !== 'string') {
      throw new Error('Путь к папке не указан')
    }
    const stat = await fs.promises.stat(folderPath).catch(() => null)
    if (!stat || !stat.isDirectory()) {
      throw new Error('Папка не найдена')
    }
    const tracks = await scanFolder(folderPath)
    return { folderPath, tracks }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
