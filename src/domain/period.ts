import { t } from "../i18n.ts";
import {
  displayDate,
  offset,
  totals,
  type Row,
  type DebtReceivable,
} from "./model.ts";

export function periodReport(
  rows: Row[],
  obligations: DebtReceivable[],
  start: string,
  end: string,
) {
  const includes = (day: string) => day >= start && day <= end;
  const selected = rows.filter((r) => includes(r.date));
  const summary = totals(
    selected,
    obligations.filter((o) => includes(o.due)),
  );
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
  const fromMonth =
    Number(start.slice(0, 4)) * 12 + Number(start.slice(5, 7)) - 1;
  const toMonth = Number(end.slice(0, 4)) * 12 + Number(end.slice(5, 7)) - 1;
  const byDay = days <= 31,
    byMonth = !byDay && toMonth - fromMonth < 24;
  const size = byDay ? 10 : byMonth ? 7 : 4;
  const span = byDay
    ? days
    : byMonth
      ? toMonth - fromMonth + 1
      : Number(end.slice(0, 4)) - Number(start.slice(0, 4)) + 1;
  const buckets = new Map<string, { income: number; expense: number }>();
  for (const row of selected) {
    const key = row.date.slice(0, size);
    const bucket = buckets.get(key) ?? { income: 0, expense: 0 };
    bucket[row.kind] += row.amount;
    buckets.set(key, bucket);
  }
  const keyAt = (i: number) => {
    if (byDay) return offset(i, start);
    if (byMonth)
      return (
        Math.floor((fromMonth + i) / 12) +
        "-" +
        String(((fromMonth + i) % 12) + 1).padStart(2, "0")
      );
    return String(Number(start.slice(0, 4)) + i);
  };
  const keys =
    span > 100
      ? [...buckets.keys()].sort()
      : Array.from({ length: span }, (_, i) => keyAt(i));
  const values = keys.map((key) => ({
    key,
    label: byDay
      ? displayDate(key, { day: "numeric", month: "short" })
      : byMonth
        ? displayDate(key + "-01", { month: "short", year: "2-digit" })
        : key,
    ...(buckets.get(key) ?? { income: 0, expense: 0 }),
  }));
  return {
    selected,
    summary,
    values,
    unit: byDay ? t("Günlük") : byMonth ? t("Aylık") : t("Yıllık"),
  };
}
