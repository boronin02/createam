"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { securityApi } from "@/entities/security/api/securityApi";
import type {
  Security,
  SecurityHistoryItem,
  SecurityPriceChange,
} from "@/entities/security/model/types";
import styles from "./securities.module.scss";

type SyncAction = "all" | "market" | "bonds";
type FilterType = "Все" | "Акции" | "ETF" | "Облигации";
type Period = "1d" | "1w" | "1m" | "1y" | "5y";

const formatPrice = (value: number, currency = "RUB") =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value ?? 0);

const formatNumber = (value: number) =>
  new Intl.NumberFormat("ru-RU").format(value ?? 0);

const formatDateLabel = (value: string) => {
  if (!value) return "";
  if (value.includes(" ")) {
    const [datePart, timePart] = value.split(" ");
    const [year, month, day] = datePart.split("-");
    const [hour, minute] = timePart.split(":");
    return `${day}.${month}.${year} ${hour}:${minute}`;
  }
  const [year, month, day] = value.split("-");
  return `${day}.${month}.${year}`;
};

const getToken = () =>
  typeof window !== "undefined" ? localStorage.getItem("token") : null;

const getSecurityCategory = (typeName: string): FilterType => {
  const type = (typeName || "").toLowerCase();
  if (type.includes("облигац")) return "Облигации";
  if (type.includes("etf") || type.includes("пиф")) return "ETF";
  return "Акции";
};

const PERIODS: {
  key: Period;
  label: string;
  days: number;
  interval: string;
}[] = [
  { key: "1d", label: "1 день", days: 1, interval: "1" },
  { key: "1w", label: "Неделя", days: 7, interval: "60" },
  { key: "1m", label: "Месяц", days: 30, interval: "24" },
  { key: "1y", label: "Год", days: 365, interval: "7" },
  { key: "5y", label: "5 лет", days: 365 * 5, interval: "31" },
];

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const periodRange = (period: Period) => {
  const p = PERIODS.find((x) => x.key === period)!;
  const till = new Date();
  const from = new Date();

  if (period === "1d") {
    from.setDate(from.getDate() - 1);
  } else {
    from.setDate(from.getDate() - p.days);
  }

  return { from: isoDate(from), till: isoDate(till) };
};

const PAGE_SIZE = 10;

export default function SecuritiesPage() {
  const [securities, setSecurities] = useState<Security[]>([]);
  const [selectedSecurity, setSelectedSecurity] = useState<Security | null>(
    null,
  );
  const [history, setHistory] = useState<SecurityHistoryItem[]>([]);
  const [priceChange, setPriceChange] = useState<SecurityPriceChange | null>(
    null,
  );

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("Все");
  const [period, setPeriod] = useState<Period>("1d");

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [syncing, setSyncing] = useState<SyncAction | null>(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, filter]);

  const loadSecurities = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setSecurities([]);
      setError("Войди в аккаунт, чтобы загрузить каталог ценных бумаг.");
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const data = await securityApi.getAll(token);
      setSecurities(data);
    } catch (err) {
      console.error("Ошибка загрузки бумаг:", err);
      setError("Не удалось загрузить бумаги. Проверь авторизацию.");
      setSecurities([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSecurities();
  }, [loadSecurities]);

  const loadChartData = useCallback(async (security: Security, p: Period) => {
    const token = getToken();
    if (!token) return;

    const { from, till } = periodRange(p);
    const periodConfig = PERIODS.find((x) => x.key === p)!;

    try {
      setHistoryLoading(true);
      setHistory([]);
      setPriceChange(null);

      const [historyData, changeData] = await Promise.all([
        securityApi.getHistory(security.ticker, token, {
          from,
          till,
          interval: periodConfig.interval,
        }),
        securityApi.getPriceChange(security.ticker, from, till, token),
      ]);

      setHistory(historyData);
      setPriceChange(changeData);
    } catch (err) {
      console.error("Ошибка данных графика:", err);
      setError("Не удалось загрузить данные графика.");
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const handleSelectSecurity = async (security: Security) => {
    const token = getToken();
    if (!token) {
      setError("Необходимо авторизоваться.");
      return;
    }

    if (selectedSecurity?.idSecurity === security.idSecurity) {
      setSelectedSecurity(null);
      setHistory([]);
      setPriceChange(null);
      return;
    }

    setSelectedSecurity(security);
    setHistory([]);
    setPriceChange(null);
    setPeriod("1d");
    setError("");
    setHistoryLoading(true);

    const { from, till } = periodRange("1d");
    const periodConfig = PERIODS.find((x) => x.key === "1d")!;

    try {
      const [details, historyData, changeData] = await Promise.all([
        securityApi.getByTicker(security.ticker, token),
        securityApi.getHistory(security.ticker, token, {
          from,
          till,
          interval: periodConfig.interval,
        }),
        securityApi.getPriceChange(security.ticker, from, till, token),
      ]);
      setSelectedSecurity(details);
      setHistory(historyData);
      setPriceChange(changeData);
    } catch (err) {
      console.error("Ошибка загрузки бумаги:", err);
      setError(`Не удалось загрузить данные ${security.ticker}.`);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handlePeriodChange = async (p: Period) => {
    setPeriod(p);
    if (selectedSecurity) {
      await loadChartData(selectedSecurity, p);
    }
  };

  const closeDetails = () => {
    setSelectedSecurity(null);
    setHistory([]);
    setPriceChange(null);
  };

  const statistics = useMemo(() => {
    const stocks = securities.filter(
      (i) => getSecurityCategory(i.typeName) === "Акции",
    ).length;
    const etfs = securities.filter(
      (i) => getSecurityCategory(i.typeName) === "ETF",
    ).length;
    const bonds = securities.filter(
      (i) => getSecurityCategory(i.typeName) === "Облигации",
    ).length;
    return { stocks, etfs, bonds };
  }, [securities]);

  const filteredSecurities = useMemo(() => {
    const query = search.trim().toLowerCase();
    return securities.filter((s) => {
      const matchesSearch =
        !query ||
        [s.ticker, s.name, s.isin, s.issuerName, s.typeName]
          .filter(Boolean)
          .some((v) => v.toLowerCase().includes(query));
      const matchesFilter =
        filter === "Все" || getSecurityCategory(s.typeName) === filter;
      return matchesSearch && matchesFilter;
    });
  }, [securities, search, filter]);

  const visibleSecurities = useMemo(() => {
    return filteredSecurities.slice(0, visibleCount);
  }, [filteredSecurities, visibleCount]);

  const hasMore = visibleCount < filteredSecurities.length;

  const handleShowMore = () => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  };

  const handleSync = async (action: SyncAction) => {
    const token = getToken();
    if (!token) return setError("Необходимо авторизоваться.");
    try {
      setSyncing(action);
      setError("");
      setMessage("");
      const result =
        action === "market"
          ? await securityApi.syncMarket(token)
          : action === "bonds"
            ? await securityApi.syncBonds(token)
            : await securityApi.sync(token);
      setMessage(result);
      await loadSecurities();
    } catch (err) {
      console.error("Ошибка синхронизации:", err);
      setError("Не удалось выполнить синхронизацию.");
    } finally {
      setSyncing(null);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Ценные бумаги</h1>
          </div>
        </header>

        {error && <div className={styles.errorMessage}>{error}</div>}
        {message && <div className={styles.successMessage}>{message}</div>}

        <section className={styles.statsGrid}>
          <article className={styles.statCard}>
            <span>Всего инструментов</span>
            <strong>{formatNumber(securities.length)}</strong>
          </article>
          <article className={styles.statCard}>
            <span>Акции</span>
            <strong>{formatNumber(statistics.stocks)}</strong>
          </article>
          <article className={styles.statCard}>
            <span>ETF</span>
            <strong>{formatNumber(statistics.etfs)}</strong>
          </article>
          <article className={styles.statCard}>
            <span>Облигации</span>
            <strong>{formatNumber(statistics.bonds)}</strong>
          </article>
        </section>

        <section className={styles.catalogPanel}>
          <div className={styles.catalogHeader}>
            <div>
              <h2>Каталог инструментов</h2>
            </div>
          </div>

          <input
            className={styles.searchInput}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по тикеру, названию, ISIN или эмитенту..."
          />

          <div className={styles.filterTabs}>
            {(["Все", "Акции", "ETF", "Облигации"] as FilterType[]).map(
              (item) => (
                <button
                  key={item}
                  className={
                    filter === item ? styles.activeFilter : styles.filterButton
                  }
                  onClick={() => setFilter(item)}
                >
                  {item}
                </button>
              ),
            )}
          </div>

          {loading ? (
            <div className={styles.emptyState}>Загрузка каталога...</div>
          ) : filteredSecurities.length === 0 ? (
            <div className={styles.emptyState}>
              <strong>Инструменты не найдены</strong>
              <p>
                {securities.length === 0
                  ? "В каталоге пока нет данных. Попробуй синхронизировать инструменты."
                  : "Измени поисковый запрос или категорию."}
              </p>
            </div>
          ) : (
            <>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Инструмент</th>
                      <th>Тип</th>
                      <th>Цена</th>
                      <th>Изменение</th>
                      <th>Эмитент</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSecurities.map((security) => {
                      const category = getSecurityCategory(security.typeName);
                      const isSelected =
                        selectedSecurity?.idSecurity === security.idSecurity;

                      return (
                        <SecurityRow
                          key={security.idSecurity}
                          security={security}
                          category={category}
                          isSelected={isSelected}
                          onSelect={() => void handleSelectSecurity(security)}
                          history={history}
                          historyLoading={historyLoading}
                          priceChange={priceChange}
                          period={period}
                          onPeriodChange={handlePeriodChange}
                          onClose={closeDetails}
                        />
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {hasMore && (
                <div className={styles.showMoreWrapper}>
                  <button
                    className={styles.showMoreButton}
                    onClick={handleShowMore}
                  >
                    Показать ещё{" "}
                    {Math.min(
                      PAGE_SIZE,
                      filteredSecurities.length - visibleCount,
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function SecurityRow({
  security,
  category,
  isSelected,
  onSelect,
  history,
  historyLoading,
  priceChange,
  period,
  onPeriodChange,
  onClose,
}: {
  security: Security;
  category: string;
  isSelected: boolean;
  onSelect: () => void;
  history: SecurityHistoryItem[];
  historyLoading: boolean;
  priceChange: SecurityPriceChange | null;
  period: Period;
  onPeriodChange: (p: Period) => void;
  onClose: () => void;
}) {
  return (
    <>
      <tr
        onClick={onSelect}
        className={isSelected ? styles.rowActive : ""}
        style={{ cursor: "pointer" }}
      >
        <td>
          <div className={styles.instrument}>
            <strong>{security.ticker}</strong>
            <span>{security.name}</span>
          </div>
        </td>
        <td>
          <span className={styles.typeBadge}>{category}</span>
        </td>
        <td className={styles.price}>
          {formatPrice(security.currentPrice, security.currencyCode)}
        </td>
        <td>
          <span
            className={
              security.dailyChangePercent > 0
                ? styles.positive
                : security.dailyChangePercent < 0
                  ? styles.negative
                  : styles.neutral
            }
          >
            {security.dailyChangePercent > 0 ? "+" : ""}
            {security.dailyChangePercent.toFixed(2)}%
          </span>
        </td>
        <td className={styles.issuer}>{security.issuerName || "—"}</td>
        <td>
          <span className={styles.detailsButton}>
            {isSelected ? "Свернуть ↑" : "Открыть →"}
          </span>
        </td>
      </tr>

      {isSelected && (
        <tr>
          <td colSpan={6} className={styles.detailsCell}>
            <SecurityDetails
              security={security}
              history={history}
              historyLoading={historyLoading}
              priceChange={priceChange}
              period={period}
              onPeriodChange={onPeriodChange}
              onClose={onClose}
            />
          </td>
        </tr>
      )}
    </>
  );
}

function SecurityDetails({
  security,
  history,
  historyLoading,
  priceChange,
  period,
  onPeriodChange,
  onClose,
}: {
  security: Security;
  history: SecurityHistoryItem[];
  historyLoading: boolean;
  priceChange: SecurityPriceChange | null;
  period: Period;
  onPeriodChange: (p: Period) => void;
  onClose: () => void;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const points = useMemo(
    () => history.filter((i) => Number.isFinite(i.close)),
    [history],
  );

  useEffect(() => {
    setHoverIndex(null);
  }, [period, security.ticker]);

  const closes = points.map((p) => p.close);
  const min = closes.length ? Math.min(...closes) : 0;
  const max = closes.length ? Math.max(...closes) : 0;
  const padding = (max - min) * 0.08 || max * 0.01 || 1;
  const yMin = min - padding;
  const yMax = max + padding;
  const range = yMax - yMin || 1;

  const W = 100;
  const H = 100;
  const last = points[points.length - 1]?.close ?? 0;
  const lastY = H - ((last - yMin) / range) * H;

  const line = points
    .map((p, i) => {
      const x = points.length === 1 ? W / 2 : (i / (points.length - 1)) * W;
      const y = H - ((p.close - yMin) / range) * H;
      return `${x},${y}`;
    })
    .join(" ");

  const area = points.length
    ? `0,${H} ` +
      points
        .map((p, i) => {
          const x = points.length === 1 ? W / 2 : (i / (points.length - 1)) * W;
          const y = H - ((p.close - yMin) / range) * H;
          return `${x},${y}`;
        })
        .join(" ") +
      ` ${W},${H}`
    : "";

  const isPositive = security.dailyChangePercent >= 0;
  const priceLabel = formatPrice(
    last || security.currentPrice,
    security.currencyCode,
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!chartRef.current || points.length === 0) return;

    const rect = chartRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, x / rect.width));

    const index = Math.round(percent * (points.length - 1));
    setHoverIndex(index);
  };

  const handleMouseLeave = () => {
    setHoverIndex(null);
  };

  const hoveredPoint = hoverIndex !== null ? points[hoverIndex] : null;
  const hoverX =
    hoverIndex !== null
      ? (hoverIndex / Math.max(1, points.length - 1)) * 100
      : 0;
  const hoverY = hoveredPoint
    ? H - ((hoveredPoint.close - yMin) / range) * H
    : 0;

  const periodPositive = (priceChange?.changePercent ?? 0) >= 0;

  return (
    <div className={styles.expandedContent}>
      <div className={styles.instrumentCard}>
        <div className={styles.instrumentHead}>
          <div className={styles.logo}>{security.ticker.slice(0, 2)}</div>
          <div>
            <div className={styles.instrumentMeta}>
              <span>{security.ticker}</span>
              <span className={styles.dot}>•</span>
              <span>{security.isin}</span>
            </div>
            <h2 className={styles.instrumentName}>{security.name}</h2>
          </div>
          <button className={styles.closeButton} onClick={onClose}>
            Закрыть
          </button>
        </div>

        <p className={styles.instrumentDesc}>
          Цена {security.typeName.toLowerCase()} {security.name} на сегодня{" "}
          {new Date().toLocaleDateString("ru-RU")} составляет{" "}
          <strong>
            {formatPrice(security.currentPrice, security.currencyCode)}
          </strong>
          . Изменение за день:{" "}
          <span className={isPositive ? styles.positive : styles.negative}>
            {security.dailyChangePercent > 0 ? "+" : ""}
            {security.dailyChangePercent.toFixed(2)}%
          </span>{" "}
          ({formatPrice(security.dailyChangeRub, security.currencyCode)}).
        </p>

        <div className={styles.instrumentStats}>
          <div>
            <span>Изменение за день</span>
            <strong className={isPositive ? styles.positive : styles.negative}>
              {security.dailyChangePercent > 0 ? "+" : ""}
              {security.dailyChangePercent.toFixed(2)}%
            </strong>
          </div>
          <div>
            <span>Эмитент</span>
            <strong>{security.issuerName || "—"}</strong>
          </div>
          <div>
            <span>Тип</span>
            <strong>{security.typeName}</strong>
          </div>
          <div>
            <span>Валюта</span>
            <strong>{security.currencyCode}</strong>
          </div>
        </div>
      </div>

      <div className={styles.chartSection}>
        <div className={styles.chartTitleRow}>
          <h2 className={styles.chartTitle}>
            График стоимости {security.typeName.toLowerCase()}{" "}
            {security.name.split(" ")[0]}
          </h2>

          {priceChange && (
            <div
              className={`${styles.periodYieldBadge} ${
                periodPositive ? styles.positiveBadge : styles.negativeBadge
              }`}
            >
              <span>Доходность за период</span>
              <strong>
                {priceChange.changePercent > 0 ? "+" : ""}
                {priceChange.changePercent.toFixed(2)}%
              </strong>
              <em>
                {priceChange.changeRub > 0 ? "+" : ""}
                {formatPrice(priceChange.changeRub, security.currencyCode)}
              </em>
            </div>
          )}
        </div>

        <div className={styles.periodTabs}>
          {PERIODS.map((p) => (
            <button
              key={p.key}
              className={
                period === p.key ? styles.periodActive : styles.periodButton
              }
              onClick={() => onPeriodChange(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {historyLoading ? (
          <div className={styles.emptyState}>Загрузка графика...</div>
        ) : points.length === 0 ? (
          <div className={styles.emptyState}>
            Нет данных за выбранный период.
          </div>
        ) : (
          <div className={styles.chartWrap}>
            <div className={styles.yAxis}>
              {[0, 1, 2, 3, 4].map((i) => {
                const value = yMax - (i / 4) * range;
                return (
                  <span key={i}>
                    {formatPrice(value, security.currencyCode)}
                  </span>
                );
              })}
            </div>

            <div
              className={styles.chartBody}
              ref={chartRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
            >
              <svg
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                className={styles.chartSvg}
                role="img"
                aria-label="График цены"
              >
                {[0, 25, 50, 75, 100].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2={W}
                    y2={y}
                    className={styles.gridLine}
                  />
                ))}

                <polygon points={area} className={styles.chartArea} />
                <polyline points={line} className={styles.chartLine} />
                <line
                  x1="0"
                  y1={lastY}
                  x2={W}
                  y2={lastY}
                  className={styles.currentPriceLine}
                />

                {hoveredPoint && (
                  <>
                    <line
                      x1={hoverX}
                      y1={0}
                      x2={hoverX}
                      y2={H}
                      className={styles.crosshairLine}
                    />
                    <circle
                      cx={hoverX}
                      cy={hoverY}
                      r="1.5"
                      className={styles.crosshairDot}
                    />
                  </>
                )}
              </svg>

              {!hoveredPoint && (
                <div
                  className={styles.currentPriceLabel}
                  style={{ top: `calc(${(lastY / H) * 100}% - 10px)` }}
                >
                  {priceLabel}
                </div>
              )}

              {hoveredPoint && (
                <div
                  className={styles.tooltip}
                  style={{
                    left: `${hoverX}%`,
                    top: `${(hoverY / H) * 100}%`,
                    transform: `translate(${
                      hoverX > 50 ? "-105%" : "5%"
                    }, -50%)`,
                  }}
                >
                  <div className={styles.tooltipDate}>
                    {formatDateLabel(hoveredPoint.begin)}
                  </div>
                  <div className={styles.tooltipRow}>
                    <span>Закрытие</span>
                    <strong>
                      {formatPrice(hoveredPoint.close, security.currencyCode)}
                    </strong>
                  </div>
                  <div className={styles.tooltipRow}>
                    <span>Открытие</span>
                    <strong>
                      {formatPrice(hoveredPoint.open, security.currencyCode)}
                    </strong>
                  </div>
                  <div className={styles.tooltipRow}>
                    <span>Макс / Мин</span>
                    <strong>
                      {hoveredPoint.high.toFixed(2)} /{" "}
                      {hoveredPoint.low.toFixed(2)}
                    </strong>
                  </div>
                  <div className={styles.tooltipRow}>
                    <span>Объём</span>
                    <strong>{formatNumber(hoveredPoint.volume)}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {points.length > 0 && (
          <div className={styles.chartDates}>
            <span>{formatDateLabel(points[0].begin)}</span>
            <span>{formatDateLabel(points[points.length - 1].begin)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
