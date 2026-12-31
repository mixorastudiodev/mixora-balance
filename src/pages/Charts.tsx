import { t, categoryLabel, locale } from "../i18n.ts";
import { useState } from "react";
import { ChartNoAxesColumn, ChartLine, ChartPie, Scale } from "lucide-react";
import { months, sum, displayDate, offset } from "../domain/model";
import { periodReport } from "../domain/period";
import { useStore } from "../store";

type ChartData = ReturnType<typeof periodReport>;
export function Monthly({ report }: { report?: ChartData }) {
  const { rows, today, money, symbol } = useStore();
  const [selected, setSelected] = useState("");
  const [line, setLine] = useState(!!report);
  const values =
    report?.values ??
    months(today).map((key) => {
      const list = rows.filter((v) => v.date.startsWith(key));
      return {
        key,
        label: displayDate(key + "-01", { month: "short" }),
        income: sum(list, "income"),
        expense: sum(list, "expense"),
      };
    });
  const max = Math.max(400, ...values.flatMap((m) => [m.income, m.expense]));
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(max / 4)));
  const step = Math.ceil(max / 4 / unit) * unit;
  const height = (amount: number) => (amount / (4 * step)) * 100;
  const points = (kind: "income" | "expense") =>
    values
      .map(
        (v, i) =>
          `${((i + 0.5) * 100) / values.length},${100 - height(v[kind])}`,
      )
      .join(" ");
  const compact = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return (
    <section className="glass panel monthly">
      <div className="heading">
        <h2>
          {line ? <ChartLine /> : <ChartNoAxesColumn />}
          {t("Gelir - Gider")}{" "}
          <span className="sub">{report?.unit ?? t("Son 6 Ay")}</span>
        </h2>
        <div className="flex items-center gap-5">
          <div className="legend">
            <i className="plus" /> {t("Gelir")} <i className="minus" />{" "}
            {t("Gider")}
          </div>
          <div
            role="group"
            aria-label={t("Grafik türü")}
            className="chart-mode"
          >
            <button
              className="icon"
              aria-label={t("Çizgi grafiği")}
              title={t("Çizgi grafiği")}
              aria-pressed={line}
              onClick={() => setLine(true)}
            >
              <ChartLine />
            </button>
            <button
              className="icon"
              aria-label={t("Sütun grafiği")}
              title={t("Sütun grafiği")}
              aria-pressed={!line}
              onClick={() => setLine(false)}
            >
              <ChartNoAxesColumn />
            </button>
          </div>
        </div>
      </div>
      {report && !report.selected.length ? (
        <p className="empty">{t("Bu dönemde gelir veya gider yok.")}</p>
      ) : (
        <div className="plot">
          <div className="axis">
            {[4, 3, 2, 1, 0].map((n) => (
              <div key={n}>
                <span>
                  {compact.format((n * step) / 100)} {symbol}
                </span>
              </div>
            ))}
          </div>
          {line && (
            <svg
              className="series"
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polyline className="plus" points={points("income")} />
              <polyline className="minus" points={points("expense")} />
            </svg>
          )}
          <div className="months">
            {values.map((m, i) => (
              <button
                key={m.key}
                onPointerEnter={() => setSelected(m.key)}
                onPointerLeave={() => setSelected("")}
                onFocus={() => setSelected(m.key)}
                onBlur={() => setSelected("")}
                aria-label={
                  m.label +
                  " " +
                  t("Gelir") +
                  " " +
                  money(m.income) +
                  ", " +
                  t("Gider") +
                  " " +
                  money(m.expense)
                }
              >
                {line ? (
                  <>
                    <span
                      className="point plus"
                      style={{ bottom: height(m.income) + "%" }}
                    />
                    <span
                      className="point minus"
                      style={{ bottom: height(m.expense) + "%" }}
                    />
                  </>
                ) : (
                  <>
                    <span
                      className="bar plus"
                      style={{ height: height(m.income) + "%" }}
                    />
                    <span
                      className="bar minus"
                      style={{ height: height(m.expense) + "%" }}
                    />
                  </>
                )}
                {i % Math.ceil(values.length / 7) === 0 && (
                  <span className="month-label">{m.label}</span>
                )}
                {selected === m.key && (
                  <span
                    className="hint"
                    style={
                      values.length === 1
                        ? {}
                        : i < values.length / 2
                          ? { left: 0 }
                          : { right: 0 }
                    }
                  >
                    {m.label}
                    <br />
                    {t("Gelir")} {money(m.income)}
                    <br />
                    {t("Gider")} {money(m.expense)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
const periods = [
  "Son 7 gün",
  "Bu ay",
  "Son 6 ay",
  "Bu yıl",
  "Tüm zamanlar",
  "Özel aralık",
] as const;
type Period = (typeof periods)[number];
export function Charts() {
  const { rows, money, today, profile, summary } = useStore();
  const [period, setPeriod] = useState<Period>("Tüm zamanlar");
  const [custom, setCustom] = useState({
    start: today.slice(0, 7) + "-01",
    end: today,
  });
  const dates = [
    today,
    ...rows.map((r) => r.date),
    ...summary.pending.map((o) => o.due),
  ].sort();
  const ranges = {
    "Son 7 gün": { start: offset(-6, today), end: today },
    "Bu ay": { start: today.slice(0, 7) + "-01", end: today },
    "Son 6 ay": { start: months(today)[0] + "-01", end: today },
    "Bu yıl": { start: today.slice(0, 4) + "-01-01", end: today },
    "Tüm zamanlar": { start: dates[0], end: dates[dates.length - 1] },
    "Özel aralık": custom,
  };
  const range = ranges[period];
  const valid =
    range.start >= "1000-01-01" &&
    range.end <= "9999-12-31" &&
    range.start <= range.end &&
    range.end.length === 10 &&
    range.start.length === 10;
  return (
    <>
      <section className="glass filters periods">
        <div className="flex flex-wrap gap-2">
          {periods.map((p) => (
            <button
              key={p}
              className={"btn " + (period === p ? "primary" : "")}
              aria-pressed={period === p}
              onClick={() => {
                if (p === "Özel aralık") setCustom(range);
                setPeriod(p);
              }}
            >
              {t(p)}
            </button>
          ))}
        </div>
        {(["start", "end"] as const).map((key) => (
          <label key={key}>
            {key === "start" ? t("Başlangıç") : t("Bitiş")}
            <input
              type="date"
              min="1000-01-01"
              max="9999-12-31"
              value={range[key]}
              onChange={(e) => {
                setCustom({ ...range, [key]: e.target.value });
                setPeriod("Özel aralık");
              }}
            />
          </label>
        ))}
      </section>
      {valid ? (
        <PeriodCharts
          report={periodReport(
            rows,
            profile.obligations,
            range.start,
            range.end,
          )}
          money={money}
        />
      ) : (
        <p className="minus text-center" role="alert">
          {t(
            "Geçerli bir tarih aralığı seçin. Başlangıç tarihi bitişten sonra olamaz.",
          )}
        </p>
      )}
    </>
  );
}
function PeriodCharts({
  report,
  money,
}: {
  report: ChartData;
  money: (amount: number) => string;
}) {
  const s = report.summary;
  const groups = new Map<string, number>();
  for (const r of report.selected)
    if (r.kind === "expense")
      groups.set(r.category, (groups.get(r.category) ?? 0) + r.amount);
  return (
    <div className="dashboard charts">
      <Monthly report={report} />
      <section className="glass panel">
        <h2>
          <Scale />
          {t("Dönemin Net Durumu")}
        </h2>
        <div className="row-list">
          {[
            [t("Toplam Gelir"), s.income],
            [t("Toplam Gider"), -s.expense],
            [t("Gelir - Gider"), s.balance],
            [t("Bekleyen Alacaklar"), s.receivable],
            [t("Bekleyen Borçlar"), -s.debt],
            [t("Öngörülen Net Tutar"), s.net],
          ].map(([name, value]) => (
            <div key={name} className="list-row">
              {name}
              <strong className={Number(value) < 0 ? "minus" : "plus"}>
                {money(Number(value))}
              </strong>
            </div>
          ))}
        </div>
        <small className="block mt-5">
          {t("Bekleyen alacak ve borçlar vade tarihine göre gösterilir.")}
        </small>
      </section>
      <section className="glass panel col-span-full">
        <h2>
          <ChartPie />
          {t("Kategoriye Göre Giderler")}
        </h2>
        {Array.from(groups.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([name, amount]) => (
            <div key={name} className="distribution">
              <span>{categoryLabel(name)}</span>
              <div>
                <div style={{ width: (100 * amount) / s.expense + "%" }} />
              </div>
              <small>
                {(amount / s.expense).toLocaleString(locale, {
                  style: "percent",
                  maximumFractionDigits: 1,
                })}
              </small>
              <strong>{money(amount)}</strong>
            </div>
          ))}
        {!groups.size && <p className="empty">{t("Bu dönemde gider yok.")}</p>}
      </section>
    </div>
  );
}
