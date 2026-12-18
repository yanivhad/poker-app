import { useEffect, useState } from 'react'
import api from '../api/axios'
import { useAuthStore } from '../store/auth.store'
import Spinner from '../components/ui/Spinner'
import Toast from '../components/ui/Toast'
import { useToast } from '../hooks/useToast'

export default function StatsPage() {
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [loading, setLoading]         = useState(true)
  const [seasons, setSeasons]         = useState<string[]>([])
  // Seasons picked in the filter. Empty means all seasons; null until the seasons have loaded.
  const [selected, setSelected]       = useState<string[] | null>(null)
  const user = useAuthStore(s => s.user)
const { toast, hideToast } = useToast()

  useEffect(() => {
    api.get('/stats/seasons')
      .then(r => {
        setSeasons(r.data.seasons ?? [])
        setSelected(r.data.currentSeason ? [r.data.currentSeason] : [])
      })
      .catch(() => setSelected([]))
  }, [])

  useEffect(() => {
    if (selected === null) return
    const params = selected.length > 0 ? { seasons: selected.join(',') } : {}
    api.get('/stats/leaderboard', { params })
      .then(r => setLeaderboard(r.data))
      .catch(() => setLeaderboard([]))
      .finally(() => setLoading(false))
  }, [selected])

  const pick = (next: string[]) => { setLoading(true); setSelected(next) }
  const toggleSeason = (s: string) => {
    const current = selected ?? []
    pick(current.includes(s) ? current.filter(x => x !== s) : [...current, s])
  }

  const chip = (active: boolean) => ({
    padding: '0.25rem 0.75rem', borderRadius: 99, fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer',
    border: `1px solid ${active ? '#16a34a' : '#4b5563'}`,
    background: active ? '#16a34a' : 'transparent',
    color: active ? 'white' : '#9ca3af',
  })

  const allSelected = selected !== null && selected.length === 0

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <h1 style={{ color: '#16a34a', fontWeight: 'bold', fontSize: '1.25rem', marginBottom: '1rem' }}>
        📊 Leaderboard
      </h1>

      {seasons.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: '1rem' }}>
          <button onClick={() => pick([])} style={chip(allSelected)}>All seasons</button>
          {seasons.map(s => (
            <button key={s} onClick={() => toggleSeason(s)} style={chip(!!selected?.includes(s))}>
              {selected?.includes(s) ? '✓ ' : ''}Season {s}
            </button>
          ))}
        </div>
      )}

      {loading ? <Spinner /> : leaderboard.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', color: '#9ca3af' }}>
          <p>{allSelected ? 'No results yet. Play some games first! 🃏' : 'No results in the selected season yet. 🃏'}</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#0f172a', borderBottom: '1px solid #374151' }}>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left', color: '#9ca3af', fontSize: '0.75rem' }}>#</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left', color: '#9ca3af', fontSize: '0.75rem' }}>PLAYER</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#9ca3af', fontSize: '0.75rem' }}>GAMES</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#9ca3af', fontSize: '0.75rem' }}>NET (₪)</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#9ca3af', fontSize: '0.75rem' }}>WIN %</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((p: any, i: number) => (
                <tr key={p.userId} style={{ borderBottom: '1px solid #1f2937', background: p.userId === user?.id ? '#16a34a11' : 'transparent' }}>
                  <td style={{ padding: '0.75rem 1rem', color: '#6b7280', fontWeight: 700 }}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
                  </td>
                  <td style={{ padding: '0.75rem 1rem', color: p.userId === user?.id ? '#16a34a' : 'white', fontWeight: p.userId === user?.id ? 600 : 400 }}>
                    {p.nickname}
                  </td>
                  <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#9ca3af' }}>{p.gamesPlayed}</td>
                  <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600, color: p.netNIS >= 0 ? '#16a34a' : '#ef4444' }}>
                    {p.netNIS >= 0 ? '+' : ''}{p.netNIS.toFixed(0)}₪
                  </td>
                  <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#9ca3af' }}>
                    {p.winRate.toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
            {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}

    </div>
  )
}