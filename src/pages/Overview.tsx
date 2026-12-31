import { t, categoryLabel, noteLabel } from "../i18n.ts";
import { useId, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Wallet,
  Landmark,
  Clock3,
  ChevronRight,
  Check,
  History,
  ShoppingCart,
  BriefcaseBusiness,
  ReceiptText,
  Utensils,
  House,
  Bus,
  Tag,
  type LucideIcon,
} from "lucide-react";
import {
  type DebtReceivable,
  displayDate,
  offset,
  tone,
  settledLabels,
  iso,
} from "../domain/model";
import { useStore } from "../store";
import { QuickEntry } from "../components/Editor";
import { Dialog } from "../components/Dialog";
import { Monthly } from "./Charts";

function Spark({ data }: { data: number[] }) {
  const id = useId();
  const values = data.length > 1 ? data : [0, ...data, 0];
  const low = Math.min(...values),
    range = Math.max(...values) - low;
  const step = 240 / (values.length - 1);
  const y = values.map((n) => (range ? 44 - ((n - low) * 34) / range : 30));
  const path = y.reduce(
    (d, v, i) =>
      i
        ? d +
          " C" +
          (i - 0.55) * step +
          " " +
          y[i - 1] +
          " " +
          (i - 0.45) * step +
          " " +
          v +
          " " +
          i * step +
          " " +
          v
        : "M0 " + v,
    "",
  );
  return (
    <svg
      className="spark"
      viewBox="0 0 240 62"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={path + " L240 62 H0Z"} fill={"url(#" + id + ")"} />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function SummaryCards() {
  const { rows, summary: s, money } = useStore();
  const recent = rows.slice(0, 20).reverse();
  let balance = 0;
  const trend = recent.map(
    (r) => (balance += r.kind === "income" ? r.amount : -r.amount),
  );
  const series = (kind: "income" | "expense") =>
    rows
      .filter((r) => r.kind === kind)
      .slice(0, 14)
      .reverse()
      .map((r) => r.amount);
  const due = (kind: DebtReceivable["kind"]) =>
    s.pending
      .filter((r) => r.kind === kind)
      .slice(0, 14)
      .map((r) => r.amount);
  const cards: [string, LucideIcon, number, string, number[], string][] = [
    [
      t("Net Bakiye"),
      Wallet,
      s.balance,
      "neutral",
      trend,
      t("Son işlemlerdeki bakiye değişimi"),
    ],
    [
      t("Toplam Gelir"),
      ArrowDownLeft,
      s.income,
      "plus",
      series("income"),
      t("Son gelir tutarları"),
    ],
    [
      t("Toplam Gider"),
      ArrowUpRight,
      s.expense,
      "minus",
      series("expense"),
      t("Son gider tutarları"),
    ],
    [
      t("Toplam Alacak"),
      HandCoins,
      s.receivable,
      "plus",
      due("receivable"),
      t("Vade sırasına göre bekleyen alacaklar"),
    ],
    [
      t("Toplam Borç"),
      Landmark,
      s.debt,
      "minus",
      due("debt"),
      t("Vade sırasına göre bekleyen borçlar"),
    ],
  ];
  return (
    <div className="kpis">
      {cards.map(([title, Icon, value, color, data, hint]) => (
        <section className={"glass kpi " + color} key={title} title={hint}>
          <h3>
            <span className="badge">
              <Icon />
            </span>
            {title}
          </h3>
          <strong className={money(value).length > 14 ? "long" : ""}>
            {money(value)}
          </strong>
          <Spark data={data} />
        </section>
      ))}
    </div>
  );
}

function RelativeDate({ day }: { day: string }) {
  const { today } = useStore();
  return (
    <time dateTime={day} title={displayDate(day)}>
      {day === today
        ? t("Bugün")
        : day === offset(1, today)
          ? t("Yarın")
          : day === offset(-1, today)
            ? t("Dün")
            : displayDate(day, {
                day: "numeric",
                month: "long",
                year:
                  day.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
              })}
    </time>
  );
}
function PendingList({ all = false }: { all?: boolean }) {
  const {
    summary: { pending },
    money,
    save,
    today,
  } = useStore();
  if (!pending.length)
    return <p className="empty">{t("Bekleyen alacak veya borç yok.")}</p>;
  return (
    <div className="row-list">
      {pending.slice(0, all ? undefined : 3).map((o) => {
        const Icon = o.kind === "receivable" ? ArrowDownLeft : ArrowUpRight;
        return (
          <div className={"list-row " + tone(o.kind)} key={o.id}>
            <span className="badge">
              <Icon />
            </span>
            <div className="min-w-0">
              <div className="truncate" title={o.person}>
                {o.person}
              </div>
              <small className={o.due < today ? "minus" : ""}>
                <RelativeDate day={o.due} />
              </small>
            </div>
            <strong>{money(o.amount)}</strong>
            <button
              className="settle btn"
              onClick={() =>
                save({ ...o, settled: iso() }, settledLabels[o.kind])
              }
            >
              <Check />
              {settledLabels[o.kind]}
            </button>
          </div>
        );
      })}
    </div>
  );
}
const categoryIcons: Record<string, LucideIcon> = {
  Market: ShoppingCart,
  "Ek gelir": BriefcaseBusiness,
  Maaş: BriefcaseBusiness,
  Fatura: ReceiptText,
  Yemek: Utensils,
  Kira: House,
  Ulaşım: Bus,
};
function Recent() {
  const { rows, money, navigate } = useStore();
  return (
    <section className="glass panel recent">
      <div className="heading">
        <h2>
          <History />
          {t("Son İşlemler")}
        </h2>
        <button className="link" onClick={() => navigate("history")}>
          {t("Tümünü Gör")}
          <ChevronRight />
        </button>
      </div>
      <div className="row-list">
        {rows.slice(0, 5).map((r) => {
          const Icon = Object.hasOwn(categoryIcons, r.category)
            ? categoryIcons[r.category]
            : Tag;
          return (
            <div className="list-row" key={r.id}>
              <span className="badge">
                <Icon />
              </span>
              <div className="min-w-0">
                <div className="truncate" title={noteLabel(r)}>
                  {noteLabel(r) || categoryLabel(r.category)}
                </div>
                <small>
                  {categoryLabel(r.category)} · <RelativeDate day={r.date} />
                </small>
              </div>
              <strong className={tone(r.kind)}>
                {r.kind === "income" ? "+" : "−"}
                {money(r.amount)}
              </strong>
            </div>
          );
        })}
        {!rows.length && (
          <p className="empty">
            {t("İlk işleminizi Hızlı İşlemler’den ekleyin.")}
          </p>
        )}
      </div>
    </section>
  );
}
export function Overview() {
  const [all, setAll] = useState(false);
  return (
    <>
      <SummaryCards />
      <div className="dashboard">
        <QuickEntry />
        <section className="glass panel pending">
          <div className="heading">
            <h2>
              <Clock3 />
              {t("Tahsilat ve Ödemeler")}
            </h2>
            <button className="link" onClick={() => setAll(true)}>
              {t("Tümünü Gör")}
              <ChevronRight />
            </button>
          </div>
          <PendingList />
        </section>
        <Monthly />
        <Recent />
      </div>
      {all && (
        <Dialog
          title={t("Tahsilat ve Ödemeler")}
          close={() => setAll(false)}
          wide
        >
          <PendingList all />
        </Dialog>
      )}
    </>
  );
}
