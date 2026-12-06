import { contextBridge, ipcRenderer } from 'electron'

export type ScanResult = {
  folderPath: string
  tracks: Array<{
    id: string
    filePath: string
    src: string
    title: string
    artist: string
    album: string
    duration: number
    cover: string | null
  }>
}

const api = {
  selectMusicFolder: (): Promise<string | null> => {
    return ipcRenderer.invoke('dialog:selectMusicFolder')
  },
  scanFolder: (folderPath: string): Promise<ScanResult> => {
    return ipcRenderer.invoke('library:scanFolder', folderPath)
  }
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api
