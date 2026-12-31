import { LanguageSelect } from "./LanguageSelect";
import { t, language } from "../i18n.ts";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, LockKeyholeOpen } from "lucide-react";
import type { Database } from "../domain/model";
import { type BookStorage, PasswordError } from "../storage/book";
import { useStore } from "../store";
import { Dialog } from "./Dialog";

function PasswordField({
  name,
  label,
  focus = false,
}: {
  name: "current" | "next" | "repeat";
  label: string;
  focus?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="control password">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={
            name === "current" ? "current-password" : "new-password"
          }
          spellCheck={false}
          autoFocus={focus}
          data-focus={focus || undefined}
          required
        />
        <button
          type="button"
          className="icon"
          aria-label={
            language === "en"
              ? (visible ? "Hide " : "Show ") + label.toLowerCase()
              : label + (visible ? " gizle" : " göster")
          }
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}

export function UnlockScreen({
  storage,
  open,
}: {
  storage: BookStorage;
  open: (db: Database) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("current"));
    setBusy(true);
    setError("");
    try {
      open(await storage.unlock(password));
    } catch (e) {
      setError(
        e instanceof PasswordError
          ? t("Şifre yanlış veya kayıt açılamadı. Tekrar deneyin.")
          : t("Veriler açılamadı. Uygulamayı yeniden başlatın."),
      );
      form.reset();
      form.querySelector("input")?.focus();
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="unlock">
      <form className="glass panel password-form" onSubmit={submit}>
        <span className="badge">
          <LockKeyhole />
        </span>
        <h1>mixora-balance</h1>
        <p>{t("Kayıtlarınıza erişmek için şifrenizi girin.")}</p>
        <PasswordField name="current" label={t("Şifre")} focus />
        {error && (
          <p role="alert" className="minus">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? t("Açılıyor…") : t("Kilidi Aç")}
        </button>
        <LanguageSelect />
      </form>
    </main>
  );
}

export function PasswordSettings() {
  const { protectedBook, updatePassword } = useStore();
  const [mode, setMode] = useState<"set" | "remove" | null>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const title =
    mode === "remove"
      ? t("Şifreyi Kaldır")
      : protectedBook
        ? t("Şifreyi Değiştir")
        : t("Şifre Belirle");
  function close() {
    if (!busy) {
      setMode(null);
      setError("");
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const next = mode === "remove" ? null : String(fields.get("next"));
    if (next !== null) {
      if (next.trim().length < 8) {
        setError(t("En az 8 karakterli bir şifre girin."));
        return;
      }
      if (next !== fields.get("repeat")) {
        setError(t("Şifreler eşleşmiyor."));
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      await updatePassword(String(fields.get("current") ?? ""), next);
      setMode(null);
    } catch (e) {
      setError(
        e instanceof PasswordError
          ? t("Mevcut şifre yanlış.")
          : t("Değişiklik kaydedilemedi. Önceki ayarlar korundu."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="glass panel security col-span-full">
        <div>
          <h2>
            {protectedBook ? <LockKeyhole /> : <LockKeyholeOpen />}
            {t("Uygulama Şifresi")}
          </h2>
          <p>
            {protectedBook
              ? t(
                  "Açılışta şifre istenir. Tüm profillerin yerel kayıtları şifrelenir.",
                )
              : t("İsteğe bağlı bir şifreyle tüm profillerinizi koruyun.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {protectedBook && (
            <button className="btn minus" onClick={() => setMode("remove")}>
              {t("Şifreyi Kaldır")}
            </button>
          )}
          <button className="btn primary" onClick={() => setMode("set")}>
            {protectedBook ? t("Şifreyi Değiştir") : t("Şifre Belirle")}
          </button>
        </div>
      </section>
      {mode && (
        <Dialog title={title} close={close}>
          <form className="password-form" onSubmit={submit}>
            {protectedBook && (
              <PasswordField name="current" label={t("Mevcut şifre")} focus />
            )}
            {mode === "set" ? (
              <>
                <PasswordField
                  name="next"
                  label={t("Yeni şifre")}
                  focus={!protectedBook}
                />
                <PasswordField name="repeat" label={t("Yeni şifre (tekrar)")} />
                <p>
                  {t(
                    "En az 8 karakter kullanın. Şifrenizi unutursanız kayıtlarınızı kurtaramazsınız. JSON ve CSV yedekleri şifresizdir.",
                  )}
                </p>
              </>
            ) : (
              <p>
                {t(
                  "Uygulama şifre sormadan açılacak ve bu cihazdaki kayıtlar şifresiz saklanacak.",
                )}
              </p>
            )}
            {error && (
              <p className="minus" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={close}
              >
                {t("Vazgeç")}
              </button>
              <button
                className={"btn " + (mode === "remove" ? "danger" : "primary")}
                disabled={busy}
              >
                {busy
                  ? t("Kaydediliyor…")
                  : mode === "remove"
                    ? t("Şifreyi Kaldır")
                    : t("Kaydet")}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
