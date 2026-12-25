import type { Preferences } from './preferences'
export type Tab = 'parts' | 'garage' | 'history' | 'expenses' | 'profile'
export type Mode = 'edit' | 'choose' | 'add' | 'photo' | 'update'
export interface Profile {
  settings: Preferences
  firstName: string
  lastName: string | null
  username: string | null
  photoUrl: string | null
  createdAt: string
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
export interface Inventory {
  cars: Vehicle[]
  archived: Vehicle[]
}
export type GarageAction = 'primary' | 'archive' | 'restore'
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

export interface ServiceCategory {
  id: number
  code: string
  name: string
  icon: string | null
  sortOrder: number
}

export interface ServiceCursor {
  id: number
  serviceDate: string
}

export interface ServicePart {
  id: number
  name: string
  quantityMilli: number
  unit: string
  listName: string
}
export interface PurchasedPart extends ServicePart {
  price: number | null
  currency: string
  listId: number
}
export interface ServiceInput {
  vehicleId: number
  categoryId: number
  title: string
  mileage: number
  serviceDate: string
  previousRecordId?: number | null
  partsCost?: number | null
  laborCost?: number | null
  currency?: string | null
  notes?: string | null
  intervalKm?: number | null
  intervalMonths?: number | null
}

export interface ServiceRecord extends Required<ServiceInput> {
  purchasedParts: ServicePart[]
  id: number
  createdAt: number
  updatedAt: number
}

export interface ServiceInterval {
  id: number
  title: string
  category: string
  mileage: number
  intervalKm: number
}
