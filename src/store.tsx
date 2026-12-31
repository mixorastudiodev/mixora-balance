import { t, language, categoryLabel, noteLabel } from "./i18n.ts";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import {
  type Database,
  type Profile,
  type Entry,
  currencies,
  formatAmount,
  iso,
  labels,
  ledger,
  totals,
} from "./domain/model";
import {
  saveMovement,
  deleteMovement,
  restoreMovement,
} from "./domain/history";
import type { BookStorage } from "./storage/book";
import { Dialog } from "./components/Dialog";

type Change = (db: Database) => Database;
type Toast = { id: string; message: string; undo?: Change };
type Confirmation = {
  title: string;
  body: string;
  apply: Change;
  undo?: Change;
  verify?: string;
  action?: string;
  message?: string;
};
export type Page =
  | "overview"
  | "ledger"
  | "receivable"
  | "debt"
  | "charts"
  | "history"
  | "settings";
const context = createContext<ReturnType<typeof useBook> | null>(null);
export function useStore() {
  const store = useContext(context);
  if (!store) throw Error(t("Uygulama başlatılamadı."));
  return store;
}
export function changeProfile(id: string, fn: (p: Profile) => Profile): Change {
  return (db) => {
    if (!db.profiles.some((p) => p.id === id))
      throw Error(t("Profil bulunamadı."));
    return {
      ...db,
      profiles: db.profiles.map((p) => (p.id === id ? fn(p) : p)),
    };
  };
}
export function insertAt<T>(list: T[], index: number, item: T) {
  return [...list.slice(0, index), item, ...list.slice(index)];
}
function useBook(initial: Database, storage: BookStorage, onLock: () => void) {
  const [protectedBook, setProtectedBook] = useState(storage.protected);
  const [db, setDb] = useState(initial),
    current = useRef(initial);
  const [page, navigate] = useState<Page>("overview");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmation, confirm] = useState<Confirmation | null>(null);
  const [error, setError] = useState("");
  const [today, setToday] = useState(() => iso());
  useEffect(() => {
    const tick = () => setToday(iso());
    const timer = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  const profile = db.profiles.find((p) => p.id === db.active)!;
  const rows = useMemo(() => ledger(profile), [profile]);
  const summary = useMemo(
    () => totals(rows, profile.obligations),
    [rows, profile],
  );
  const symbol = currencies[db.currency];
  const money = (amount: number) =>
    (amount < 0 ? "−" : "") +
    (language === "en"
      ? symbol + formatAmount(amount)
      : formatAmount(amount) + " " + symbol);
  const dismiss = (id: string) =>
    setToasts((list) => list.filter((t) => t.id !== id));
  function notify(message: string, undo?: Change) {
    const id = crypto.randomUUID();
    setToasts((list) => [...list.filter((t) => t.undo), { id, message, undo }]);
    setTimeout(() => dismiss(id), undo ? 5000 : 2300);
  }
  function commit(apply: Change, message?: string, undo?: Change) {
    try {
      const next = apply(current.current);
      storage.write(next);
      current.current = next;
      setDb(next);
      if (message) notify(message, undo);
      return true;
    } catch {
      setError(
        t(
          "Değişiklik kaydedilemedi. Depolama alanını ve aynı isimde bir kayıt olup olmadığını kontrol edin. Mevcut veriler korundu.",
        ),
      );
      return false;
    }
  }
  function save(item: Entry, message = t("Kayıt kaydedildi")) {
    return commit(
      changeProfile(profile.id, (p) => saveMovement(p, item)),
      message,
    );
  }
  function deleteItem(item: Entry) {
    const linked = "settled" in item && item.settled;
    const name =
      "person" in item
        ? item.person
        : noteLabel(item) || categoryLabel(item.category);
    confirm({
      title: t("Kaydı sil"),
      body:
        (language === "en"
          ? "Delete the " +
            labels[item.kind].toLowerCase() +
            " entry “" +
            name +
            "” for " +
            money(item.amount) +
            "?"
          : "“" +
            name +
            "” — " +
            money(item.amount) +
            " tutarındaki " +
            labels[item.kind].toLocaleLowerCase("tr") +
            " kaydını silmek istediğinize emin misiniz?") +
        (linked
          ? " " +
            (item.kind === "receivable"
              ? t("Bağlı gelir kaydı da silinecek.")
              : t("Bağlı gider kaydı da silinecek."))
          : ""),
      apply: changeProfile(profile.id, (p) => deleteMovement(p, item)),
      undo: changeProfile(profile.id, (p) => restoreMovement(p, profile, item)),
    });
  }
  return {
    protectedBook,
    lock() {
      storage.lock();
      onLock();
    },
    async updatePassword(current: string, next: string | null) {
      await storage.updatePassword(current, next);
      setProtectedBook(storage.protected);
      notify(next === null ? t("Şifre kaldırıldı") : t("Şifre kaydedildi"));
    },
    db,
    profile,
    rows,
    summary,
    symbol,
    money,
    page,
    navigate,
    today,
    notify,
    commit,
    save,
    deleteItem,
    confirm,
    confirmation,
    error,
    setError,
    toasts,
    dismiss,
    setToasts,
  };
}
export function Store({
  initial,
  storage,
  onLock,
  children,
}: {
  initial: Database;
  storage: BookStorage;
  onLock: () => void;
  children: ReactNode;
}) {
  const book = useBook(initial, storage, onLock);
  const {
    confirmation: c,
    confirm,
    commit,
    error,
    setError,
    toasts,
    dismiss,
    setToasts,
  } = book;
  const [check, setCheck] = useState("");
  function close() {
    confirm(null);
    setCheck("");
  }
  return (
    <context.Provider value={book}>
      {children}
      {c && (
        <Dialog title={c.title} close={close}>
          <p className="copy">{c.body}</p>
          {c.verify && (
            <label>
              {t("Onaylamak için")} {c.verify} {t("yazın")}
              <input
                value={check}
                onChange={(e) => setCheck(e.target.value)}
                autoComplete="off"
              />
            </label>
          )}
          <div className="actions">
            <button data-focus className="btn" onClick={close}>
              {t("Vazgeç")}
            </button>
            <button
              className="btn danger"
              disabled={!!c.verify && check !== c.verify}
              onClick={() => {
                if (c.verify) setToasts([]);
                if (commit(c.apply, c.message ?? t("Kayıt silindi"), c.undo))
                  close();
              }}
            >
              {c.action ?? t("Kalıcı Olarak Sil")}
            </button>
          </div>
        </Dialog>
      )}
      {error && (
        <Dialog title={t("İşlem tamamlanamadı")} close={() => setError("")}>
          <p className="copy flex gap-3">
            <TriangleAlert className="minus" />
            {error}
          </p>
          <div className="actions">
            <button className="btn" data-focus onClick={() => setError("")}>
              {t("Tamam")}
            </button>
          </div>
        </Dialog>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div className="toast" key={toast.id}>
            <CircleCheck className="plus" />
            {toast.message}
            {toast.undo && (
              <button
                onClick={() => {
                  if (
                    toast.undo &&
                    commit(toast.undo, "Kayıtoast geri yüklendi")
                  )
                    dismiss(toast.id);
                }}
              >
                {t("Geri Al")}
              </button>
            )}
          </div>
        ))}
      </div>
    </context.Provider>
  );
}
