import {
  t,
  categoryLabel,
  language,
  locale,
  searchText,
  noteLabel,
} from "../i18n.ts";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { displayDate, iso, labels, tone, type Activity } from "../domain/model";
import { historyOf } from "../domain/history";
import { useStore } from "../store";

function describe(event: Activity) {
  const at = event.at ? new Date(event.at) : null;
  const entry = event.action === "deleted" ? null : event.entry;
  const kind = event.action === "deleted" ? event.kind : event.entry.kind;
  const day = at
    ? iso(at)
    : entry && ("date" in entry ? entry.date : entry.settled);
  const time = at?.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const settled = kind === "receivable" ? t("Tahsil edildi") : t("Ödendi");
  const action = {
    existing:
      entry && "due" in entry
        ? entry.settled
          ? settled
          : t("Bekliyor")
        : t("Mevcut kayıt"),
    created: t("Eklendi"),
    edited: t("Düzenlendi"),
    settled,
    reversed:
      kind === "receivable"
        ? t("Tahsilat geri alındı")
        : t("Ödeme geri alındı"),
    restored: t("Geri yüklendi"),
    deleted: t("Silindi"),
  }[event.action];
  const title = entry
    ? "person" in entry
      ? entry.person
      : categoryLabel(entry.category)
    : t("Silinen kayıt");
  const detail = entry
    ? "due" in entry
      ? t("Vade") + " " + displayDate(entry.due)
      : entry.date !== day
        ? displayDate(entry.date)
        : ""
    : "";
  return {
    kind,
    entry,
    action,
    day,
    time,
    title,
    detail,
    order: (day ?? "") + (event.at ?? ""),
  };
}
export function HistoryPage() {
  const { profile, money } = useStore();
  const [query, setQuery] = useState(""),
    [kind, setKind] = useState(""),
    [action, setAction] = useState(""),
    [month, setMonth] = useState("");
  const events = useMemo(
    () =>
      historyOf(profile)
        .map(describe)
        .sort((a, b) => b.order.localeCompare(a.order)),
    [profile],
  );
  const months = Array.from(
    new Set(
      events.map((e) => e.day?.slice(0, 7)).filter((m): m is string => !!m),
    ),
  );
  const search = searchText(query);
  const visible = events.filter(
    (e) =>
      (!kind || e.kind === kind) &&
      (!month || e.day?.startsWith(month)) &&
      (!action || e.action === action) &&
      (!search ||
        searchText(
          [
            e.title,
            e.entry && noteLabel(e.entry),
            e.action,
            labels[e.kind],
            e.detail,
            e.entry && money(e.entry.amount),
          ].join(" "),
        ).includes(search)),
  );
  return (
    <section className="glass records">
      <div className="filters">
        <div className="control search">
          <Search />
          <input
            aria-label={t("Geçmişte ara")}
            placeholder={t("Kişi, kategori veya açıklama ara…")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label={t("Kayıt türü")}
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">{t("Tüm türler")}</option>
          {Object.entries(labels).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Hareket")}
          value={action}
          onChange={(e) => setAction(e.target.value)}
        >
          <option value="">{t("Tüm hareketler")}</option>
          {Array.from(new Set(events.map((e) => e.action))).map((label) => (
            <option key={label}>{label}</option>
          ))}
        </select>
        <select
          aria-label={t("Ay")}
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        >
          <option value="">{t("Tüm aylar")}</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {displayDate(m + "-01", { year: "numeric", month: "long" })}
            </option>
          ))}
        </select>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{t("Tarih ve saat")}</th>
              <th>{t("Tür")}</th>
              <th>{t("Hareket")}</th>
              <th>{t("Kişi / Kategori")}</th>
              <th>{t("Açıklama")}</th>
              <th className="numeric">{t("Tutar")}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e, i) => (
              <tr key={i}>
                <td className="whitespace-nowrap">
                  {e.day ? displayDate(e.day) : t("Tarih bilinmiyor")}
                  {e.time && <small className="block">{e.time}</small>}
                </td>
                <td>
                  <span className={"pill " + tone(e.kind)}>
                    {labels[e.kind]}
                  </span>
                </td>
                <td>{e.action}</td>
                <td>
                  {e.title}
                  {e.detail && <small className="block">{e.detail}</small>}
                </td>
                <td>{(e.entry && noteLabel(e.entry)) || "—"}</td>
                <td className={"numeric " + tone(e.kind)}>
                  {e.entry ? money(e.entry.amount) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="empty">{t("Gösterilecek hareket yok.")}</p>
      )}
      <div className="totals">
        <span>
          {visible.length}{" "}
          {language === "tr"
            ? "hareket"
            : visible.length === 1
              ? "event"
              : "events"}
        </span>
        <small>{t("Önceki kayıtlarda işlem saati bulunmayabilir.")}</small>
      </div>
    </section>
  );
}
