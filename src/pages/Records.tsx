import {
  t,
  categoryLabel,
  addLabel,
  locale,
  language,
  noteLabel,
  searchText,
} from "../i18n.ts";
import { Fragment, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  displayDate,
  iso,
  labels,
  settledLabels,
  sum,
  tone,
  type DebtReceivable,
  type Row,
  type Kind,
  type Entry,
} from "../domain/model";
import { useStore } from "../store";
import { EntryDialog, EntryForm } from "../components/Editor";

type Section = "ledger" | DebtReceivable["kind"];
type RecordRow = Row | DebtReceivable;
type Column =
  | "date"
  | "kind"
  | "category"
  | "note"
  | "amount"
  | "person"
  | "due"
  | "settled";
const columnNames = (): Record<Column, string> => ({
  date: t("Tarih"),
  kind: t("Tür"),
  category: t("Kategori"),
  note: t("Açıklama"),
  amount: t("Tutar"),
  person: t("Kişi / Kurum"),
  due: t("Vade Tarihi"),
  settled: t("Durum"),
});
const cashCols: Column[] = ["date", "kind", "category", "note", "amount"];
const dueCols: Column[] = ["person", "note", "due", "settled", "amount"];
function field(row: RecordRow, col: Column) {
  switch (col) {
    case "amount":
      return row.amount;
    case "note":
      return noteLabel(row);
    case "kind":
      return labels[row.kind];
    case "settled":
      return "due" in row && row.settled
        ? settledLabels[row.kind]
        : t("Bekliyor");
    case "category":
      return "date" in row ? categoryLabel(row.category) : "";
    case "date":
      return "date" in row ? row[col] : "";
    case "person":
    case "due":
      return "due" in row ? row[col] : "";
  }
}

export function Records({ section }: { section: Section }) {
  const { rows, profile, money, save, deleteItem, today } = useStore();
  const columns = columnNames();
  const collator = new Intl.Collator(locale, { numeric: true });
  const cash = section === "ledger";
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [category, setCategory] = useState(""),
    [month, setMonth] = useState("");
  const [sort, setSort] = useState<Column>(cash ? "date" : "due"),
    [desc, setDesc] = useState(cash);
  const [add, setAdd] = useState<Kind | null>(null),
    [edit, setEdit] = useState<Entry | null>(null);
  const cols = cash ? cashCols : dueCols;
  const list: RecordRow[] = cash
    ? rows
    : profile.obligations.filter((o) => o.kind === section);
  const filtered = list
    .filter((r) => {
      if ("date" in r) {
        if (
          (filter && r.kind !== filter) ||
          (category && r.category !== category) ||
          !r.date.startsWith(month)
        )
          return false;
      } else if (filter && !!r.settled !== (filter === "done")) return false;
      return (
        !search ||
        cols.some((col) =>
          searchText(String(field(r, col))).includes(searchText(search)),
        )
      );
    })
    .sort((a, b) => {
      const l = field(a, sort),
        r = field(b, sort);
      return (
        (desc ? -1 : 1) *
        (typeof l === "number" && typeof r === "number"
          ? l - r
          : collator.compare(String(l), String(r)))
      );
    });
  const income = sum(filtered, "income"),
    expense = sum(filtered, "expense");
  const statuses =
    section === "receivable" ? t("Tahsil Edilenler") : t("Ödenenler");
  return (
    <>
      <div className="record-buttons">
        {(cash ? (["income", "expense"] as const) : [section]).map((k) => (
          <button
            className={"btn solid " + tone(k)}
            key={k}
            onClick={() => setAdd(k)}
          >
            <Plus />
            {addLabel(k)}
          </button>
        ))}
      </div>
      <section className="glass records">
        <div className="filters">
          <div className="control search">
            <Search />
            <input
              aria-label={t("Ara")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                cash ? t("İşlem ara…") : t("Kişi, kurum veya açıklama ara…")
              }
            />
          </div>
          <select
            aria-label={cash ? t("Tür") : t("Durum")}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">{t("Tümü")}</option>
            {cash ? (
              <>
                <option value="income">{t("Gelir")}</option>
                <option value="expense">{t("Gider")}</option>
              </>
            ) : (
              <>
                <option value="open">{t("Bekleyenler")}</option>
                <option value="done">{statuses}</option>
              </>
            )}
          </select>
          {cash && (
            <>
              <select
                aria-label={t("Kategori")}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">{t("Tüm kategoriler")}</option>
                {[...new Set([...rows.map((r) => r.category), category])]
                  .filter(Boolean)
                  .sort(collator.compare)
                  .map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
              </select>
              <select
                aria-label={t("Ay")}
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              >
                <option value="">{t("Tüm aylar")}</option>
                {[...new Set([...rows.map((r) => r.date.slice(0, 7)), month])]
                  .filter(Boolean)
                  .sort()
                  .reverse()
                  .map((m) => (
                    <option key={m} value={m}>
                      {displayDate(m + "-01", {
                        month: "long",
                        year: "numeric",
                      })}
                    </option>
                  ))}
              </select>
            </>
          )}
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {cols.map((col) => {
                  const Icon =
                    sort === col ? (desc ? ArrowDown : ArrowUp) : ArrowUpDown;
                  return (
                    <th
                      key={col}
                      className={col === "amount" ? "numeric" : ""}
                      aria-sort={
                        sort === col
                          ? desc
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                    >
                      <button
                        onClick={() => {
                          setSort(col);
                          setDesc(sort === col ? !desc : false);
                        }}
                      >
                        {columns[col]}
                        <Icon />
                      </button>
                    </th>
                  );
                })}
                <th>{t("İşlemler")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const source = "source" in r && r.source ? r.source : r;
                const title =
                  "person" in source
                    ? source.person
                    : noteLabel(source) || categoryLabel(source.category);
                return (
                  <Fragment key={r.id}>
                    <tr>
                      {cols.map((col) => {
                        const value = field(r, col);
                        if (col === "amount")
                          return (
                            <td key={col} className={"numeric " + tone(r.kind)}>
                              {money(r.amount)}
                            </td>
                          );
                        if (col === "date" || col === "due")
                          return (
                            <td
                              key={col}
                              className={
                                "whitespace-nowrap " +
                                ("due" in r && !r.settled && r.due < today
                                  ? "minus"
                                  : "")
                              }
                            >
                              {displayDate(String(value))}
                            </td>
                          );
                        if (col === "kind" || col === "settled")
                          return (
                            <td key={col}>
                              <span
                                className={
                                  "pill " +
                                  (col === "kind"
                                    ? tone(r.kind)
                                    : "settled" in r && r.settled
                                      ? "plus"
                                      : "neutral")
                                }
                              >
                                {value}
                              </span>
                            </td>
                          );
                        return (
                          <td key={col}>
                            {col === "category" && "source" in r && (
                              <Link2 className="inline mr-2" />
                            )}
                            {value || "—"}
                          </td>
                        );
                      })}
                      <td>
                        <div className="flex gap-1 items-center">
                          {"due" in r && (
                            <button
                              className="btn settle"
                              onClick={() =>
                                save(
                                  { ...r, settled: r.settled ? null : iso() },
                                  r.settled
                                    ? t("İşlem geri alındı")
                                    : settledLabels[r.kind],
                                )
                              }
                            >
                              {r.settled ? (
                                <>
                                  <Undo2 />
                                  {t("Geri Al")}
                                </>
                              ) : (
                                <>
                                  <Check />
                                  {settledLabels[r.kind]}
                                </>
                              )}
                            </button>
                          )}
                          <button
                            className="icon"
                            aria-label={t("Düzenle") + " · " + title}
                            title={
                              source !== r
                                ? t("Bağlı kaydı düzenle")
                                : t("Düzenle")
                            }
                            onClick={() => setEdit(source)}
                          >
                            <Pencil />
                          </button>
                          <button
                            className="icon delete"
                            aria-label={t("Sil") + " · " + title}
                            title={
                              source !== r
                                ? t("Bağlı kayıtla birlikte sil")
                                : t("Sil")
                            }
                            onClick={() => deleteItem(source)}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {edit?.id === r.id && cash && (
                      <tr>
                        <td colSpan={cols.length + 1}>
                          {"due" in edit && (
                            <p className="mb-3">
                              {edit.kind === "debt"
                                ? t("Bağlı borç kaydı da güncellenecek.")
                                : t("Bağlı alacak kaydı da güncellenecek.")}
                            </p>
                          )}
                          <EntryForm
                            kind={edit.kind}
                            initial={edit}
                            inline
                            finish={() => setEdit(null)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <p className="empty">{t("Gösterilecek kayıt yok.")}</p>
        )}
        <div className="totals">
          <span>
            {filtered.length}{" "}
            {language === "tr"
              ? "kayıt"
              : filtered.length === 1
                ? "entry"
                : "entries"}
          </span>
          {cash ? (
            <>
              <span className="plus">
                {t("Gelir")} {money(income)}
              </span>
              <span className="minus">
                {t("Gider")} {money(expense)}
              </span>
              <strong>Net {money(income - expense)}</strong>
            </>
          ) : (
            <strong>
              {t("Toplam")} {money(sum(filtered, section))}
            </strong>
          )}
        </div>
      </section>
      {add && <EntryDialog kind={add} close={() => setAdd(null)} />}
      {edit && !cash && (
        <EntryDialog kind={edit.kind} item={edit} close={() => setEdit(null)} />
      )}
    </>
  );
}
