export type Track = {
  id: string
  filePath: string
  src: string
  title: string
  artist: string
  album: string
  duration: number
  cover: string | null
}

export type Playlist = {
  id: string
  name: string
  trackIds: string[]
  createdAt: number
}

export type RepeatMode = 'off' | 'all' | 'one'

export type View =
  | { name: 'home' }
  | { name: 'search' }
  | { name: 'library' }
  | { name: 'liked' }
  | { name: 'playlist'; playlistId: string }
