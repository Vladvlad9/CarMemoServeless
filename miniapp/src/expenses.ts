import { call } from './api'
export const currencies = ['BYN', 'EUR', 'USD'] as const
type Currency = (typeof currencies)[number]
export interface Category {
  id: number
  name: string
}
export interface ExpenseInput {
  vehicleId: number
  categoryId: number
  amount: number
  currency: Currency
  expenseDate: string
  mileage: number | null
  notes: string | null
}
export interface Expense extends ExpenseInput {
  serviceRecordId: number | null
  sparePartId: number | null
  id: number
}
export type Cursor = Pick<Expense, 'expenseDate' | 'id'>
export interface Filter {
  vehicleId: number
  categoryId?: number
  currency?: Currency
  from?: string
  to?: string
}
interface Total {
  currency: Currency
  total: number
  count: number
}
export interface Summary {
  totals: Total[]
  byCategory: (Total & { categoryId: number })[]
  byMonth: (Total & { month: string })[]
}
export const expensesApi = {
  categories: () =>
    call<{ categories: Category[] }>('getExpenseCategories', {}),
  create: (input: ExpenseInput) =>
    call<{ expense: Expense }>('createExpense', input),
  remove: ({ id, vehicleId }: Expense) =>
    call<{ id: number }>('deleteExpense', { id, vehicleId }),
  list: (filter: Filter, before: Cursor | null = null) =>
    call<{ expenses: Expense[]; next: Cursor | null }>('getExpenses', {
      ...filter,
      before,
    }),
  summary: (filter: Filter) => call<Summary>('getExpenseSummary', filter),
}
export function localDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}
export function money(value: number, currency: string) {
  return (
    (value / 100).toLocaleString('ru-RU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) +
    ' ' +
    currency
  )
}
