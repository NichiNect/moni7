import { STORES } from '@/config/database.config'

export interface GoalContributionItem {
  id: string
  amount: number
  date: number
  note?: string
}

export interface GoalMilestoneItem {
  percentage: number
  label: string
  reached: boolean
  amount: number
}

export interface GoalTimelineEvent {
  title: string
  date: number
  type: 'created' | 'first_contribution' | 'latest_contribution' | 'completed'
  description: string
  icon: string
}

export interface GoalStatisticsInfo {
  totalTarget: number
  totalContributed: number
  contributionCount: number
  averageContribution: number
  largestContribution: number
  remainingAmount: number
  percentage: number
  isCompleted: boolean
  daysRemaining: number | null
}

export type GoalSortOption =
  | 'newest'
  | 'oldest'
  | 'highest_progress'
  | 'lowest_progress'
  | 'nearest_deadline'

export type GoalFilterStatus =
  | 'all'
  | 'active'
  | 'completed'
  | 'has_deadline'
  | 'no_deadline'

export interface GoalFilterOptions {
  status?: GoalFilterStatus
  sortBy?: GoalSortOption
  search?: string
}

export interface GoalInterface {
  id?: number
  user_id: number
  title: string
  target_amount: number
  current_amount: number
  target_date?: number
  completed: boolean
  icon?: string
  color?: string
  contributions?: GoalContributionItem[]
  created_at: number
  updated_at: number
}

export const GOAL_STORE_META = {
  storeName: STORES.GOALS,
  keyPath: 'id',
  autoIncrement: true,
  indexes: [
    { name: 'user_id', keyPath: 'user_id', options: { unique: false } }
  ]
} as const

export const DEFAULT_GOAL_VALUES: Omit<GoalInterface, 'id' | 'user_id' | 'created_at' | 'updated_at'> = {
  title: '',
  target_amount: 0,
  current_amount: 0,
  target_date: undefined,
  completed: false,
  icon: 'fa-piggy-bank',
  color: '#3b82f6',
  contributions: []
}


