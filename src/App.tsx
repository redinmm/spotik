import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Home,
  Search,
  Library,
  Plus,
  Heart,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  ListMusic,
  FolderOpen,
  Music2,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import type { Playlist, RepeatMode, Track, View } from './types'
import { TrackTable } from './components/TrackTable'
import { QueueRow } from './components/QueueRow'

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatTotalDuration(seconds: number): string {
  if (!isFinite(seconds) || seconds <= 0) return '0 мин'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h > 0) return `${h} ч ${m} мин`
  return `${m} мин`
}

function hashString(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i)
    h |= 0
  }
  return Math.abs(h)
}

function gradientFromSeed(seed: string): { from: string; to: string } {
  const h = hashString(seed || 'default') % 360
  return {
    from: `hsl(${h} 45% 42%)`,
    to: '#121212'
  }
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveJSON(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const GENRE_CARDS: Array<{ name: string; color: string; query: string }> = [
  { name: 'Поп', color: '#8D67AB', query: 'pop' },
  { name: 'Рок', color: '#E8115B', query: 'rock' },
  { name: 'Хип-хоп', color: '#BA5D07', query: 'hip' },
  { name: 'Электроника', color: '#1E3264', query: 'electro' },
  { name: 'Джаз', color: '#477D95', query: 'jazz' },
  { name: 'Классика', color: '#8C1932', query: 'classic' },
  { name: 'Инди', color: '#608108', query: 'indie' },
  { name: 'Релакс', color: '#0D73EC', query: 'chill' }
]

export default function App() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [folderPath, setFolderPath] = useState<string | null>(() => loadJSON<string | null>('spotik.folderPath', null))
  const [likedIds, setLikedIds] = useState<string[]>(() => loadJSON<string[]>('spotik.likedIds', []))
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadJSON<Playlist[]>('spotik.playlists', []))
  const [volume, setVolume] = useState<number>(() => {
    const v = loadJSON<number>('spotik.volume', 0.8)
    return Math.min(1, Math.max(0, v))
  })
  const [muted, setMuted] = useState(false)
  const [view, setView] = useState<View>({ name: 'home' })
  const [searchQuery, setSearchQuery] = useState('')
  const [globalSearch, setGlobalSearch] = useState('')

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [playContext, setPlayContext] = useState<string[]>([])
  const [playOrder, setPlayOrder] = useState<string[]>([])
  const [queueOpen, setQueueOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [menuTrackId, setMenuTrackId] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playContextRef = useRef<string[]>([])
  const playOrderRef = useRef<string[]>([])
  const currentTrackIdRef = useRef<string | null>(null)
  const repeatRef = useRef<RepeatMode>('off')
  const shuffleRef = useRef(false)

  useEffect(() => { playContextRef.current = playContext }, [playContext])
  useEffect(() => { playOrderRef.current = playOrder }, [playOrder])
  useEffect(() => { currentTrackIdRef.current = currentTrackId }, [currentTrackId])
  useEffect(() => { repeatRef.current = repeat }, [repeat])
  useEffect(() => { shuffleRef.current = shuffle }, [shuffle])

  useEffect(() => { saveJSON('spotik.folderPath', folderPath) }, [folderPath])
  useEffect(() => { saveJSON('spotik.likedIds', likedIds) }, [likedIds])
  useEffect(() => { saveJSON('spotik.playlists', playlists) }, [playlists])
  useEffect(() => { saveJSON('spotik.volume', volume) }, [volume])

  useEffect(() => {
    const close = () => { setMenuTrackId(null) }
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [])

  const trackMap = useMemo(() => {
    const m = new Map<string, Track>()
    for (const t of tracks) m.set(t.id, t)
    return m
  }, [tracks])

  const currentTrack = currentTrackId ? trackMap.get(currentTrackId) || null : null

  const likedTracks = useMemo(() => {
    return likedIds.map((id) => trackMap.get(id)).filter(Boolean) as Track[]
  }, [likedIds, trackMap])

  const scanFolder = useCallback(async (path: string) => {
    setLoading(true)
    setScanError(null)
    try {
      const result = await window.api.scanFolder(path)
      setTracks(result.tracks)
      setFolderPath(result.folderPath)
      const valid = new Set(result.tracks.map((t) => t.id))
      setLikedIds((prev) => prev.filter((id) => valid.has(id)))
      setPlaylists((prev) => prev.map((p) => ({ ...p, trackIds: p.trackIds.filter((id) => valid.has(id)) })))
      setCurrentTrackId((prev) => (prev && !valid.has(prev) ? null : prev))
    } catch (err: any) {
      console.error(err)
      setScanError(err?.message || 'Не удалось просканировать папку')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (folderPath) {
      scanFolder(folderPath)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handlePickFolder = async () => {
    const selected = await window.api.selectMusicFolder()
    if (!selected) return
    await scanFolder(selected)
  }

  const toggleLike = (trackId: string) => {
    setLikedIds((prev) => prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [trackId, ...prev])
  }

  const createPlaylist = () => {
    const name = `Мой плейлист №${playlists.length + 1}`
    const p: Playlist = { id: 'pl_' + Date.now().toString(36), name, trackIds: [], createdAt: Date.now() }
    setPlaylists((prev) => [...prev, p])
    setView({ name: 'playlist', playlistId: p.id })
  }

  const renamePlaylist = (id: string) => {
    const p = playlists.find((x) => x.id === id)
    if (!p) return
    const name = window.prompt('Название плейлиста:', p.name)
    if (!name || !name.trim()) return
    setPlaylists((prev) => prev.map((x) => x.id === id ? { ...x, name: name.trim() } : x))
  }

  const deletePlaylist = (id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id))
    setView((v) => (v.name === 'playlist' && v.playlistId === id ? { name: 'home' } : v))
  }

  const addToPlaylist = (playlistId: string, trackId: string) => {
    setPlaylists((prev) => prev.map((p) => {
      if (p.id !== playlistId) return p
      if (p.trackIds.includes(trackId)) return p
      return { ...p, trackIds: [...p.trackIds, trackId] }
    }))
  }

  const removeFromPlaylist = (playlistId: string, trackId: string) => {
    setPlaylists((prev) => prev.map((p) => p.id === playlistId ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId) } : p))
  }

  const makeOrder = (ids: string[], anchorId?: string | null, shuffled?: boolean) => {
    if (!shuffled) return [...ids]
    if (!anchorId || !ids.includes(anchorId)) return shuffleArray(ids)
    const rest = ids.filter((id) => id !== anchorId)
    return [anchorId, ...shuffleArray(rest)]
  }

  const playTrack = useCallback((trackId: string, contextIds: string[]) => {
    const ids = contextIds.filter((id) => trackMap.has(id))
    const order = makeOrder(ids, trackId, shuffleRef.current)
    setPlayContext(ids)
    setPlayOrder(order)
    setCurrentTrackId(trackId)
    setIsPlaying(true)
  }, [trackMap])

  const playContextList = useCallback((ids: string[], startId?: string) => {
    const filtered = ids.filter((id) => trackMap.has(id))
    if (filtered.length === 0) return
    const anchor = startId && filtered.includes(startId) ? startId : filtered[0]
    const order = makeOrder(filtered, anchor, shuffleRef.current)
    setPlayContext(filtered)
    setPlayOrder(order)
    setCurrentTrackId(anchor)
    setIsPlaying(true)
  }, [trackMap])

  const getViewTracks = (v: View): Track[] => {
    if (v.name === 'home' || v.name === 'library') return tracks
    if (v.name === 'liked') return likedTracks
    if (v.name === 'playlist') {
      const p = playlists.find((x) => x.id === v.playlistId)
      if (!p) return []
      return p.trackIds.map((id) => trackMap.get(id)).filter(Boolean) as Track[]
    }
    if (v.name === 'search') return tracks
    return tracks
  }

  const getCurrentViewTracks = () => getViewTracks(view)

  const togglePlayPause = () => {
    if (!currentTrackId) {
      const list = getCurrentViewTracks()
      if (list.length > 0) playContextList(list.map((t) => t.id))
      return
    }
    setIsPlaying((p) => !p)
  }

  const playNext = useCallback((fromEnded = false) => {
    const order = playOrderRef.current
    const current = currentTrackIdRef.current
    if (!current || order.length === 0) return
    const idx = order.indexOf(current)
    if (idx < 0) return
    const isLast = idx === order.length - 1

    if (fromEnded && repeatRef.current === 'one') {
      const audio = audioRef.current
      if (audio) { audio.currentTime = 0; void audio.play().catch(() => {}) }
      return
    }

    if (!isLast) {
      setCurrentTrackId(order[idx + 1])
      setIsPlaying(true)
      return
    }

    if (repeatRef.current === 'all' || !fromEnded) {
      setCurrentTrackId(order[0])
      setIsPlaying(true)
    } else {
      setIsPlaying(false)
      const audio = audioRef.current
      if (audio) { audio.currentTime = 0 }
      setCurrentTime(0)
    }
  }, [])

  const playPrev = useCallback(() => {
    const audio = audioRef.current
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      setCurrentTime(0)
      return
    }
    const order = playOrderRef.current
    const current = currentTrackIdRef.current
    if (!current || order.length === 0) return
    const idx = order.indexOf(current)
    if (idx <= 0) {
      if (repeatRef.current === 'all' && order.length > 0) {
        setCurrentTrackId(order[order.length - 1])
        setIsPlaying(true)
      } else if (audio) {
        audio.currentTime = 0
        setCurrentTime(0)
      }
      return
    }
    setCurrentTrackId(order[idx - 1])
    setIsPlaying(true)
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = muted ? 0 : volume
  }, [volume, muted])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!currentTrack) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      setCurrentTime(0)
      setDuration(0)
      return
    }
    if (audio.dataset.trackId !== currentTrack.id) {
      audio.src = currentTrack.src
      audio.dataset.trackId = currentTrack.id
      audio.load()
      setCurrentTime(0)
      setDuration(currentTrack.duration || 0)
      if (isPlaying) {
        void audio.play().catch((e) => console.warn('Play failed', e))
      }
    }
  }, [currentTrack, isPlaying])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    if (isPlaying) {
      void audio.play().catch((e) => console.warn('Play failed', e))
    } else {
      audio.pause()
    }
  }, [isPlaying, currentTrack])

  const handleTimeUpdate = () => {
    const audio = audioRef.current
    if (!audio) return
    setCurrentTime(audio.currentTime)
  }
  const handleLoadedMetadata = () => {
    const audio = audioRef.current
    if (!audio) return
    setDuration(audio.duration || 0)
  }
  const handleEnded = () => {
    playNext(true)
  }

  const seekTo = (time: number) => {
    const audio = audioRef.current
    if (!audio) return
    const max = duration || audio.duration || 0
    const next = Math.max(0, Math.min(time, max))
    audio.currentTime = next
    setCurrentTime(next)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      const isEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable
      if (isEditable) return

      if (e.code === 'Space') {
        e.preventDefault()
        togglePlayPause()
      } else if (e.code === 'ArrowRight') {
        e.preventDefault()
        const audio = audioRef.current
        if (audio) seekTo((audio.currentTime || 0) + 5)
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault()
        const audio = audioRef.current
        if (audio) seekTo((audio.currentTime || 0) - 5)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const toggleShuffle = () => {
    setShuffle((prev) => {
      const next = !prev
      const ctx = playContextRef.current
      const current = currentTrackIdRef.current
      setPlayOrder(makeOrder(ctx, current, next))
      return next
    })
  }

  const cycleRepeat = () => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
  }

  const allAlbums = useMemo(() => {
    const map = new Map<string, { name: string; artist: string; cover: string | null; tracks: Track[] }>()
    for (const t of tracks) {
      const key = `${t.album}__${t.artist}`
      if (!map.has(key)) map.set(key, { name: t.album, artist: t.artist, cover: t.cover, tracks: [] })
      const entry = map.get(key)!
      entry.tracks.push(t)
      if (!entry.cover && t.cover) entry.cover = t.cover
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  }, [tracks])

  const filteredViewTracks = useMemo(() => {
    const base = getViewTracks(view)
    const q = searchQuery.trim().toLowerCase()
    if (!q) return base
    return base.filter((t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
    )
  }, [view, tracks, likedIds, playlists, trackMap, searchQuery, likedTracks])

  const viewTitle = useMemo(() => {
    if (view.name === 'home') return 'Главная'
    if (view.name === 'search') return 'Поиск'
    if (view.name === 'library') return 'Медиатека'
    if (view.name === 'liked') return 'Любимые треки'
    if (view.name === 'playlist') return playlists.find((p) => p.id === view.playlistId)?.name || 'Плейлист'
    return 'Spotik'
  }, [view, playlists])

  const headerCover = useMemo(() => {
    if (view.name === 'liked') return null
    const list = getViewTracks(view)
    const playingInView = currentTrack && list.some((t) => t.id === currentTrack.id) ? currentTrack : null
    const firstWithCover = list.find((t) => t.cover)
    return playingInView?.cover || firstWithCover?.cover || null
  }, [view, tracks, likedTracks, playlists, trackMap, currentTrack])

  const headerSeed = view.name === 'liked' ? 'liked-purple' : (viewTitle + (headerCover || ''))
  const gradient = gradientFromSeed(headerSeed)

  const totalDuration = useMemo(() => filteredViewTracks.reduce((sum, t) => sum + (t.duration || 0), 0), [filteredViewTracks])
  const isLiked = (id: string) => likedIds.includes(id)

  const handlePlayView = () => {
    const list = filteredViewTracks
    if (list.length === 0) return
    if (currentTrack && list.some((t) => t.id === currentTrack.id)) {
      togglePlayPause()
      return
    }
    playContextList(list.map((t) => t.id))
  }

  const isViewPlaying = isPlaying && !!currentTrack && filteredViewTracks.some((t) => t.id === currentTrack.id)

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    if (!q) return []
    return tracks.filter((t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
    ).slice(0, 100)
  }, [globalSearch, tracks])

  const searchAlbums = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    if (!q) return allAlbums.slice(0, 12)
    return allAlbums.filter((a) =>
      a.name.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q)
    ).slice(0, 12)
  }, [globalSearch, allAlbums])

  const navItem = (active: boolean) =>
    `flex items-center gap-4 px-3 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer ${active ? 'text-white' : 'text-[#b3b3b3] hover:text-white'}`

  const playlistCover = (p: Playlist) => {
    const first = p.trackIds.map((id) => trackMap.get(id)).find((t) => t?.cover)
    return first?.cover || null
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-black text-white overflow-hidden select-none">
      <div className="flex-1 min-h-0 flex overflow-hidden p-2 gap-2 pb-0">
        <aside className="w-[280px] min-w-[240px] flex flex-col gap-2 min-h-0">
          <div className="bg-[#121212] rounded-lg p-4 flex flex-col gap-1">
            <div className="flex items-center gap-2 px-3 pb-4 text-white">
              <div className="w-8 h-8 rounded-full bg-[#1DB954] flex items-center justify-center">
                <Music2 size={18} className="text-black" />
              </div>
              <span className="text-xl font-bold tracking-tight">Spotik</span>
            </div>
            <button className={navItem(view.name === 'home')} onClick={() => { setView({ name: 'home' }); setSearchQuery('') }}>
              <Home size={22} />
              <span>Главная</span>
            </button>
            <button className={navItem(view.name === 'search')} onClick={() => { setView({ name: 'search' }); setSearchQuery('') }}>
              <Search size={22} />
              <span>Поиск</span>
            </button>
            <button className={navItem(view.name === 'library')} onClick={() => { setView({ name: 'library' }); setSearchQuery('') }}>
              <Library size={22} />
              <span>Медиатека</span>
            </button>
          </div>

          <div className="bg-[#121212] rounded-lg flex-1 min-h-0 flex flex-col">
            <div className="p-4 flex items-center justify-between text-[#b3b3b3]">
              <div className="flex items-center gap-2 font-semibold">
                <Library size={20} />
                <span>Ваша медиатека</span>
              </div>
              <button
                onClick={createPlaylist}
                className="hover:text-white hover:bg-[#2a2a2a] rounded-full p-1 transition-colors"
                title="Создать плейлист"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="px-3 pb-2">
              <button
                onClick={handlePickFolder}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-md bg-[#1a1a1a] hover:bg-[#282828] text-sm text-[#eaeaea] transition-colors"
                title={folderPath || 'Выбрать папку с музыкой'}
              >
                <FolderOpen size={18} className="text-[#1DB954] shrink-0" />
                <span className="truncate">{loading ? 'Сканирование...' : 'Выбрать папку с музыкой'}</span>
              </button>
              {folderPath && (
                <div className="mt-2 px-2 text-[11px] text-[#8a8a8a] truncate" title={folderPath}>
                  {folderPath}
                </div>
              )}
              {scanError && (
                <div className="mt-2 px-2 text-[11px] text-red-400">{scanError}</div>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 space-y-1">
              <button
                onClick={() => { setView({ name: 'liked' }); setSearchQuery('') }}
                className={`w-full flex items-center gap-3 p-2 rounded-md transition-colors ${view.name === 'liked' ? 'bg-[#282828]' : 'hover:bg-[#1a1a1a]'}`}
              >
                <div className="w-12 h-12 rounded-md bg-gradient-to-br from-[#450af5] to-[#c4efd9] flex items-center justify-center shrink-0">
                  <Heart size={20} className="text-white fill-white" />
                </div>
                <div className="min-w-0 text-left">
                  <div className={`text-sm font-medium truncate ${view.name === 'liked' ? 'text-[#1DB954]' : 'text-white'}`}>Любимые треки</div>
                  <div className="text-xs text-[#b3b3b3] truncate">Плейлист • {likedTracks.length} треков</div>
                </div>
              </button>

              {playlists.map((p) => {
                const cover = playlistCover(p)
                const active = view.name === 'playlist' && view.playlistId === p.id
                return (
                  <div
                    key={p.id}
                    className={`group w-full flex items-center gap-3 p-2 rounded-md transition-colors cursor-pointer ${active ? 'bg-[#282828]' : 'hover:bg-[#1a1a1a]'}`}
                    onClick={() => { setView({ name: 'playlist', playlistId: p.id }); setSearchQuery('') }}
                    onContextMenu={(e) => { e.preventDefault(); renamePlaylist(p.id) }}
                  >
                    <div className="w-12 h-12 rounded-md bg-[#282828] flex items-center justify-center shrink-0 overflow-hidden">
                      {cover ? <img src={cover} alt="" className="w-full h-full object-cover" /> : <ListMusic size={20} className="text-[#b3b3b3]" />}
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <div className={`text-sm font-medium truncate ${active ? 'text-[#1DB954]' : 'text-white'}`}>{p.name}</div>
                      <div className="text-xs text-[#b3b3b3] truncate">Плейлист • {p.trackIds.length} треков</div>
                    </div>
                    <button
                      className="opacity-0 group-hover:opacity-100 text-[#b3b3b3] hover:text-white p-1"
                      title="Удалить плейлист"
                      onClick={(e) => { e.stopPropagation(); deletePlaylist(p.id) }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )
              })}

              {playlists.length === 0 && (
                <div className="px-3 py-4 text-xs text-[#8a8a8a]">
                  Создайте свой первый плейлист кнопкой «+».
                </div>
              )}
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 bg-[#121212] rounded-lg overflow-hidden flex flex-col min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto relative">
            <div
              className="absolute inset-x-0 top-0 h-[340px] pointer-events-none"
              style={{ background: `linear-gradient(180deg, ${view.name === 'liked' ? '#5038a0' : gradient.from} 0%, ${gradient.to} 100%)` }}
            />
            <div className="relative">
              <div className="h-16 px-6 flex items-center justify-between sticky top-0 z-20">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2">
                    <button className="w-8 h-8 rounded-full bg-black/40 text-white/80 flex items-center justify-center hover:bg-black/60">
                      <ChevronLeft size={18} />
                    </button>
                    <button className="w-8 h-8 rounded-full bg-black/40 text-white/80 flex items-center justify-center hover:bg-black/60">
                      <ChevronRight size={18} />
                    </button>
                  </div>
                  {view.name === 'search' && (
                    <div className="ml-4 relative w-[360px] max-w-[40vw]">
                      <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#121212]" />
                      <input
                        value={globalSearch}
                        onChange={(e) => setGlobalSearch(e.target.value)}
                        placeholder="Что хотите послушать?"
                        className="w-full h-10 rounded-full bg-white text-black placeholder:text-[#555] pl-10 pr-4 text-sm outline-none"
                      />
                    </div>
                  )}
                </div>
                <div className="text-xs text-[#d0d0d0] bg-black/30 px-3 py-1.5 rounded-full">
                  {tracks.length > 0 ? `${tracks.length} треков в библиотеке` : 'Локальный плеер'}
                </div>
              </div>

              {view.name === 'search' ? (
                <div className="px-6 pb-8 pt-4">
                  {!globalSearch.trim() ? (
                    <>
                      <h1 className="text-3xl font-bold mb-6">Обзор</h1>
                      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
                        {GENRE_CARDS.map((g) => (
                          <button
                            key={g.name}
                            onClick={() => setGlobalSearch(g.query)}
                            className="relative h-[120px] rounded-lg overflow-hidden text-left p-4 font-bold text-xl hover:scale-[1.01] transition-transform"
                            style={{ backgroundColor: g.color }}
                          >
                            <span>{g.name}</span>
                            <div className="absolute -right-3 -bottom-2 w-20 h-20 rotate-[25deg] bg-black/20 rounded-md" />
                          </button>
                        ))}
                      </div>
                      <h2 className="text-2xl font-bold mb-4">Альбомы в вашей библиотеке</h2>
                      {allAlbums.length === 0 ? (
                        <div className="text-[#b3b3b3] bg-[#181818] rounded-lg p-6">
                          Выберите папку с музыкой, чтобы увидеть альбомы и треки.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-5">
                          {allAlbums.slice(0, 10).map((a) => (
                            <button
                              key={`${a.name}-${a.artist}`}
                              onClick={() => setGlobalSearch(a.name)}
                              className="bg-[#181818] hover:bg-[#282828] transition-colors rounded-lg p-4 text-left group"
                            >
                              <div className="aspect-square rounded-md bg-[#333] mb-4 overflow-hidden shadow-lg">
                                {a.cover ? (
                                  <img src={a.cover} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#777]">
                                    <Music2 size={40} />
                                  </div>
                                )}
                              </div>
                              <div className="font-semibold truncate mb-1">{a.name}</div>
                              <div className="text-sm text-[#b3b3b3] truncate">{a.artist}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <h1 className="text-2xl font-bold mb-4">Результаты поиска</h1>
                      {searchAlbums.length > 0 && (
                        <>
                          <h2 className="text-xl font-bold mb-3">Альбомы</h2>
                          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-5 mb-8">
                            {searchAlbums.map((a) => (
                              <button
                                key={`${a.name}-${a.artist}`}
                                onClick={() => { setGlobalSearch(a.name) }}
                                className="bg-[#181818] hover:bg-[#282828] transition-colors rounded-lg p-4 text-left"
                              >
                                <div className="aspect-square rounded-md bg-[#333] mb-4 overflow-hidden">
                                  {a.cover ? <img src={a.cover} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[#777]"><Music2 size={40} /></div>}
                                </div>
                                <div className="font-semibold truncate mb-1">{a.name}</div>
                                <div className="text-sm text-[#b3b3b3] truncate">{a.artist}</div>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      <h2 className="text-xl font-bold mb-3">Треки</h2>
                      {searchResults.length === 0 ? (
                        <div className="text-[#b3b3b3] bg-[#181818] rounded-lg p-6">Ничего не найдено по запросу «{globalSearch}».</div>
                      ) : (
                        <TrackTable
                          tracks={searchResults}
                          currentTrackId={currentTrackId}
                          isPlaying={isPlaying}
                          likedIds={likedIds}
                          onPlay={(id) => playTrack(id, searchResults.map((t) => t.id))}
                          onToggleLike={toggleLike}
                          playlists={playlists}
                          onAddToPlaylist={addToPlaylist}
                          onRemoveFromPlaylist={removeFromPlaylist}
                          activePlaylistId={null}
                          menuTrackId={menuTrackId}
                          setMenuTrackId={setMenuTrackId}
                        />
                      )}
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div className="px-6 pt-6 pb-6 flex items-end gap-6">
                    <div className="w-[220px] h-[220px] shrink-0 rounded-md shadow-2xl overflow-hidden bg-[#282828] flex items-center justify-center">
                      {view.name === 'liked' ? (
                        <div className="w-full h-full bg-gradient-to-br from-[#450af5] to-[#c4efd9] flex items-center justify-center">
                          <Heart size={84} className="text-white fill-white" />
                        </div>
                      ) : headerCover ? (
                        <img src={headerCover} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#333] text-[#777]">
                          <Music2 size={72} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 pb-2">
                      <div className="text-sm font-semibold mb-2">
                        {view.name === 'liked' || view.name === 'playlist' ? 'Плейлист' : 'Коллекция'}
                      </div>
                      <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight mb-5 leading-tight break-words">
                        {viewTitle}
                      </h1>
                      <div className="text-sm text-[#e6e6e6] flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">Spotik</span>
                        <span className="text-[#b3b3b3]">•</span>
                        <span className="text-[#d0d0d0]">{filteredViewTracks.length} треков</span>
                        <span className="text-[#b3b3b3]">•</span>
                        <span className="text-[#d0d0d0]">{formatTotalDuration(totalDuration)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 flex items-center gap-5 bg-black/10">
                    <button
                      onClick={handlePlayView}
                      className="w-14 h-14 rounded-full bg-[#1DB954] hover:scale-105 hover:bg-[#1ed760] transition-transform flex items-center justify-center text-black shadow-lg"
                      title="Воспроизвести"
                    >
                      {isViewPlaying ? <Pause size={26} fill="black" /> : <Play size={26} fill="black" className="ml-1" />}
                    </button>
                    <button
                      onClick={toggleShuffle}
                      className={`transition-colors ${shuffle ? 'text-[#1DB954]' : 'text-[#b3b3b3] hover:text-white'}`}
                      title="Перемешать"
                    >
                      <Shuffle size={28} />
                    </button>
                    {view.name === 'playlist' && (
                      <button
                        onClick={() => renamePlaylist(view.playlistId)}
                        className="text-sm text-[#b3b3b3] hover:text-white underline decoration-transparent hover:decoration-white"
                      >
                        Переименовать
                      </button>
                    )}
                    <div className="ml-auto w-[320px] max-w-[40%]">
                      <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#b3b3b3]" />
                        <input
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Фильтр по названию, артисту, альбому"
                          className="w-full h-9 rounded-md bg-[#2a2a2a] hover:bg-[#333] focus:bg-[#333] text-sm text-white placeholder:text-[#9a9a9a] pl-9 pr-3 outline-none border border-transparent focus:border-[#555]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-6 pb-8">
                    {filteredViewTracks.length === 0 ? (
                      <div className="text-[#b3b3b3] bg-[#181818]/60 rounded-lg p-8 mt-4">
                        {tracks.length === 0 ? (
                          <div>
                            <div className="text-xl font-semibold text-white mb-2">Музыка не найдена</div>
                            <div className="mb-4">Нажмите «Выбрать папку с музыкой» слева и укажите папку с аудиофайлами.</div>
                            <button onClick={handlePickFolder} className="px-4 py-2 rounded-full bg-white text-black font-semibold hover:scale-105 transition-transform">
                              Выбрать папку
                            </button>
                          </div>
                        ) : (
                          <div>Нет треков, подходящих под фильтр.</div>
                        )}
                      </div>
                    ) : (
                      <TrackTable
                        tracks={filteredViewTracks}
                        currentTrackId={currentTrackId}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        onPlay={(id) => playTrack(id, filteredViewTracks.map((t) => t.id))}
                        onToggleLike={toggleLike}
                        playlists={playlists}
                        onAddToPlaylist={addToPlaylist}
                        onRemoveFromPlaylist={removeFromPlaylist}
                        activePlaylistId={view.name === 'playlist' ? view.playlistId : null}
                        menuTrackId={menuTrackId}
                        setMenuTrackId={setMenuTrackId}
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </main>

        {queueOpen && (
          <aside className="w-[320px] min-w-[280px] bg-[#121212] rounded-lg overflow-hidden flex flex-col min-h-0">
            <div className="p-4 flex items-center justify-between border-b border-[#2a2a2a]">
              <div className="font-bold">Очередь</div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (currentTrackId) {
                      setPlayOrder([currentTrackId])
                      setPlayContext([currentTrackId])
                    } else {
                      setPlayOrder([])
                      setPlayContext([])
                    }
                  }}
                  className="text-xs text-[#b3b3b3] hover:text-white px-2 py-1 rounded hover:bg-[#2a2a2a]"
                  title="Очистить очередь"
                >
                  Очистить
                </button>
                <button onClick={() => setQueueOpen(false)} className="text-[#b3b3b3] hover:text-white p-1 rounded hover:bg-[#2a2a2a]">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
              <div>
                <div className="text-sm text-[#b3b3b3] mb-2">Сейчас играет</div>
                {currentTrack ? (
                  <QueueRow track={currentTrack} active onPlay={() => {}} />
                ) : (
                  <div className="text-sm text-[#777]">Ничего не воспроизводится.</div>
                )}
              </div>
              <div>
                <div className="text-sm text-[#b3b3b3] mb-2">Далее</div>
                {(() => {
                  const order = playOrder
                  const idx = currentTrackId ? order.indexOf(currentTrackId) : -1
                  const nextIds = idx >= 0 ? order.slice(idx + 1) : order
                  const nextTracks = nextIds.map((id) => trackMap.get(id)).filter(Boolean) as Track[]
                  if (nextTracks.length === 0) return <div className="text-sm text-[#777]">Очередь пуста.</div>
                  return (
                    <div className="space-y-1">
                      {nextTracks.slice(0, 50).map((t) => (
                        <QueueRow key={t.id} track={t} onPlay={() => playTrack(t.id, playContext)} />
                      ))}
                    </div>
                  )
                })()}
              </div>
            </div>
          </aside>
        )}
      </div>

      <footer className="h-[88px] bg-black px-4 flex items-center justify-between gap-4 border-t border-[#1a1a1a]">
        <div className="w-[30%] min-w-0 flex items-center gap-3">
          <div className="w-14 h-14 rounded bg-[#282828] overflow-hidden shrink-0 flex items-center justify-center">
            {currentTrack?.cover ? (
              <img src={currentTrack.cover} alt="" className="w-full h-full object-cover" />
            ) : (
              <Music2 size={22} className="text-[#777]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm text-white truncate hover:underline cursor-default">
              {currentTrack?.title || 'Трек не выбран'}
            </div>
            <div className="text-xs text-[#b3b3b3] truncate hover:underline cursor-default">
              {currentTrack?.artist || 'Выберите трек для воспроизведения'}
            </div>
          </div>
          <button
            onClick={() => currentTrack && toggleLike(currentTrack.id)}
            className={`ml-2 shrink-0 ${currentTrack && isLiked(currentTrack.id) ? 'text-[#1DB954]' : 'text-[#b3b3b3] hover:text-white'} disabled:opacity-40`}
            disabled={!currentTrack}
            title="Добавить в любимые"
          >
            <Heart size={18} fill={currentTrack && isLiked(currentTrack.id) ? '#1DB954' : 'none'} />
          </button>
        </div>

        <div className="w-[40%] max-w-[720px] flex flex-col items-center gap-2">
          <div className="flex items-center gap-5">
            <button
              onClick={toggleShuffle}
              className={`${shuffle ? 'text-[#1DB954]' : 'text-[#b3b3b3] hover:text-white'} transition-colors`}
              title="Перемешать"
            >
              <Shuffle size={18} />
            </button>
            <button onClick={playPrev} className="text-[#b3b3b3] hover:text-white transition-colors" title="Назад">
              <SkipBack size={20} fill="currentColor" />
            </button>
            <button
              onClick={togglePlayPause}
              className="w-9 h-9 rounded-full bg-white text-black hover:scale-105 transition-transform flex items-center justify-center"
              title="Play/Pause"
            >
              {isPlaying ? <Pause size={18} fill="black" /> : <Play size={18} fill="black" className="ml-0.5" />}
            </button>
            <button onClick={() => playNext(false)} className="text-[#b3b3b3] hover:text-white transition-colors" title="Вперед">
              <SkipForward size={20} fill="currentColor" />
            </button>
            <button
              onClick={cycleRepeat}
              className={`${repeat !== 'off' ? 'text-[#1DB954]' : 'text-[#b3b3b3] hover:text-white'} transition-colors relative`}
              title={`Повтор: ${repeat}`}
            >
              {repeat === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
              {repeat !== 'off' && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954]" />}
            </button>
          </div>
          <div className="w-full flex items-center gap-2 text-[11px] text-[#b3b3b3] progress-wrap">
            <span className="w-10 text-right tabular-nums">{formatTime(currentTime)}</span>
            <div className="flex-1 relative h-4 flex items-center">
              <div className="absolute inset-x-0 h-1 rounded-full bg-[#4d4d4d] overflow-hidden">
                <div
                  className="h-full bg-white rounded-full"
                  style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="slider absolute inset-x-0 w-full opacity-100"
                style={{ background: 'transparent' }}
              />
            </div>
            <span className="w-10 tabular-nums">{formatTime(duration || currentTrack?.duration || 0)}</span>
          </div>
        </div>

        <div className="w-[30%] min-w-0 flex items-center justify-end gap-3">
          <button
            onClick={() => setQueueOpen((v) => !v)}
            className={`${queueOpen ? 'text-[#1DB954]' : 'text-[#b3b3b3] hover:text-white'} transition-colors`}
            title="Очередь"
          >
            <ListMusic size={18} />
          </button>
          <button
            onClick={() => setMuted((m) => !m)}
            className="text-[#b3b3b3] hover:text-white transition-colors"
            title="Mute"
          >
            {muted || volume === 0 ? <VolumeX size={18} /> : volume < 0.5 ? <Volume1 size={18} /> : <Volume2 size={18} />}
          </button>
          <div className="w-28 flex items-center">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value)
                setVolume(v)
                if (v > 0) setMuted(false)
              }}
              className="slider w-full"
              style={{
                background: `linear-gradient(90deg, #ffffff ${(muted ? 0 : volume) * 100}%, #4d4d4d ${(muted ? 0 : volume) * 100}%)`
              }}
            />
          </div>
        </div>
      </footer>

      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        onError={(e) => console.warn('Audio error', e)}
      />
    </div>
  )
}
