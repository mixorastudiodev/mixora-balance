import assert from "node:assert/strict";
import test from "node:test";
import { BookStorage, PasswordError } from "../src/storage/book.ts";
import { sample } from "../src/domain/sample.ts";
import { historyOf } from "../src/domain/history.ts";
import { ledger, totals } from "../src/domain/model.ts";

test("İlk açılışta tek profil, sıfır bakiye ve boş geçmiş kaydedilir", () => {
  const records = new Map<string, string>();
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => records.set(key, value),
  };
  const db = new BookStorage(storage).read();
  assert.ok(db !== "locked", "Yeni defter kilitli olamaz");
  assert.equal(db.profiles.length, 1);
  const [profile] = db.profiles;
  assert.equal(profile.id, db.active);
  assert.deepEqual(profile.transactions, []);
  assert.deepEqual(profile.obligations, []);
  assert.deepEqual(historyOf(profile), []);
  assert.equal(totals(ledger(profile), profile.obligations).balance, 0);
  assert.deepEqual(new BookStorage(storage).read(), db);
});

function fixture() {
  const db = sample();
  let raw = JSON.stringify(db);
  let full = false;
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      if (full) throw Error("quota");
      raw = value;
    },
  };
  return {
    db,
    storage,
    fill: () => {
      full = true;
    },
  };
}
const password = "Türkçe test 01";
test("Eski kayıtlar varsayılan olarak açık, kilit etkinleşince tüm profiller şifreli", async () => {
  const { db, storage } = fixture();
  const book = new BookStorage(storage);
  assert.deepEqual(book.read(), db);
  await book.updatePassword("", password);
  assert.ok(!storage.getItem().includes(db.profiles[0].name));
  assert.ok(!storage.getItem().includes(password));
  const next = { ...db, theme: "light" as const };
  book.write(next);
  const saved = storage.getItem();
  const restarted = new BookStorage(storage);
  assert.equal(restarted.read(), "locked");
  assert.throws(() => restarted.write(db));
  await assert.rejects(restarted.unlock("Yanlış"), PasswordError);
  assert.equal(storage.getItem(), saved);
  assert.deepEqual(await restarted.unlock(password), next);
  await assert.rejects(restarted.updatePassword("Yanlış", null), PasswordError);
  assert.equal(storage.getItem(), saved);
  const changed = "Diğer şifre 2";
  await restarted.updatePassword(password, changed);
  restarted.lock();
  await assert.rejects(restarted.unlock(password), PasswordError);
  assert.deepEqual(await restarted.unlock(changed), next);
  await restarted.updatePassword(changed, null);
  assert.deepEqual(new BookStorage(storage).read(), next);
});
test("Depolama hatası önceki kaydı ve parolayı korur", async () => {
  const { db, storage, fill } = fixture();
  const book = new BookStorage(storage);
  book.read();
  await book.updatePassword("", password);
  fill();
  await assert.rejects(book.updatePassword(password, "Yenisi 456"));
  book.lock();
  assert.deepEqual(await book.unlock(password), db);
});
test("Başka bir oturum etkinleştirilen kilidin üzerine yazamaz", async () => {
  const { db, storage } = fixture();
  const first = new BookStorage(storage),
    second = new BookStorage(storage);
  first.read();
  second.read();
  await first.updatePassword("", password);
  assert.throws(() => second.write(db));
  assert.equal(new BookStorage(storage).read(), "locked");
});
