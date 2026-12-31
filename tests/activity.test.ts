import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyDatabase,
  type DebtReceivable,
  ledger,
  schema,
  type Transaction,
} from "../src/domain/model.ts";
import {
  historyOf,
  saveMovement,
  deleteMovement,
  restoreMovement,
} from "../src/domain/history.ts";
import { periodReport } from "../src/domain/period.ts";

const income: Transaction = {
  id: crypto.randomUUID(),
  kind: "income",
  category: "Maaş",
  note: "Ocak",
  amount: 150000,
  date: "2026-01-01",
};
const debt: DebtReceivable = {
  id: crypto.randomUUID(),
  kind: "debt",
  person: "Deneme",
  note: "Özel kayıt",
  amount: 5000,
  due: "2026-01-10",
  settled: null,
};

test("Önceki yedekler okunur ve geçmiş defter bakiyesini değiştirmez", () => {
  const db = emptyDatabase(),
    p = db.profiles[0];
  p.transactions = [income];
  p.obligations = [debt];
  assert.equal(historyOf(schema.parse(db).profiles[0]).length, 2);
  const paid = saveMovement(p, { ...debt, settled: "2026-01-12" });
  const unpaid = saveMovement(paid, debt);
  assert.deepEqual(
    historyOf(unpaid).map((e) => e.action),
    ["reversed", "settled", "existing", "existing"],
  );
  assert.equal(ledger(unpaid).length, 1);
  const removed = deleteMovement(unpaid, debt);
  assert.ok(!JSON.stringify(removed).includes(debt.person));
  const other = saveMovement(removed, { ...income, amount: 200000 });
  const restored = restoreMovement(other, unpaid, debt);
  assert.equal(restored.transactions[0].amount, 200000);
  assert.deepEqual(
    historyOf(restored)
      .slice(0, 4)
      .map((e) => e.action),
    ["restored", "edited", "deleted", "reversed"],
  );
  assert.equal(
    schema.parse({ ...db, profiles: [restored] }).profiles[0].history?.length,
    7,
  );
});
test("Tarih aralığı iki sınırı, gerçek ödeme gününü ve bekleyen vadeleri dikkate alır", () => {
  const rows = [
    income,
    { ...income, date: "2026-01-03" },
    { ...income, date: "2025-12-31" },
    { ...income, date: "2026-01-04" },
  ];
  const obligations = [
    debt,
    { ...debt, id: crypto.randomUUID(), due: "2026-01-01" },
  ];
  const report = periodReport(rows, obligations, "2026-01-01", "2026-01-03");
  assert.equal(report.summary.income, 300000);
  assert.equal(report.summary.debt, 5000);
  assert.deepEqual(
    report.values.map((v) => v.income),
    [150000, 0, 150000],
  );
  assert.equal(
    periodReport(rows, [], "2026-01-01", "2026-01-01").values.length,
    1,
  );
  assert.equal(
    periodReport(rows, [], "2025-12-01", "2026-02-01").values.length,
    3,
  );
  assert.equal(
    periodReport(rows, [], "2024-01-01", "2026-01-01").values.length,
    3,
  );
});
