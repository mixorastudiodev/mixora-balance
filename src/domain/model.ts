import { t, locale, language } from "../i18n.ts";
import { z } from "zod";

export const labels = {
  get income() {
    return t("Gelir");
  },
  get expense() {
    return t("Gider");
  },
  get receivable() {
    return t("Alacak");
  },
  get debt() {
    return t("Borç");
  },
};
export const currencies = { TRY: "₺", USD: "$", EUR: "€" };
export const settledLabels = {
  get receivable() {
    return t("Tahsil Edildi");
  },
  get debt() {
    return t("Ödendi");
  },
};
export const fold = (s: string) => s.trim().toLocaleLowerCase("tr");
const id = z.uuid();
const name = z.string().trim().min(1).max(60);
const date = z.iso.date().refine((s) => s >= "1000-01-01");
const base = {
  id,
  amount: z.int().positive().max(999_999_999_999),
  demo: z.literal(true).optional(),
  note: z.string().trim().max(240),
};
const transaction = z.strictObject({
  ...base,
  kind: z.enum(["income", "expense"]),
  date,
  category: name,
});
const obligation = z.strictObject({
  ...base,
  kind: z.enum(["receivable", "debt"]),
  person: name,
  due: date,
  settled: date.nullable(),
});
function distinct(values: string[]) {
  return new Set(values).size === values.length;
}
const categories = z.array(name).refine((names) => distinct(names.map(fold)));
const activity = z.union([
  z.strictObject({
    at: z.iso.datetime().nullable(),
    action: z.enum([
      "existing",
      "created",
      "edited",
      "settled",
      "reversed",
      "restored",
    ]),
    entry: z.union([transaction, obligation]),
  }),
  z.strictObject({
    at: z.iso.datetime(),
    action: z.literal("deleted"),
    kind: z.enum(["income", "expense", "receivable", "debt"]),
  }),
]);
export type Activity = z.infer<typeof activity>;
const profileSchema = z
  .strictObject({
    id,
    name,
    categories: z.strictObject({ income: categories, expense: categories }),
    transactions: z.array(transaction),
    obligations: z.array(obligation),
    history: z.array(activity).optional(),
  })
  .refine((p) => {
    const entries = [...p.transactions, ...p.obligations];
    return (
      distinct(entries.map((v) => v.id)) &&
      entries.reduce((sum, v) => sum + v.amount, 0) <= Number.MAX_SAFE_INTEGER
    );
  });
export const schema = z
  .strictObject({
    version: z.literal(1),
    active: id,
    theme: z.enum(["dark", "light"]),
    currency: z.enum(["TRY", "USD", "EUR"]),
    profiles: z.array(profileSchema).min(1),
  })
  .refine(
    (s) =>
      s.profiles.some((p) => p.id === s.active) &&
      distinct(s.profiles.map((p) => p.id)) &&
      distinct(s.profiles.map((p) => fold(p.name))),
  );
export type Database = z.infer<typeof schema>;
export type Profile = z.infer<typeof profileSchema>;
export type Transaction = z.infer<typeof transaction>;
export type DebtReceivable = z.infer<typeof obligation>;
export type Entry = Transaction | DebtReceivable;
export type Kind = Entry["kind"];
export type Row = Transaction & { source?: DebtReceivable };
export const positive = (kind: Kind) =>
  kind === "income" || kind === "receivable";
export const tone = (kind: Kind) => (positive(kind) ? "plus" : "minus");
export const isCash = (kind: Kind): kind is Transaction["kind"] =>
  kind === "income" || kind === "expense";

export function ledger(p: Profile): Row[] {
  const rows: Row[] = p.obligations.flatMap((source) =>
    source.settled
      ? [
          {
            id: source.id,
            kind: source.kind === "receivable" ? "income" : "expense",
            category:
              source.kind === "receivable" ? "Tahsilat" : "Borç ödemesi",
            amount: source.amount,
            date: source.settled,
            note: [source.person, source.note].filter(Boolean).join(" · "),
            source,
          },
        ]
      : [],
  );
  return rows
    .concat(p.transactions)
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function putEntry(p: Profile, item: Entry): Profile {
  if ("due" in item) return { ...p, obligations: upsert(p.obligations, item) };
  return { ...p, transactions: upsert(p.transactions, item) };
}
function upsert<T extends { id: string }>(list: T[], item: T) {
  return list.some((v) => v.id === item.id)
    ? list.map((v) => (v.id === item.id ? item : v))
    : [item, ...list];
}
export function removeEntry(p: Profile, id: string): Profile {
  return {
    ...p,
    transactions: p.transactions.filter((t) => t.id !== id),
    obligations: p.obligations.filter((t) => t.id !== id),
  };
}
export const sum = (list: Entry[], kind: Kind) =>
  list.reduce((s, v) => s + (v.kind === kind ? v.amount : 0), 0);
export function totals(rows: Row[], obligations: DebtReceivable[]) {
  const pending = obligations
    .filter((o) => !o.settled)
    .sort((a, b) => a.due.localeCompare(b.due));
  const income = sum(rows, "income"),
    expense = sum(rows, "expense");
  const receivable = sum(pending, "receivable"),
    debt = sum(pending, "debt");
  return {
    income,
    expense,
    receivable,
    debt,
    balance: income - expense,
    net: income - expense + receivable - debt,
    pending,
  };
}
export function localSeparators(value: string) {
  return language === "en"
    ? value.replace(/[.,]/g, (c) => (c === "." ? "," : "."))
    : value;
}
export function parseAmount(input: string) {
  const normalized = localSeparators(input.trim());
  const value = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(normalized)
    ? normalized.replaceAll(".", "")
    : normalized;
  if (!/^\d{1,10}([,.]\d{1,2})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(/[,.]/);
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}
export const formatAmount = (amount: number) =>
  Math.floor(Math.abs(amount) / 100).toLocaleString(locale) +
  (language === "en" ? "." : ",") +
  String(Math.abs(amount) % 100).padStart(2, "0");
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function offset(days: number, today = iso()) {
  const d = new Date(today + "T12:00:00");
  d.setDate(d.getDate() + days);
  return iso(d);
}
export function displayDate(
  day: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
) {
  return new Date(day + "T12:00:00").toLocaleDateString(locale, options);
}
export function months(today: string) {
  const d = new Date(today + "T12:00:00");
  return Array.from({ length: 6 }, (_, i) =>
    iso(new Date(d.getFullYear(), d.getMonth() - 5 + i, 1)).slice(0, 7),
  );
}
export function blankProfile(
  name: string,
  id: string = crypto.randomUUID(),
): Profile {
  return {
    id,
    name,
    categories: {
      income: ["Maaş", "Ek gelir", "Satış", "Yatırım", "Diğer"],
      expense: [
        "Market",
        "Kira",
        "Fatura",
        "Ulaşım",
        "Yemek",
        "Sağlık",
        "Eğlence",
        "Diğer",
      ],
    },
    transactions: [],
    obligations: [],
  };
}
export function emptyDatabase(): Database {
  const p = blankProfile("Kişisel");
  return {
    version: 1,
    active: p.id,
    profiles: [p],
    currency: "TRY",
    theme: "dark",
  };
}
