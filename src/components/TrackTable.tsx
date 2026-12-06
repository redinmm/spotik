import React from 'react'
import { Heart, Music2, Play, Plus, Trash2 } from 'lucide-react'
import type { Playlist, Track } from '../types'

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

type Props = {
  tracks: Track[]
  currentTrackId: string | null
  isPlaying: boolean
  likedIds: string[]
  onPlay: (trackId: string) => void
  onToggleLike: (trackId: string) => void
  playlists: Playlist[]
  onAddToPlaylist: (playlistId: string, trackId: string) => void
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void
  activePlaylistId: string | null
  menuTrackId: string | null
  setMenuTrackId: (id: string | null) => void
}

export function TrackTable({
  tracks,
  currentTrackId,
  isPlaying,
  likedIds,
  onPlay,
  onToggleLike,
  playlists,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  activePlaylistId,
  menuTrackId,
  setMenuTrackId
}: Props) {
  const isLiked = (id: string) => likedIds.includes(id)

  return (
    <div className="mt-2">
      <div className="grid grid-cols-[40px_minmax(0,1.8fr)_minmax(0,1fr)_90px_70px] gap-4 px-4 py-2 border-b border-[#2a2a2a] text-sm text-[#b3b3b3] sticky top-0 bg-[#121212]/95 backdrop-blur z-10">
        <div className="text-center">#</div>
        <div>Название</div>
        <div>Альбом</div>
        <div className="text-center">Лайк</div>
        <div className="flex justify-end pr-2"><ClockIcon /></div>
      </div>
      <div className="mt-2">
        {tracks.map((t, index) => {
          const active = t.id === currentTrackId
          const playing = active && isPlaying
          const liked = isLiked(t.id)
          const menuOpen = menuTrackId === t.id
          return (
            <div
              key={t.id}
              className={`group grid grid-cols-[40px_minmax(0,1.8fr)_minmax(0,1fr)_90px_70px] gap-4 px-4 py-2 rounded-md items-center hover:bg-[#2a2a2a] ${active ? 'bg-[#2a2a2a]/60' : ''}`}
              onDoubleClick={() => onPlay(t.id)}
            >
              <div className="flex items-center justify-center text-sm text-[#b3b3b3]">
                {playing ? (
                  <div className="flex items-end gap-[2px] h-4" title="Сейчас играет">
                    <span className="eq-bar" />
                    <span className="eq-bar" />
                    <span className="eq-bar" />
                  </div>
                ) : (
                  <>
                    <span className={`group-hover:hidden ${active ? 'text-[#1DB954]' : ''}`}>{index + 1}</span>
                    <button
                      className="hidden group-hover:flex text-white items-center justify-center"
                      onClick={() => onPlay(t.id)}
                      title="Воспроизвести"
                    >
                      <Play size={16} fill="white" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded bg-[#333] overflow-hidden shrink-0 flex items-center justify-center">
                  {t.cover ? <img src={t.cover} alt="" className="w-full h-full object-cover" /> : <Music2 size={16} className="text-[#777]" />}
                </div>
                <div className="min-w-0">
                  <div className={`truncate text-sm font-medium ${active ? 'text-[#1DB954]' : 'text-white'}`}>{t.title}</div>
                  <div className="truncate text-sm text-[#b3b3b3] group-hover:text-white">{t.artist}</div>
                </div>
              </div>

              <div className="truncate text-sm text-[#b3b3b3] group-hover:text-white">{t.album}</div>

              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={(e) => { e.stopPropagation(); onToggleLike(t.id) }}
                  className={`${liked ? 'text-[#1DB954] opacity-100' : 'text-[#b3b3b3] opacity-0 group-hover:opacity-100 hover:text-white'} transition-all`}
                  title={liked ? 'Убрать из любимых' : 'Добавить в любимые'}
                >
                  <Heart size={16} fill={liked ? '#1DB954' : 'none'} />
                </button>
                <div className="relative">
                  <button
                    onClick={(e) => { e.stopPropagation(); setMenuTrackId(menuOpen ? null : t.id) }}
                    className="text-[#b3b3b3] opacity-0 group-hover:opacity-100 hover:text-white transition-all p-1"
                    title="Действия"
                  >
                    <Plus size={16} />
                  </button>
                  {menuOpen && (
                    <div
                      className="absolute right-0 top-7 z-30 w-56 bg-[#282828] rounded-md shadow-2xl border border-[#3a3a3a] py-1 text-sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-3 py-2 text-[#b3b3b3] text-xs border-b border-[#3a3a3a]">Добавить в плейлист</div>
                      {playlists.length === 0 && (
                        <div className="px-3 py-2 text-[#888]">Нет плейлистов</div>
                      )}
                      {playlists.map((p) => {
                        const inList = p.trackIds.includes(t.id)
                        return (
                          <button
                            key={p.id}
                            className="w-full text-left px-3 py-2 hover:bg-[#3a3a3a] text-white flex items-center justify-between gap-2"
                            onClick={() => {
                              if (inList) onRemoveFromPlaylist(p.id, t.id)
                              else onAddToPlaylist(p.id, t.id)
                              setMenuTrackId(null)
                            }}
                          >
                            <span className="truncate">{p.name}</span>
                            <span className="text-xs text-[#b3b3b3]">{inList ? 'Убрать' : 'Добавить'}</span>
                          </button>
                        )
                      })}
                      {activePlaylistId && (
                        <>
                          <div className="border-t border-[#3a3a3a] my-1" />
                          <button
                            className="w-full text-left px-3 py-2 hover:bg-[#3a3a3a] text-red-300 flex items-center gap-2"
                            onClick={() => { onRemoveFromPlaylist(activePlaylistId, t.id); setMenuTrackId(null) }}
                          >
                            <Trash2 size={14} />
                            <span>Удалить из плейлиста</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-sm text-[#b3b3b3] text-right pr-2 tabular-nums">{formatTime(t.duration)}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}
