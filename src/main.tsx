import { t, subscribeLanguage, currentLanguage } from "./i18n.ts";
import {
  StrictMode,
  useSyncExternalStore,
  useEffect,
  useState,
  type PointerEvent,
} from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutGrid,
  ArrowLeftRight,
  HandCoins,
  Wallet,
  ChartColumn,
  History,
  LockKeyhole,
  Settings,
  Moon,
  Sun,
  CalendarDays,
} from "lucide-react";
import "@fontsource-variable/geist";
import "./style.css";
import { Store, useStore, type Page } from "./store";
import { BookStorage } from "./storage/book";
import { UnlockScreen } from "./components/Password";
import { displayDate } from "./domain/model";
import { Profiles } from "./components/Profiles";
import { Overview } from "./pages/Overview";
import { Charts } from "./pages/Charts";
import { HistoryPage } from "./pages/HistoryPage";
import { Records } from "./pages/Records";
import { Preferences } from "./pages/Preferences";

const navigation = () =>
  ({
    overview: [t("Genel Bakış"), LayoutGrid],
    ledger: [t("Gelir - Gider"), ArrowLeftRight],
    receivable: [t("Alacaklar"), HandCoins],
    debt: [t("Borçlar"), Wallet],
    charts: [t("Grafikler"), ChartColumn],
    history: [t("Geçmiş"), History],
    settings: [t("Ayarlar"), Settings],
  }) as const;
function ThemeButton() {
  const { db, commit } = useStore();
  const dark = db.theme === "dark";
  return (
    <button
      className="btn theme"
      title={dark ? t("Açık Tema") : t("Koyu Tema")}
      aria-label={dark ? t("Açık Tema") : t("Koyu Tema")}
      onClick={() => commit((d) => ({ ...d, theme: dark ? "light" : "dark" }))}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
function reflect(e: PointerEvent) {
  if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
  for (const selector of [".glass", "button"]) {
    const el = e.target.closest<HTMLElement>(selector);
    if (!el) continue;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--x", e.clientX - box.left + "px");
    el.style.setProperty("--y", e.clientY - box.top + "px");
  }
}
function App() {
  const nav = navigation();
  const { db, page, navigate, today, protectedBook, lock } = useStore();
  useEffect(() => {
    document.documentElement.dataset.theme = db.theme;
  }, [db.theme]);
  return (
    <div
      onPointerMove={reflect}
      className={page === "overview" ? "overview" : undefined}
    >
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <filter id="refraction" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".017"
              numOctaves="2"
              result="texture"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="texture"
              scale="3"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      <header>
        <div className="wrap top">
          <div className="brand">
            <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
              <path d="M1 9 16 1.5 31 9 16 16.5zM1 16l4.5-2.25L16 19l10.5-5.25L31 16l-15 7.5zM1 23l4.5-2.25L16 26l10.5-5.25L31 23l-15 7.5z" />
            </svg>
            mixora-balance
          </div>
          <nav className="glass" aria-label={t("Ana menü")}>
            {(Object.keys(nav) as Page[]).map((key) => {
              const [label, Icon] = nav[key];
              return (
                <button
                  key={key}
                  aria-current={key === page ? "page" : undefined}
                  onClick={() => {
                    navigate(key);
                    window.scrollTo(0, 0);
                  }}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="flex gap-3 items-center justify-end">
            <Profiles />
            {protectedBook && (
              <button
                className="btn theme lock-button"
                aria-label={t("Uygulamayı kilitle")}
                title={t("Uygulamayı kilitle")}
                onClick={lock}
              >
                <LockKeyhole />
              </button>
            )}
            <ThemeButton />
          </div>
        </div>
      </header>
      <main className="wrap" key={db.active + page}>
        <div className="title">
          <h1>{nav[page][0]}</h1>
          {(page === "overview" || page === "charts") && (
            <div className="date">
              <CalendarDays />
              {displayDate(today, {
                day: "numeric",
                month: "long",
                year: "numeric",
                weekday: "long",
              })}
            </div>
          )}
        </div>
        {page === "overview" ? (
          <Overview />
        ) : page === "charts" ? (
          <Charts />
        ) : page === "history" ? (
          <HistoryPage />
        ) : page === "settings" ? (
          <Preferences />
        ) : (
          <Records section={page} />
        )}
      </main>
    </div>
  );
}
function Root() {
  const language = useSyncExternalStore(subscribeLanguage, currentLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const [storage] = useState(() => {
    try {
      return new BookStorage(localStorage);
    } catch {
      return null;
    }
  });
  const [initial, setInitial] = useState(() => {
    try {
      return storage?.read();
    } catch {
      return null;
    }
  });
  if (!storage || !initial)
    return (
      <main className="wrap">
        <h1>{t("Veriler açılamadı")}</h1>
        <p>
          {t(
            "Yerel kaydın üzerine yazılmadı. Depolama erişimini kontrol edip uygulamayı yeniden açın.",
          )}
        </p>
      </main>
    );
  if (initial === "locked")
    return <UnlockScreen storage={storage} open={setInitial} />;
  return (
    <Store
      initial={initial}
      storage={storage}
      onLock={() => setInitial("locked")}
    >
      <App />
    </Store>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
