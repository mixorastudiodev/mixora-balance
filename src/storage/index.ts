import { t, categoryLabel, noteLabel, language } from "../i18n.ts";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  schema,
  type Database,
  type Profile,
  type Entry,
  labels,
  currencies,
  ledger,
  settledLabels,
} from "../domain/model.ts";
export const parseBackup = (text: string) =>
  schema.parse(JSON.parse(text.replace(/^\uFEFF/, "")));
const escapeCell = (s: string) =>
  '"' +
  (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : "") +
  s.replaceAll('"', '""') +
  '"';
export function csv(p: Profile, currency: Database["currency"]) {
  const entries: Entry[] = [...ledger(p), ...p.obligations];
  const table = [
    [
      t("Tür"),
      t("Tarih"),
      t("Kategori"),
      t("Kişi / Kurum"),
      t("Açıklama"),
      t("Vade"),
      t("Durum"),
      t("Tutar"),
      t("Para birimi"),
      t("Kayıt kimliği"),
    ],
    ...entries.map((e) => [
      labels[e.kind],
      "date" in e ? e.date : (e.settled ?? ""),
      "category" in e ? categoryLabel(e.category) : "",
      "person" in e ? e.person : "",
      noteLabel(e),
      "due" in e ? e.due : "",
      "settled" in e ? (e.settled ? settledLabels[e.kind] : t("Bekliyor")) : "",
      (e.amount / 100).toFixed(2).replace(".", language === "en" ? "." : ","),
      currencies[currency],
      e.id,
    ]),
  ];
  return (
    "\uFEFF" +
    table
      .map((row) => row.map(escapeCell).join(language === "en" ? "," : ";"))
      .join("\r\n")
  );
}
export async function download(format: "csv" | "json", contents: string) {
  if (isTauri()) return invoke<boolean>("save_export", { format, contents });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([contents], {
      type: format === "csv" ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  a.download = "mixora-balance." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
