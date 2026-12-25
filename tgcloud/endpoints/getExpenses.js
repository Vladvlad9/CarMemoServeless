import { db } from 'sdk';
import { sql } from 'sdk/db';
import { validDate, validId } from '../lib/serviceRecords.js';
import { check, expenseScope, toExpense } from '../lib/expenses.js';

export default async function getExpenses(input, ctx) {
  const scope = expenseScope(input, ctx);
  const { before } = input;
  check(
    before == null || (validDate(before.expenseDate) && validId(before.id)),
    'Проверьте страницу расходов',
  );
  const rows = await db.all(sql`SELECT e.* ${scope}
 AND (${before?.id ?? null} IS NULL OR (e.expense_date,e.id)<(${before?.expenseDate ?? null},${before?.id ?? null}))
 ORDER BY e.expense_date DESC,e.id DESC LIMIT 21`);
  const expenses = rows.slice(0, 20).map(toExpense);
  const last = expenses[19];
  return {
    expenses,
    next:
      rows.length > 20 ? { expenseDate: last.expenseDate, id: last.id } : null,
  };
}
