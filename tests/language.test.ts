import test from "node:test";
import assert from "node:assert/strict";
import {
  currentLanguage,
  noteLabel,
  setLanguage,
  subscribeLanguage,
} from "../src/i18n.ts";
import {
  formatAmount,
  parseAmount,
  labels,
  displayDate,
} from "../src/domain/model.ts";
import { sample } from "../src/domain/sample.ts";
import { csv, parseBackup } from "../src/storage/index.ts";

test("Dil değişimi biçimleri ve CSV başlıklarını günceller, kayıtları değiştirmez", () => {
  const db = sample("2026-12-24");
  const before = JSON.stringify(db);
  const storage = new Map<string, string>();
  const preference = {
    setItem: (key: string, value: string) => storage.set(key, value),
  };
  const changes: string[] = [];
  const unsubscribe = subscribeLanguage(() => changes.push(currentLanguage()));
  try {
    setLanguage("en", preference);
    assert.equal(storage.get("mixora-balance.language"), "en");
    assert.equal(labels.income, "Income");
    assert.equal(formatAmount(123456789), "1,234,567.89");
    assert.equal(parseAmount("1,234,567.89"), 123456789);
    assert.equal(parseAmount("1,234.567"), null);
    assert.equal(parseAmount("1234.5"), 123450);
    assert.equal(displayDate("2026-12-24"), "Dec 24, 2026");
    assert.equal(noteLabel({ note: "Market alışverişi" }), "Market alışverişi");
    const out = csv(db.profiles[0], "TRY");
    assert.match(out, /^\uFEFF"Type","Date","Category"/);
    assert.match(out, /"Groceries"/);
    assert.match(out, /"Grocery shopping"/);
    assert.deepEqual(parseBackup(before), db);
    assert.equal(JSON.stringify(db), before);
  } finally {
    setLanguage("tr", preference);
    unsubscribe();
  }
  assert.equal(formatAmount(123456789), "1.234.567,89");
  assert.equal(labels.income, "Gelir");
  assert.deepEqual(changes, ["en", "tr"]);
});

test("Dil tercihi yazılamazsa mevcut biçimler korunur", () => {
  assert.throws(() =>
    setLanguage("en", {
      setItem() {
        throw new Error("Storage unavailable");
      },
    }),
  );
  assert.equal(currentLanguage(), "tr");
});
