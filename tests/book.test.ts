import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyDatabase,
  blankProfile,
  formatAmount,
  parseAmount,
  schema,
  ledger,
  putEntry,
  removeEntry,
  totals,
  months,
  type DebtReceivable,
} from "../src/domain/model.ts";
import { sample } from "../src/domain/sample.ts";
import { csv, parseBackup } from "../src/storage/index.ts";

test("TL ve ondalık girişleri tam kuruşa çevirir", () => {
  for (const value of ["1.250,90", "1250.90", "1250,9"])
    assert.equal(parseAmount(value), 125090);
  for (const value of [
    "0",
    "0,00",
    "-25",
    "45,000",
    "1.0,2",
    "1e4",
    "NaN",
    "",
    "12345678901",
  ])
    assert.equal(parseAmount(value), null);
  for (const n of [1, 99, 100, 123456, 999999999999])
    assert.equal(parseAmount(formatAmount(n)), n);
});
for (const kind of ["debt", "receivable"] as const) {
  test(kind + " için bağlantı tekildir ve geri alınır", () => {
    const profile = blankProfile("Ev");
    const open: DebtReceivable = {
      kind,
      id: crypto.randomUUID(),
      amount: 112233,
      due: "2026-12-01",
      note: "",
      person: "Ali",
      settled: null,
    };
    const paid = { ...open, settled: "2026-12-02" };
    const pending = putEntry(profile, open);
    assert.equal(totals(ledger(pending), pending.obligations)[kind], 112233);
    const result = putEntry(putEntry(pending, paid), paid);
    assert.equal(ledger(result).length, 1);
    assert.equal(ledger(result)[0].date, paid.settled);
    assert.equal(
      totals(ledger(result), result.obligations).balance,
      kind === "debt" ? -112233 : 112233,
    );
    assert.equal(totals(ledger(result), result.obligations)[kind], 0);
    assert.equal(
      ledger(putEntry(result, { ...paid, amount: 1200 }))[0].amount,
      1200,
    );
    assert.deepEqual(ledger(putEntry(result, open)), []);
    const removed = removeEntry(result, paid.id);
    assert.deepEqual(removed, profile);
    assert.deepEqual(ledger(putEntry(removed, paid)), ledger(result));
    assert.deepEqual(ledger(profile), []);
  });
}
test("Yıl değişimi ve ilk kullanım", () => {
  assert.deepEqual(months("2026-01-31"), [
    "2025-08",
    "2025-09",
    "2025-10",
    "2025-11",
    "2025-12",
    "2026-01",
  ]);
  assert.equal(emptyDatabase().profiles[0].transactions.length, 0);
  for (const day of ["2024-02-29", "2026-01-01", "2026-12-31"])
    assert.ok(schema.safeParse(sample(day)).success);
});
test("JSON tüm profilleri korur ve hatalı yedeği reddeder", () => {
  const db = sample();
  db.profiles.push(blankProfile("İş"));
  assert.deepEqual(parseBackup(JSON.stringify(db)), db);
  assert.throws(() => parseBackup('{"version":1}'));
  assert.throws(() => schema.parse({ ...db, active: crypto.randomUUID() }));
  const p = db.profiles[0];
  p.transactions.push({ ...p.transactions[0] });
  assert.throws(() => schema.parse(db));
  p.transactions.pop();
  p.obligations[0].due = "2026-02-30";
  assert.throws(() => schema.parse(db));
});
test("CSV Excel için BOM içerir ve formül, tırnak ve ayırıcıları güvenle yazar", () => {
  const p = sample().profiles[0];
  p.transactions[0].note = '=SUM(A1);"test"';
  const output = csv(p, "TRY");
  assert.ok(output.startsWith("\uFEFF"));
  assert.ok(output.includes(`"'=SUM(A1);""test"""`));
  assert.ok(output.includes('"1250,00"'));
});
