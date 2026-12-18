import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { Response } from 'express'
import { parseSeasonsParam, pickCurrentSeason, sortSeasonsDesc } from '../utils/seasons'

const r = Router()

// Stats aggregate across ALL gangs the user is an approved member of.
// Returns null for MASTER/ADMIN, meaning every gang.
async function visibleGangIds(req: AuthRequest): Promise<string[] | null> {
  const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN'
  if (isMaster) return null
  const memberships = await prisma.gangMember.findMany({
    where: { userId: req.user!.userId, status: 'APPROVED' },
    select: { gangId: true },
  })
  return memberships.map(m => m.gangId)
}

// Seasons that have results, plus the season the leaderboard should open on.
r.get('/seasons', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const gangIds   = await visibleGangIds(req)
    const gangWhere = gangIds ? { id: { in: gangIds } } : {}

    const [events, gangs] = await Promise.all([
      prisma.event.findMany({
        where:    { season: { not: null }, results: { some: {} }, ...(gangIds ? { gangId: { in: gangIds } } : {}) },
        select:   { season: true },
        distinct: ['season'],
      }),
      prisma.gang.findMany({ where: gangWhere, select: { currentSeason: true } }),
    ])

    const seasons       = sortSeasonsDesc(events.map(e => e.season))
    const currentSeason = pickCurrentSeason(gangs.map(g => g.currentSeason), seasons)
    res.json({ seasons: sortSeasonsDesc([...seasons, currentSeason]), currentSeason })
  } catch (e: any) {
    res.status(500).json({ message: e.message })
  }
})

// ?seasons=2025-2026,2026-2027 limits the leaderboard to those seasons; leave it out for all seasons.
r.get('/leaderboard', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const gangIds = await visibleGangIds(req)
    const seasons = parseSeasonsParam(req.query.seasons)

    const eventFilter: Record<string, unknown> = {}
    if (gangIds) eventFilter.gangId = { in: gangIds }
    if (seasons) eventFilter.season = { in: seasons }

    const results = await prisma.result.findMany({
      where:   { userId: { not: null }, ...(Object.keys(eventFilter).length ? { event: eventFilter } : {}) },
      include: { user: { select: { id: true, nickname: true } } },
    })

    const map = new Map<string, { userId: string; nickname: string; netNIS: number; gamesPlayed: number; wins: number }>()

    for (const r of results) {
      if (!r.userId || !r.user) continue
      const existing = map.get(r.userId)
      if (existing) {
        existing.netNIS      += r.netNIS
        existing.gamesPlayed += 1
        if (r.netNIS > 0) existing.wins += 1
      } else {
        map.set(r.userId, {
          userId:      r.userId,
          nickname:    r.user.nickname,
          netNIS:      r.netNIS,
          gamesPlayed: 1,
          wins:        r.netNIS > 0 ? 1 : 0,
        })
      }
    }

    const leaderboard = Array.from(map.values())
      .map(p => ({ ...p, winRate: p.gamesPlayed > 0 ? (p.wins / p.gamesPlayed) * 100 : 0 }))
      .sort((a, b) => b.netNIS - a.netNIS)

    res.json(leaderboard)
  } catch (e: any) {
    res.status(500).json({ message: e.message })
  }
})

export default r
