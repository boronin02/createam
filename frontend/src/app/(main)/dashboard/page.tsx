"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { axiosInstance } from "@/shared/api/axiosInstance";
import styles from "./dashboard.module.scss";

// --- Типы, соответствующие API ---
type Account = {
  idAccount: number;
  accountNumber: string;
  name: string;
  currencyCode: string;
};

type PortfolioItem = {
  idAccount: number;
  accountNumber: string;
  idSecurity: number;
  ticker: string;
  securityName: string;
  quantity: number;
  averagePurchasePrice: number;
  currentPrice: number;
  currentValue: number;
  unrealizedPnl: number;
};

type PortfolioSummary = {
  totalAssets: number;
  totalValue: number;
  totalPnl: number;
  yieldRub: number;
  yieldPercent: number;
};

// --- Форматтеры ---
const formatMoney = (value: number | null | undefined, currency = "RUB") => {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: currency || "RUB",
    maximumFractionDigits: 2,
  }).format(value);
};

const formatPercent = (value: number | null | undefined) => {
  if (value === null || value === undefined) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
};

export default function Dashboard() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState("");

  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);

  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingPortfolio, setLoadingPortfolio] = useState(false);
  const [error, setError] = useState("");

  const selectedAccount = accounts.find(
    (account) => String(account.idAccount) === accountId,
  );

  // 1. Загрузка счетов
  const loadAccounts = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setError("Для просмотра Dashboard необходимо авторизоваться.");
      setLoadingAccounts(false);
      return;
    }

    try {
      setError("");
      const response = await axiosInstance.get<Account[]>("/api/accounts", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const list = Array.isArray(response.data) ? response.data : [];
      setAccounts(list);

      if (list.length > 0) {
        setAccountId((current) => current || String(list[0].idAccount));
      }
    } catch (err) {
      console.error("Dashboard accounts error:", err);
      setError("Не удалось загрузить счета. Проверь авторизацию.");
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  // 2. Загрузка портфеля и сводки
  const loadPortfolio = useCallback(async (id: string) => {
    const token = localStorage.getItem("token");
    if (!token || !id) return;

    setLoadingPortfolio(true);
    setError("");

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [portfolioResult, summaryResult] = await Promise.all([
        axiosInstance.get<PortfolioItem[]>(`/api/portfolio/${id}`, { headers }),
        axiosInstance.get<PortfolioSummary>(`/api/portfolio/${id}/summary`, {
          headers,
        }),
      ]);

      // Явное логирование, чтобы точно видеть, что пришло
      console.log("PORTFOLIO DATA:", portfolioResult.data);
      console.log("SUMMARY DATA:", summaryResult.data);

      setPortfolio(
        Array.isArray(portfolioResult.data) ? portfolioResult.data : [],
      );
      setSummary(summaryResult.data);
    } catch (err) {
      console.error("Dashboard portfolio error:", err);
      setPortfolio([]);
      setSummary(null);
      setError("Не удалось загрузить портфель выбранного счёта.");
    } finally {
      setLoadingPortfolio(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    if (accountId) loadPortfolio(accountId);
  }, [accountId, loadPortfolio]);

  // 3. Распределение активов для диаграммы
  const allocation = useMemo(() => {
    const values = portfolio
      .map((item) => ({
        name: item.securityName || item.ticker,
        value: item.currentValue,
      }))
      .filter((item) => item.value > 0);

    const total = values.reduce((sum, item) => sum + item.value, 0);

    return values.map((item) => ({
      ...item,
      percent: total > 0 ? (item.value / total) * 100 : 0,
    }));
  }, [portfolio]);

  const allocationGradient = useMemo(() => {
    if (!allocation.length) return "conic-gradient(#293244 0% 100%)";

    const colors = [
      "#8b5cf6",
      "#38bdf8",
      "#34d399",
      "#f59e0b",
      "#f472b6",
      "#818cf8",
    ];

    let current = 0;
    const parts = allocation.map((item, index) => {
      const start = current;
      current += item.percent;
      return `${colors[index % colors.length]} ${start}% ${current}%`;
    });

    return `conic-gradient(${parts.join(", ")})`;
  }, [allocation]);

  const refresh = () => {
    if (accountId) loadPortfolio(accountId);
    else loadAccounts();
  };

  const currency = selectedAccount?.currencyCode || "RUB";

  // 4. Значения для карточек
  // Читаем напрямую из summary, так как API вернул правильные ключи
  const totalValue = summary?.totalValue ?? null;
  const profit = summary?.yieldRub ?? null;
  const profitPercent = summary?.yieldPercent ?? null;
  const totalAssets = summary?.totalAssets ?? null;

  return (
    <main className={styles.dashboard}>
      <header className={styles.header}>
        <div className={styles.headerActions}>
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            disabled={loadingAccounts || accounts.length === 0}
            aria-label="Выбрать счёт"
          >
            {accounts.length === 0 && <option value="">Нет счетов</option>}
            {accounts.map((account) => (
              <option key={account.idAccount} value={account.idAccount}>
                {account.name || account.accountNumber}
              </option>
            ))}
          </select>

          <button
            className={styles.refreshButton}
            onClick={refresh}
            disabled={loadingPortfolio || loadingAccounts}
            aria-label="Обновить данные"
          >
            ↻
          </button>
        </div>
      </header>

      {error && <div className={styles.error}>{error}</div>}

      {loadingAccounts ? (
        <div className={styles.loading}>Загрузка счетов...</div>
      ) : accounts.length === 0 ? (
        <section className={styles.empty}>
          <div className={styles.emptyIcon}>＋</div>
          <h2>Пока нет инвестиционных счетов</h2>
          <p>Создай счёт, чтобы начать отслеживать свой портфель.</p>
          <Link href="/accounts" className={styles.primaryButton}>
            Перейти к счетам
          </Link>
        </section>
      ) : (
        <>
          <section className={styles.welcome}>
            <div>
              <span className={styles.muted}>Текущий счёт</span>
              <h2>{selectedAccount?.name || selectedAccount?.accountNumber}</h2>
              <span className={styles.accountNumber}>
                {selectedAccount?.accountNumber || "Инвестиционный счёт"}
              </span>
            </div>
          </section>

          <section className={styles.stats}>
            <article className={styles.statCard}>
              <span className={styles.statLabel}>Стоимость портфеля</span>
              <strong>{formatMoney(totalValue, currency)}</strong>
            </article>

            <article className={styles.statCard}>
              <span className={styles.statLabel}>Прибыль / убыток</span>
              <strong
                className={
                  profit === null
                    ? ""
                    : profit >= 0
                      ? styles.positive
                      : styles.negative
                }
              >
                {formatMoney(profit, currency)}
              </strong>
            </article>

            <article className={styles.statCard}>
              <span className={styles.statLabel}>Доходность</span>
              <strong
                className={
                  profitPercent === null
                    ? ""
                    : profitPercent >= 0
                      ? styles.positive
                      : styles.negative
                }
              >
                {formatPercent(profitPercent)}
              </strong>
            </article>

            <article className={styles.statCard}>
              <span className={styles.statLabel}>Количество активов</span>
              <strong>{totalAssets !== null ? totalAssets : "—"}</strong>
            </article>
          </section>

          <section className={styles.contentGrid}>
            <article className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h3>Состав портфеля</h3>
                  <p>Активы на выбранном счёте</p>
                </div>
                <Link href="/portfolio">Открыть портфель →</Link>
              </div>

              {loadingPortfolio ? (
                <div className={styles.loading}>Загрузка портфеля...</div>
              ) : portfolio.length > 0 ? (
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Актив</th>
                        <th>Тикер</th>
                        <th>Количество</th>
                        <th>Стоимость</th>
                      </tr>
                    </thead>
                    <tbody>
                      {portfolio.slice(0, 7).map((item) => (
                        <tr key={item.idSecurity}>
                          <td className={styles.assetName}>
                            {item.securityName}
                          </td>
                          <td>{item.ticker}</td>
                          <td>
                            {item.quantity?.toLocaleString("ru-RU") ?? "—"}
                          </td>
                          <td>{formatMoney(item.currentValue, currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className={styles.noData}>
                  <strong>Пока нет данных о составе портфеля</strong>
                  <Link href="/securities">Посмотреть бумаги →</Link>
                </div>
              )}
            </article>

            <article className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h3>Распределение активов</h3>
                  <p>По стоимости позиций</p>
                </div>
              </div>

              {allocation.length > 0 ? (
                <>
                  <div className={styles.donutArea}>
                    <div
                      className={styles.donut}
                      style={{ background: allocationGradient }}
                    >
                      <div className={styles.donutInner}>
                        <span>Активов</span>
                        <strong>{allocation.length}</strong>
                      </div>
                    </div>
                  </div>

                  <div className={styles.legend}>
                    {allocation.slice(0, 6).map((item, index) => (
                      <div
                        className={styles.legendItem}
                        key={item.name + index}
                      >
                        <span className={styles.legendName}>
                          <i className={styles[`color${index % 6}`]} />
                          {item.name}
                        </span>
                        <strong>{item.percent.toFixed(1)}%</strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className={styles.noData}>
                  <strong>Недостаточно данных</strong>
                </div>
              )}
            </article>
          </section>

          <section className={styles.bottomGrid}>
            <article className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h3>Сводка</h3>
                  <p>Информация по выбранному счёту</p>
                </div>
              </div>

              <div className={styles.summaryList}>
                <div>
                  <span>Количество счетов</span>
                  <strong>{accounts.length}</strong>
                </div>
                <div>
                  <span>Позиций в портфеле</span>
                  <strong>{portfolio.length || "—"}</strong>
                </div>
                <div>
                  <span>Валюта счёта</span>
                  <strong>{currency}</strong>
                </div>
                <div>
                  <span>Статус загрузки</span>
                  <strong
                    className={
                      loadingPortfolio ? styles.loadingText : styles.readyText
                    }
                  >
                    {loadingPortfolio ? "Загрузка" : "Актуально"}
                  </strong>
                </div>
              </div>
            </article>
          </section>
        </>
      )}
    </main>
  );
}
