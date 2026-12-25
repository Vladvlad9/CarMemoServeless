import { db } from 'sdk';
import { serviceCategories } from '../schema.js'

const categories = [
  {
    code: 'fluids',
    name: 'Масла и технические жидкости',
    icon: 'oil-can',
    sortOrder: 1,
  },
  {
    code: 'filters',
    name: 'Фильтры',
    icon: 'filter',
    sortOrder: 2,
  },
  {
    code: 'engine',
    name: 'Двигатель',
    icon: 'engine',
    sortOrder: 3,
  },
  {
    code: 'brakes',
    name: 'Тормозная система',
    icon: 'disc',
    sortOrder: 4,
  },
  {
    code: 'suspension',
    name: 'Подвеска и рулевое управление',
    icon: 'wrench',
    sortOrder: 5,
  },
  {
    code: 'tires',
    name: 'Колёса и шины',
    icon: 'circle',
    sortOrder: 6,
  },
  {
    code: 'electrical',
    name: 'Электрика',
    icon: 'battery',
    sortOrder: 7,
  },
  {
    code: 'climate',
    name: 'Климатическая система',
    icon: 'snowflake',
    sortOrder: 8,
  },
  {
    code: 'transmission',
    name: 'Трансмиссия',
    icon: 'settings',
    sortOrder: 9,
  },
  {
    code: 'other',
    name: 'Прочее',
    icon: 'package',
    sortOrder: 10,
  },
];

export default async function seedServiceCategories() {
  const result = await db
    .insert(serviceCategories)
    .values(categories)
    .onConflictDoNothing({
      target: serviceCategories.code,
    })
    .run();

  return {
    inserted: result.rowsAffected,
    total: await db.$count(serviceCategories),
  };
}