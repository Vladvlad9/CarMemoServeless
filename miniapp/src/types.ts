export type Tab = 'garage' | 'history' | 'expenses' | 'profile'
export type Mode = 'choose' | 'add' | 'photo' | 'update'
export interface Profile {
  firstName: string
  isAdmin: boolean
}
export interface VehicleInput {
  brand: string
  model: string
  year: number
  mileage: number
}
export interface Vehicle extends VehicleInput {
  id: number
}
export interface Credit {
  page: number
  author: string
  license: string
  url: string
}
export interface Photo {
  data: string | null
  credit: Credit | null
}
export interface Cursor {
  time: number
  id: number
}
export interface Reading extends Cursor {
  source: 'initial' | 'manual' | 'service' | 'bot'
  mileage: number
  delta: number | null
}
export interface User {
  telegramId: number
  firstName: string
  lastName: string | null
  username: string | null
  createdAt: string
}
export interface UserPage {
  total: number
  pages: number
  rows: User[]
}
