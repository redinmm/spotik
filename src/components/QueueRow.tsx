import React from 'react'
import { Music2 } from 'lucide-react'
import type { Track } from '../types'

export function QueueRow({ track, active = false, onPlay }: { track: Track; active?: boolean; onPlay: () => void }) {
  return (
    <button
      onClick={onPlay}
      className={`w-full flex items-center gap-3 p-2 rounded-md text-left hover:bg-[#2a2a2a] ${active ? 'bg-[#2a2a2a]' : ''}`}
    >
      <div className="w-10 h-10 rounded bg-[#333] overflow-hidden shrink-0 flex items-center justify-center">
        {track.cover ? <img src={track.cover} alt="" className="w-full h-full object-cover" /> : <Music2 size={16} className="text-[#777]" />}
      </div>
      <div className="min-w-0">
        <div className={`text-sm truncate ${active ? 'text-[#1DB954]' : 'text-white'}`}>{track.title}</div>
        <div className="text-xs text-[#b3b3b3] truncate">{track.artist}</div>
      </div>
    </button>
  )
}
