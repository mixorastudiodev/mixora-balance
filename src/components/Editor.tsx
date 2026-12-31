import { t, categoryLabel, addLabel, noteLabel } from "../i18n.ts";
import {
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown, Plus, Zap } from "lucide-react";
import {
  type Entry,
  type Kind,
  labels,
  isCash,
  tone,
  parseAmount,
  localSeparators,
  formatAmount,
} from "../domain/model";
import { useStore } from "../store";
import { Dialog } from "./Dialog";

function groupAmount(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const edit = event.nativeEvent;
  if (!(edit instanceof InputEvent) || edit.isComposing) return;
  let value = localSeparators(input.value);
  const cursor = input.selectionStart ?? value.length;
  // A typed decimal point and a pasted decimal are distinct from existing group separators.
  if (
    edit.inputType === "insertText" &&
    edit.data === localSeparators(".") &&
    !value.includes(",")
  ) {
    value = value.slice(0, cursor - 1) + "," + value.slice(cursor);
  } else if (edit.data?.length !== 1 && edit.inputType.startsWith("insert")) {
    if (/^\d+\.\d{1,2}$/.test(value)) value = value.replace(".", ",");
    else if (
      value.includes(".") &&
      parseAmount(localSeparators(value)) === null
    )
      return;
  }
  if (!/^[\d.]+(?:,\d{0,2})?$/.test(value)) return;
  const [whole, fraction] = value.split(",");
  const digits = whole.replaceAll(".", "");
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const next = grouped + (fraction === undefined ? "" : "," + fraction);
  if (input.value === localSeparators(next)) return;
  const remaining = value.slice(cursor).replaceAll(".", "").length;
  let index = next.length;
  for (let count = 0; count < remaining && index > 0;) {
    if (next[--index] !== ".") count++;
  }
  input.value = localSeparators(next);
  input.setSelectionRange(index, index);
}

function skipSeparator(event: KeyboardEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const pos = input.selectionStart;
  if (
    pos === null ||
    pos !== input.selectionEnd ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  )
    return;
  if (
    event.key === "Backspace" &&
    input.value[pos - 1] === localSeparators(".")
  )
    input.setSelectionRange(pos - 1, pos - 1);
  if (event.key === "Delete" && input.value[pos] === localSeparators("."))
    input.setSelectionRange(pos + 1, pos + 1);
}

export function EntryForm({
  initial,
  kind,
  finish,
  inline = false,
}: {
  initial?: Entry;
  kind: Kind;
  finish?: () => void;
  inline?: boolean;
}) {
  const { profile, symbol, save, today } = useStore();
  const [error, setError] = useState("");
  const [type, setType] = useState(kind);
  const cash = isCash(type);
  const categories = cash ? [...profile.categories[type]] : [];
  if (
    initial &&
    "category" in initial &&
    initial.kind === type &&
    !categories.includes(initial.category)
  )
    categories.unshift(initial.category);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const get = (key: string) => String(values.get(key) ?? "").trim();
    const amount = parseAmount(get("amount"));
    if (!amount) {
      setError(t("Geçerli bir tutar girin. Örneğin 1.250,50"));
      return;
    }
    const base = {
      id: initial?.id ?? crypto.randomUUID(),
      amount,
      note: get("note"),
    };
    const date = get("date");
    if (isCash(type) && !get("category")) {
      setError(t("Bir kategori seçin."));
      return;
    }
    if (!isCash(type) && !get("person")) {
      setError(t("Kişi veya kurum adı girin."));
      return;
    }
    const item: Entry = isCash(type)
      ? { ...base, kind: type, date, category: get("category") }
      : {
          ...base,
          kind: type,
          due: date,
          person: get("person"),
          settled: initial && "due" in initial ? initial.settled : null,
        };
    if (
      save(
        item,
        initial ? t("Kayıt güncellendi") : labels[type] + t(" eklendi"),
      )
    ) {
      setError("");
      form.reset();
      finish?.();
    }
  }
  return (
    <form
      className={"entry-form " + (inline ? "inline-form" : "")}
      onSubmit={submit}
    >
      {initial && cash && (
        <label>
          {t("Tür")}
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value === "income" ? "income" : "expense")
            }
          >
            <option value="income">{t("Gelir")}</option>
            <option value="expense">{t("Gider")}</option>
          </select>
        </label>
      )}
      <label>
        {t("Tutar")}
        <div className="control amount">
          <span>{symbol}</span>
          <input
            name="amount"
            aria-label={t("Tutar")}
            data-focus
            autoComplete="off"
            inputMode="decimal"
            onChange={groupAmount}
            onKeyDown={skipSeparator}
            placeholder={t("0,00")}
            defaultValue={initial ? formatAmount(initial.amount) : ""}
            required
            maxLength={18}
          />
        </div>
      </label>
      {cash ? (
        <label>
          {t("Kategori")}
          <div className="control select">
            <select
              aria-label={t("Kategori")}
              name="category"
              key={type}
              required
              defaultValue={
                initial && "category" in initial && initial.kind === type
                  ? initial.category
                  : ""
              }
            >
              <option disabled value="">
                {t("Kategori seçin")}
              </option>
              {categories.map((v) => (
                <option key={v} value={v}>
                  {categoryLabel(v)}
                </option>
              ))}
            </select>
            <ChevronDown />
          </div>
        </label>
      ) : (
        <label>
          {t("Kişi / Kurum Adı")}
          <input
            name="person"
            placeholder={t("Ad girin")}
            required
            maxLength={60}
            defaultValue={initial && "person" in initial ? initial.person : ""}
          />
        </label>
      )}
      <label>
        {cash ? t("Tarih") : t("Vade Tarihi")}
        <input
          name="date"
          type="date"
          min="1000-01-01"
          max="9999-12-31"
          defaultValue={
            initial ? ("date" in initial ? initial.date : initial.due) : today
          }
          required
        />
      </label>
      <label className="description">
        {t("Açıklama")}
        <input
          name="note"
          maxLength={240}
          defaultValue={initial && noteLabel(initial)}
          placeholder={t("Açıklama ekleyin (isteğe bağlı)")}
        />
      </label>
      <div className="flex gap-2 self-end">
        {inline && (
          <button type="button" className="btn" onClick={finish}>
            {t("Vazgeç")}
          </button>
        )}
        <button className="btn primary grow">
          <Check />
          {t("Kaydet")}
        </button>
      </div>
      {error && (
        <p role="alert" className="minus col-span-full">
          {error}
        </p>
      )}
      {cash && !categories.length && (
        <p className="col-span-full">
          {t("Önce Ayarlar’dan kategori ekleyin.")}
        </p>
      )}
    </form>
  );
}
export function QuickEntry() {
  const [kind, setKind] = useState<Kind>("income");
  return (
    <section className="glass panel quick">
      <div className="heading">
        <h2>
          <Zap />
          {t("Hızlı İşlemler")}
        </h2>
      </div>
      <div className="quick-tabs">
        {(Object.keys(labels) as Kind[]).map((k) => (
          <button
            key={k}
            className={"btn " + tone(k)}
            aria-pressed={k === kind}
            onClick={() => setKind(k)}
          >
            <Plus />
            {labels[k]}
          </button>
        ))}
      </div>
      <EntryForm kind={kind} key={kind} />
    </section>
  );
}
export function EntryDialog({
  kind,
  item,
  close,
}: {
  kind: Kind;
  item?: Entry;
  close: () => void;
}) {
  return (
    <Dialog
      title={item ? t("Kaydı düzenle") : addLabel(kind)}
      close={close}
      wide
    >
      <EntryForm kind={kind} initial={item} finish={close} />
    </Dialog>
  );
}
