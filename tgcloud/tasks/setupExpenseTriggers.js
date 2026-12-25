import { db } from 'sdk';

// Run after migrating expenses and seeding expense_categories.
// A trigger runs in the same SQLite statement as the source change.
const partAmount =
  'CAST((NEW.price * NEW.quantity_milli + 500) / 1000 AS INTEGER)';
const partInsert = `
  INSERT INTO expenses(vehicle_id, category_id, spare_part_id, amount, currency, expense_date, notes)
  SELECT l.vehicle_id, c.id, NEW.id, ${partAmount}, l.currency,
         date(NEW.purchased_at, 'unixepoch'), NEW.name
  FROM shopping_lists l JOIN expense_categories c ON c.code='parts'
  WHERE l.id=NEW.list_id AND NEW.status IN ('purchased','installed')
    AND ${partAmount}>0
  ON CONFLICT(spare_part_id) DO UPDATE SET
    amount=excluded.amount, currency=excluded.currency, notes=excluded.notes,
    expense_date=excluded.expense_date, updated_at=unixepoch();`;

const triggers = {
  expense_service_insert: `AFTER INSERT ON service_records
    WHEN coalesce(NEW.parts_cost,0)+coalesce(NEW.labor_cost,0)>0 BEGIN
      INSERT INTO expenses(vehicle_id, category_id, service_record_id, amount, currency, expense_date, mileage, notes)
      VALUES(NEW.vehicle_id, (SELECT id FROM expense_categories WHERE code='service'), NEW.id,
        coalesce(NEW.parts_cost,0)+coalesce(NEW.labor_cost,0), NEW.currency,
        NEW.service_date, NEW.mileage, NEW.title);
    END`,
  expense_part_insert: `AFTER INSERT ON spare_parts BEGIN ${partInsert} END`,
  expense_part_update: `AFTER UPDATE OF status, price, quantity_milli, name, purchased_at ON spare_parts BEGIN
    DELETE FROM expenses WHERE spare_part_id=NEW.id
      AND (NEW.status='planned' OR NEW.price IS NULL OR ${partAmount}=0);
    ${partInsert}
    END`,
  expense_part_delete: `AFTER DELETE ON spare_parts BEGIN
    DELETE FROM expenses WHERE spare_part_id=OLD.id;
    END`,
  expense_list_currency: `AFTER UPDATE OF currency ON shopping_lists
    WHEN OLD.currency<>NEW.currency BEGIN
      UPDATE expenses SET currency=NEW.currency, updated_at=unixepoch()
      WHERE spare_part_id IN (SELECT id FROM spare_parts WHERE list_id=NEW.id);
    END`,
};

export default async function setupExpenseTriggers({ checkOnly = false } = {}) {
  const categories = await db.get(
    "SELECT count(*) AS n FROM expense_categories WHERE code IN ('parts','service') AND is_active=1",
  );
  if (categories.n !== 2)
    throw new Error('Сначала заполните expense_categories');
  if (!checkOnly) {
    for (const [name, body] of Object.entries(triggers)) {
      await db.run(`CREATE TRIGGER IF NOT EXISTS ${name} ${body}`);
    }
  }
  const rows = await db.all(
    "SELECT name FROM sqlite_master WHERE type='trigger' AND name GLOB 'expense_*'",
  );
  return {
    installed: rows.map((row) => row.name),
    missing: Object.keys(triggers).filter(
      (name) => !rows.some((row) => row.name === name),
    ),
  };
}
