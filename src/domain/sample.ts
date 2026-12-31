import {
  emptyDatabase,
  iso,
  months,
  offset,
  type Transaction,
  type DebtReceivable,
} from "./model.ts";

export function sample(today = iso()) {
  const db = emptyDatabase(),
    p = db.profiles[0];
  const add = (
    date: string,
    kind: Transaction["kind"],
    category: string,
    note: string,
    amount: number,
  ) => {
    p.transactions.unshift({
      id: crypto.randomUUID(),
      demo: true,
      kind,
      category,
      note,
      amount: amount * 100,
      date,
    });
  };
  const wages = [32000, 44000, 36000, 51000, 46000, 57000];
  const spending = [22500, 29200, 18600, 34000, 27400, 31850];
  months(today).forEach((month, i) => {
    const day = (n: number) =>
      [month + "-" + String(n).padStart(2, "0"), today].sort()[0];
    add(day(1), "income", "Maaş", "Aylık maaş", wages[i]);
    add(day(3), "expense", "Kira", "Ev kirası", 14500);
    add(day(8), "expense", "Market", "Mutfak alışverişi", spending[i] - 17500);
    add(
      day(12),
      "income",
      "Ek gelir",
      "Özel ders",
      [3500, 6000, 2500, 4500, 8200, 5000][i],
    );
    add(day(16), "expense", "Fatura", "Elektrik ve su", 1800);
    add(day(22), "expense", "Ulaşım", "Ulaşım kartı", 1200);
  });
  add(offset(-3, today), "expense", "Yemek", "Akşam yemeği", 620);
  add(offset(-2, today), "expense", "Fatura", "İnternet faturası", 450);
  add(offset(-1, today), "income", "Ek gelir", "Tasarım projesi", 8500);
  add(today, "expense", "Market", "Market alışverişi", 1250);
  const people = [
    "Ahmet Yılmaz",
    "Elif Kaya",
    "Mehmet Demir",
    "Zeynep Arslan",
    "Ece Öz",
    "Can Aydın",
    "Ali Kurt",
    "Oya Şen",
    "Seda Akın",
    "Ozan Çelik",
    "Efe Taş",
    "Arda Koç",
  ];
  const amounts = [
    4500, 2300, 3200, 1750, 850, 3500, 1650, 950, 1200, 800, 2800, 1400,
  ];
  p.obligations = people.map((person, i): DebtReceivable => ({
    id: crypto.randomUUID(),
    demo: true,
    kind: i % 2 ? "debt" : "receivable",
    person,
    amount: amounts[i] * 100,
    note: ["Ortak masraf", "Taksit", "Ödünç para", "Yol masrafı"][i % 4],
    due: offset([0, 1, 3, 7, 9, 12, 14, 15, 19, 21, 25, 28][i], today),
    settled: null,
  }));
  return db;
}
