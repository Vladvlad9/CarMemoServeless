import { db } from 'sdk';
import { expenseCategories } from '../schema.js';

const categories = [
  ['fuel', 'Топливо', 'fuel'],
  ['service', 'Обслуживание и ремонт', 'wrench'],
  ['parts', 'Запчасти', 'settings'],
  ['insurance', 'Страховка', 'shield'],
  ['car_wash', 'Мойка и уход', 'droplets'],
  ['parking', 'Парковка', 'square-parking'],
  ['tires', 'Шины и шиномонтаж', 'circle'],
  ['fines', 'Штрафы', 'siren'],
  ['taxes', 'Налоги и техосмотр', 'file-text'],
  ['other', 'Прочее', 'package'],
].map(([code, name, icon], index) => ({ code, name, icon, sortOrder: index + 1 }));

export default async function seedExpenseCategories() {
  const result = await db
    .insert(expenseCategories)
    .values(categories)
    .onConflictDoNothing({ target: expenseCategories.code })
    .run();

  const rows = await db.select().from(expenseCategories).orderBy(expenseCategories.sortOrder).all();
  return { inserted: result.rowsAffected, total: rows.length, rows };
}
