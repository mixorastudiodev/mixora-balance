import { LanguageSelect } from "../components/LanguageSelect";
import { t, language, categoryLabel, profileLabel } from "../i18n.ts";
import { useRef, useState } from "react";
import {
  DatabaseBackup,
  Download,
  Upload,
  TriangleAlert,
  Tags,
  SlidersHorizontal,
  Trash2,
  Plus,
  Sun,
  Moon,
} from "lucide-react";
import {
  currencies,
  emptyDatabase,
  blankProfile,
  fold,
  type Transaction,
  type Profile,
} from "../domain/model";
import { changeProfile, insertAt, useStore } from "../store";
import { csv, download, parseBackup } from "../storage";
import { PasswordSettings } from "../components/Password";

function CategoryList({ kind }: { kind: Transaction["kind"] }) {
  const { profile, commit, confirm } = useStore();
  const categories = profile.categories[kind];
  const [error, setError] = useState("");
  const update = (fn: (list: string[]) => string[]) =>
    changeProfile(profile.id, (p: Profile) => ({
      ...p,
      categories: { ...p.categories, [kind]: fn(p.categories[kind]) },
    }));
  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name")).trim();
          if (
            !name ||
            categories.some(
              (c) =>
                fold(c) === fold(name) ||
                fold(categoryLabel(c)) === fold(categoryLabel(name)),
            )
          ) {
            setError(t("Benzersiz bir kategori adı girin."));
            return;
          }
          if (commit(update((list) => [...list, name]))) {
            e.currentTarget.reset();
            setError("");
          }
        }}
      >
        <input
          name="name"
          required
          maxLength={60}
          placeholder={
            kind === "income" ? t("Gelir kategorisi") : t("Gider kategorisi")
          }
          aria-label={
            kind === "income" ? t("Gelir kategorisi") : t("Gider kategorisi")
          }
        />
        <button className="btn">
          <Plus />
          {t("Ekle")}
        </button>
      </form>
      {error && (
        <p className="minus" role="alert">
          {error}
        </p>
      )}
      <div className="chips">
        {categories.map((v, i) => (
          <span key={v}>
            {categoryLabel(v)}
            <button
              aria-label={t("Kategoriyi sil") + " · " + categoryLabel(v)}
              className="icon delete"
              onClick={() =>
                confirm({
                  title: t("Kategoriyi sil"),
                  body:
                    "“" +
                    categoryLabel(v) +
                    t(
                      "” kategorisi silinsin mi? Mevcut işlemlerin kategorisi korunacak.",
                    ),
                  apply: update((list) => list.filter((c) => c !== v)),
                  undo: update((list) => insertAt(list, i, v)),
                })
              }
            >
              <Trash2 />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
export function Preferences() {
  const { db, profile, commit, confirm, setError, notify } = useStore();
  const input = useRef<HTMLInputElement>(null);

  async function exportFile(format: "csv" | "json") {
    try {
      if (
        await download(
          format,
          format === "csv"
            ? csv(profile, db.currency)
            : JSON.stringify(db, null, 2),
        )
      )
        notify(t("Dosya kaydedildi"));
    } catch {
      setError(t("Dosya kaydedilemedi. Yazılabilir bir klasör seçin."));
    }
  }
  async function load(file: File) {
    try {
      const next = parseBackup(await file.text());
      confirm({
        title: t("Yedeği içe aktar"),
        body:
          language === "en"
            ? "This backup contains " +
              next.profiles.length +
              (next.profiles.length === 1 ? " profile." : " profiles.") +
              " Importing replaces all profiles, currency and theme. Make a backup first."
            : next.profiles.length +
              " profil içeren bu yedek, mevcut tüm profillerin, temanın ve para biriminin yerini alacak. Önce güncel bir yedek almanız önerilir.",
        verify: t("AKTAR"),
        action: t("İçe Aktar"),
        apply: () => next,
        message: t("Yedek yüklendi"),
      });
    } catch {
      setError(
        t(
          "Geçersiz yedek. mixora-balance uygulamasından alınmış bir JSON dosyası seçin.",
        ),
      );
    }
  }
  return (
    <div className="settings">
      <PasswordSettings />
      <section className="glass panel">
        <h2>
          <SlidersHorizontal />
          {t("Görünüm")}
        </h2>
        <LanguageSelect />
        <small>{t("Dil seçimi tarih ve sayı biçimini de değiştirir.")}</small>
        <div className="flex gap-2">
          {(["dark", "light"] as const).map((theme) => (
            <button
              key={theme}
              className={"btn grow " + (db.theme === theme ? "primary" : "")}
              aria-pressed={db.theme === theme}
              onClick={() => commit((d) => ({ ...d, theme }))}
            >
              {theme === "dark" ? (
                <>
                  <Moon />
                  {t("Koyu Tema")}
                </>
              ) : (
                <>
                  <Sun />
                  {t("Açık Tema")}
                </>
              )}
            </button>
          ))}
        </div>
        <label>
          {t("Para Birimi")}
          <select
            value={db.currency}
            onChange={(e) => {
              const currency = e.target.value;
              if (
                currency === "TRY" ||
                currency === "USD" ||
                currency === "EUR"
              )
                commit((d) => ({ ...d, currency }));
            }}
          >
            {Object.entries(currencies).map(([code, sign]) => (
              <option value={code} key={code}>
                {sign} ({code})
              </option>
            ))}
          </select>
        </label>
        <small>
          {t(
            "Tüm profillerde para birimi simgesi değişir. Tutarlar dönüştürülmez.",
          )}
        </small>
      </section>
      <section className="glass panel categories">
        <h2>
          <Tags />
          {t("Kategori Yönetimi")}
        </h2>
        <CategoryList kind="income" />
        <CategoryList kind="expense" />
      </section>
      <section className="glass panel">
        <h2>
          <DatabaseBackup />
          {t("Veri Yedekleme")}
        </h2>
        <p>
          {t(
            "Başka bir bilgisayara taşınmak için JSON yedeği alın. Tüm profiller, tema ve para birimi bu dosyaya kaydedilir. CSV, yalnızca aktif profili Excel’de incelemek içindir. İki dosya da şifresizdir.",
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => exportFile("json")}>
            <Download />
            {t("JSON Dışa Aktar")}
          </button>
          <button className="btn" onClick={() => input.current?.click()}>
            <Upload />
            {t("JSON İçe Aktar")}
          </button>
          <button className="btn" onClick={() => exportFile("csv")}>
            <Download />
            {t("CSV Dışa Aktar")}
          </button>
        </div>
        <input
          ref={input}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
            e.target.value = "";
          }}
        />
      </section>
      <section className="glass panel risk">
        <h2 className="minus">
          <TriangleAlert />
          {t("Tehlikeli Bölge")}
        </h2>
        <p>
          {t(
            "Sıfırlama işlemleri geri alınamaz. Devam etmeden önce yedek alın.",
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn minus"
            onClick={() =>
              confirm({
                title: t("Aktif profili sıfırla"),
                body:
                  "“" +
                  profileLabel(profile.name) +
                  t(
                    "” profilinin tüm kayıtları ve özel kategorileri silinecek.",
                  ),
                verify: t("SIFIRLA"),
                apply: changeProfile(profile.id, (p) =>
                  blankProfile(p.name, p.id),
                ),
                message: t("Profil sıfırlandı"),
              })
            }
          >
            {t("Aktif Profili Sıfırla")}
          </button>
          <button
            className="btn minus"
            onClick={() =>
              confirm({
                title: t("Tüm verileri sıfırla"),
                body: t(
                  "Tüm profiller ve kayıtlar silinecek. Tema ve para birimi sıfırlanacak. Dil ve şifre değişmeyecek.",
                ),
                verify: t("SIFIRLA"),
                apply: emptyDatabase,
                message: t("Tüm veriler sıfırlandı"),
              })
            }
          >
            {t("Tüm Verileri Sıfırla")}
          </button>
        </div>
      </section>
    </div>
  );
}
