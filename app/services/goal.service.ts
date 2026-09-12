import { STORES } from '@/config/database.config'
import type {
  GoalInterface,
  GoalContributionItem,
  GoalMilestoneItem,
  GoalTimelineEvent,
  GoalStatisticsInfo,
  GoalFilterOptions
} from '@/models/goal.model'
import { DEFAULT_GOAL_VALUES } from '@/models/goal.model'
import {
  addToStore,
  updateInStore,
  deleteFromStore,
  getByIdFromStore,
  getAllFromStore
} from '@/helpers/indexed-db.helper'
import moment from 'moment'

export interface GoalProgressInfo {
  percentage: number
  remaining: number
  isCompleted: boolean
  daysRemaining: number | null
}

/**
 * Calculates goal progress metrics (percentage, remaining amount, completion status, days remaining).
 */
export function calculateGoalProgress(goal: GoalInterface): GoalProgressInfo {
  const target = Math.max(1, goal.target_amount)
  const current = Math.max(0, goal.current_amount)
  const remaining = Math.max(0, target - current)
  const percentage = Math.min(100, Math.round((current / target) * 100))
  const isCompleted = goal.completed || current >= target

  let daysRemaining: number | null = null
  if (goal.target_date) {
    const diff = moment(goal.target_date).diff(moment(), 'days')
    daysRemaining = Math.max(0, diff)
  }

  return {
    percentage,
    remaining,
    isCompleted,
    daysRemaining
  }
}

/**
 * Calculates milestone achievements (25%, 50%, 75%, 100%) dynamically.
 * Never stored in IndexedDB.
 */
export function calculateGoalMilestones(goal: GoalInterface): GoalMilestoneItem[] {
  const target = Math.max(1, goal.target_amount)
  const current = Math.max(0, goal.current_amount)
  const percentage = Math.min(100, (current / target) * 100)

  const steps = [25, 50, 75, 100]
  return steps.map((pct) => {
    const requiredAmount = Math.round((target * pct) / 100)
    return {
      percentage: pct,
      label: `${pct}%`,
      reached: percentage >= pct || (pct === 100 && goal.completed),
      amount: requiredAmount
    }
  })
}

/**
 * Calculates goal statistics (contributions summary, averages, and remaining metrics).
 */
export function calculateGoalStatistics(goal: GoalInterface): GoalStatisticsInfo {
  const progress = calculateGoalProgress(goal)
  const contributions = goal.contributions || []

  const totalContributed = contributions.reduce((sum, item) => sum + item.amount, 0)
  const contributionCount = contributions.length
  const averageContribution = contributionCount > 0 ? Math.round(totalContributed / contributionCount) : 0
  const largestContribution = contributions.length > 0
    ? Math.max(...contributions.map((c) => c.amount))
    : 0

  return {
    totalTarget: goal.target_amount,
    totalContributed: goal.current_amount,
    contributionCount,
    averageContribution,
    largestContribution,
    remainingAmount: progress.remaining,
    percentage: progress.percentage,
    isCompleted: progress.isCompleted,
    daysRemaining: progress.daysRemaining
  }
}

/**
 * Derives dynamic timeline events for a goal (Created, First Contribution, Latest, Completed).
 */
export function getGoalTimeline(goal: GoalInterface): GoalTimelineEvent[] {
  const events: GoalTimelineEvent[] = []

  // 1. Created Event
  events.push({
    title: 'Target Dibuat',
    date: goal.created_at,
    type: 'created',
    description: `Target dibuat dengan sasaran Rp${goal.target_amount.toLocaleString('id-ID')}`,
    icon: 'fa-flag-checkered'
  })

  const contributions = [...(goal.contributions || [])].sort((a, b) => a.date - b.date)

  // 2. First Contribution Event
  if (contributions.length > 0) {
    const first = contributions[0]
    if (first) {
      events.push({
        title: 'Setoran Pertama',
        date: first.date,
        type: 'first_contribution',
        description: `Menabung Rp${first.amount.toLocaleString('id-ID')}${first.note ? ` - "${first.note}"` : ''}`,
        icon: 'fa-piggy-bank'
      })
    }
  }

  // 3. Latest Contribution Event (if more than 1)
  if (contributions.length > 1) {
    const latest = contributions[contributions.length - 1]
    if (latest) {
      events.push({
        title: 'Setoran Terakhir',
        date: latest.date,
        type: 'latest_contribution',
        description: `Menabung Rp${latest.amount.toLocaleString('id-ID')}${latest.note ? ` - "${latest.note}"` : ''}`,
        icon: 'fa-coins'
      })
    }
  }

  // 4. Completed Event
  const isFinished = goal.completed || goal.current_amount >= goal.target_amount
  if (isFinished) {
    events.push({
      title: 'Target Tercapai 🎉',
      date: goal.updated_at || goal.created_at,
      type: 'completed',
      description: `Selamat! Total tabungan Rp${goal.target_amount.toLocaleString('id-ID')} telah terpenuhi!`,
      icon: 'fa-trophy'
    })
  }

  // Newest event first for display
  return events.sort((a, b) => b.date - a.date)
}

/**
 * Validates goal fields before creation or update.
 */
export function validateGoalData(data: {
  title?: string
  target_amount?: number
}) {
  if (data.title !== undefined) {
    const trimmed = data.title.trim()
    if (!trimmed) {
      throw new Error('Nama target tidak boleh kosong')
    }
    if (trimmed.length > 100) {
      throw new Error('Nama target maksimal 100 karakter')
    }
  }

  if (data.target_amount !== undefined && data.target_amount <= 0) {
    throw new Error('Jumlah target harus lebih besar dari 0')
  }
}

/**
 * Creates a financial target goal.
 */
export async function createGoal(
  data: Omit<GoalInterface, 'id' | 'created_at' | 'updated_at'>
): Promise<GoalInterface> {
  validateGoalData({
    title: data.title,
    target_amount: data.target_amount
  })

  const trimmedTitle = data.title.trim()
  const targetAmount = Math.round(data.target_amount)
  const currentAmount = Math.max(0, Math.round(data.current_amount || 0))
  const now = Date.now()

  const initialContributions: GoalContributionItem[] = []
  if (currentAmount > 0) {
    initialContributions.push({
      id: `contrib_${now}_${Math.random().toString(36).slice(2, 7)}`,
      amount: currentAmount,
      date: now,
      note: 'Saldo Awal Target'
    })
  }

  const goalData: Omit<GoalInterface, 'id'> = {
    ...DEFAULT_GOAL_VALUES,
    ...data,
    title: trimmedTitle,
    target_amount: targetAmount,
    current_amount: currentAmount,
    target_date: data.target_date,
    completed: currentAmount >= targetAmount,
    icon: data.icon || DEFAULT_GOAL_VALUES.icon,
    color: data.color || DEFAULT_GOAL_VALUES.color,
    contributions: data.contributions || initialContributions,
    created_at: now,
    updated_at: now
  }

  const id = await addToStore<Omit<GoalInterface, 'id'>>(STORES.GOALS, goalData)
  return { id, ...goalData }
}

/**
 * Updates an existing goal.
 */
export async function updateGoal(
  id: number,
  data: Partial<Omit<GoalInterface, 'id' | 'user_id' | 'created_at'>>
): Promise<GoalInterface> {
  const existing = await findGoalById(id)
  if (!existing) {
    throw new Error(`Target/Goal dengan ID ${id} tidak ditemukan`)
  }

  validateGoalData({
    title: data.title,
    target_amount: data.target_amount
  })

  const updatedTitle = data.title !== undefined ? data.title.trim() : existing.title
  const updatedTargetAmount = data.target_amount !== undefined ? Math.round(data.target_amount) : existing.target_amount
  const updatedCurrentAmount = data.current_amount !== undefined ? Math.max(0, Math.round(data.current_amount)) : existing.current_amount
  const isCompleted = data.completed !== undefined ? data.completed : updatedCurrentAmount >= updatedTargetAmount

  const updatedGoal: GoalInterface = {
    ...existing,
    ...data,
    title: updatedTitle,
    target_amount: updatedTargetAmount,
    current_amount: updatedCurrentAmount,
    target_date: data.target_date !== undefined ? data.target_date : existing.target_date,
    icon: data.icon !== undefined ? data.icon : existing.icon,
    color: data.color !== undefined ? data.color : existing.color,
    contributions: data.contributions !== undefined ? data.contributions : (existing.contributions || []),
    completed: isCompleted,
    updated_at: Date.now()
  }

  await updateInStore<GoalInterface>(STORES.GOALS, updatedGoal)
  return updatedGoal
}

/**
 * Deletes a goal by ID.
 */
export async function deleteGoal(id: number): Promise<void> {
  const existing = await findGoalById(id)
  if (!existing) {
    throw new Error(`Target/Goal dengan ID ${id} tidak ditemukan`)
  }
  await deleteFromStore(STORES.GOALS, id)
}

/**
 * Finds a goal by ID.
 */
export async function findGoalById(id: number): Promise<GoalInterface | null> {
  return await getByIdFromStore<GoalInterface>(STORES.GOALS, id)
}

/**
 * Gets goals belonging to a user, supporting comprehensive search, filter status, and sorting.
 */
export async function getGoals(
  userId: number,
  options: GoalFilterOptions | string = {}
): Promise<GoalInterface[]> {
  // Normalize options if string is passed (legacy backward compatibility)
  const filterOpts: GoalFilterOptions = typeof options === 'string'
    ? { search: options }
    : options

  const range = IDBKeyRange.only(userId)
  let goals = await getAllFromStore<GoalInterface>(STORES.GOALS, 'user_id', range)

  // 1. Search Filter (by title and notes/description)
  if (filterOpts.search && filterOpts.search.trim()) {
    const q = filterOpts.search.trim().toLowerCase()
    goals = goals.filter((g) => {
      const matchTitle = g.title.toLowerCase().includes(q)
      const matchContributionNote = g.contributions?.some((c) => c.note?.toLowerCase().includes(q))
      return matchTitle || Boolean(matchContributionNote)
    })
  }

  // 2. Status & Deadline Filter
  if (filterOpts.status && filterOpts.status !== 'all') {
    switch (filterOpts.status) {
      case 'active':
        goals = goals.filter((g) => !g.completed && g.current_amount < g.target_amount)
        break
      case 'completed':
        goals = goals.filter((g) => g.completed || g.current_amount >= g.target_amount)
        break
      case 'has_deadline':
        goals = goals.filter((g) => Boolean(g.target_date))
        break
      case 'no_deadline':
        goals = goals.filter((g) => !g.target_date)
        break
    }
  }

  // 3. Sorting
  const sortBy = filterOpts.sortBy || 'newest'
  return goals.sort((a, b) => {
    const progressA = calculateGoalProgress(a)
    const progressB = calculateGoalProgress(b)

    switch (sortBy) {
      case 'newest':
        return b.created_at - a.created_at
      case 'oldest':
        return a.created_at - b.created_at
      case 'highest_progress':
        return progressB.percentage - progressA.percentage
      case 'lowest_progress':
        return progressA.percentage - progressB.percentage
      case 'nearest_deadline': {
        // Active goals with deadline first, nearest first
        if (a.target_date && b.target_date) {
          return a.target_date - b.target_date
        }
        if (a.target_date && !b.target_date) return -1
        if (!a.target_date && b.target_date) return 1
        return b.created_at - a.created_at
      }
      default:
        return b.created_at - a.created_at
    }
  })
}

/**
 * Adds a contribution to a goal's current progress and stores it in the contribution history.
 * Validates that contribution amount > 0 and does not exceed remaining target amount.
 */
export async function addGoalContribution(
  goalId: number,
  amount: number,
  note?: string
): Promise<GoalInterface> {
  const goal = await findGoalById(goalId)
  if (!goal) {
    throw new Error(`Target/Goal dengan ID ${goalId} tidak ditemukan`)
  }

  if (amount <= 0) {
    throw new Error('Jumlah kontribusi harus lebih besar dari 0')
  }

  const { remaining } = calculateGoalProgress(goal)
  if (remaining > 0 && amount > remaining) {
    throw new Error(`Jumlah kontribusi (Rp${amount.toLocaleString('id-ID')}) melebihi sisa target (Rp${remaining.toLocaleString('id-ID')})`)
  }

  const newCurrentAmount = goal.current_amount + Math.round(amount)
  const isNowCompleted = newCurrentAmount >= goal.target_amount
  const now = Date.now()

  const newContributionItem: GoalContributionItem = {
    id: `contrib_${now}_${Math.random().toString(36).slice(2, 7)}`,
    amount: Math.round(amount),
    date: now,
    note: note ? note.trim() : ''
  }

  const existingContributions = goal.contributions || []
  const updatedContributions = [newContributionItem, ...existingContributions]

  return await updateGoal(goalId, {
    current_amount: newCurrentAmount,
    completed: isNowCompleted,
    contributions: updatedContributions
  })
}

/**
 * Directly marks a goal as completed by setting current_amount = target_amount.
 * Records a full payment completion entry into the contributions history.
 */
export async function completeGoal(goalId: number): Promise<GoalInterface> {
  const goal = await findGoalById(goalId)
  if (!goal) {
    throw new Error(`Target/Goal dengan ID ${goalId} tidak ditemukan`)
  }

  const difference = Math.max(0, goal.target_amount - goal.current_amount)
  const now = Date.now()
  const existingContributions = goal.contributions || []

  let updatedContributions = [...existingContributions]
  if (difference > 0) {
    updatedContributions = [
      {
        id: `contrib_${now}_${Math.random().toString(36).slice(2, 7)}`,
        amount: difference,
        date: now,
        note: 'Pelunasan Penuh Target (100%)'
      },
      ...existingContributions
    ]
  }

  return await updateGoal(goalId, {
    current_amount: goal.target_amount,
    completed: true,
    contributions: updatedContributions
  })
}
