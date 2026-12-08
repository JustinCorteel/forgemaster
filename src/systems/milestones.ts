import { MILESTONES } from '../data/milestones'
import type { MilestoneDef } from '../types/game'

export function isMilestoneReached(m: MilestoneDef, totalProduced: number): boolean {
  return totalProduced + 1e-9 >= m.threshold
}

export function getReachedMilestones(totalProduced: number): MilestoneDef[] {
  return MILESTONES.filter((m) => isMilestoneReached(m, totalProduced))
}

export function getNextMilestone(totalProduced: number): MilestoneDef | null {
  return MILESTONES.find((m) => !isMilestoneReached(m, totalProduced)) ?? null
}
