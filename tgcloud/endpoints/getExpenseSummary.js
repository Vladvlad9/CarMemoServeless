import { db } from 'sdk';
import { sql } from 'sdk/db';
import { expenseScope, check } from '../lib/expenses.js';

export default async function getExpenseSummary(input, ctx) {
  const scope = expenseScope(input, ctx);
  const rows = await db.all(sql`WITH filtered AS (
   SELECT e.currency,e.amount,e.category_id,substr(e.expense_date,1,7) AS month ${scope}
 )
 SELECT currency,NULL AS categoryId,NULL AS month,count(*) AS count,sum(amount) AS total FROM filtered GROUP BY currency
 UNION ALL
 SELECT currency,category_id,NULL,count(*),sum(amount) FROM filtered GROUP BY currency,category_id
 UNION ALL
 SELECT currency,NULL,month,count(*),sum(amount) FROM filtered GROUP BY currency,month
 ORDER BY currency,month,categoryId`);
  const totals = [],
    byCategory = [],
    byMonth = [];
  for (const { currency, categoryId, month, count, total } of rows) {
    check(
      Number.isSafeInteger(total),
      'Слишком большая сумма. Выберите меньший период.',
    );
    const item = { currency, count, total };
    if (month) byMonth.push({ ...item, month });
    else if (categoryId) byCategory.push({ ...item, categoryId });
    else totals.push(item);
  }
  return { totals, byCategory, byMonth };
}
