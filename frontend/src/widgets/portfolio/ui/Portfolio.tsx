"use client";

import { useCallback, useEffect, useState } from "react";
import { accountApi } from "@/entities/account/api/accountApi";
import type { Account } from "@/entities/account/model/types";
import { portfolioApi } from "@/entities/portfolio/api/portfolioApi";
import type {
  PortfolioItem,
  PortfolioSummary,
} from "@/entities/portfolio/model/types";
import { securityApi } from "@/entities/security/api/securityApi";
import type { Security } from "@/entities/security/model/types";
import { operationApi } from "@/entities/operation/api/operationApi";
import { OPERATION_TYPES } from "@/entities/operation/model/types";
import { incomeApi } from "@/entities/income/api/incomeApi";
import { INCOME_TYPES, type IncomeType } from "@/entities/income/model/types";

import styles from "./Portfolio.module.scss";

type TradeMode = "buy" | "sell";

export function Portfolio() {
  // Счета
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<number | "">("");

  // Портфель
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);

  // Каталог бумаг
  const [securities, setSecurities] = useState<Security[]>([]);

  // Загрузка
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [portfolioLoading, setPortfolioLoading] = useState(false);

  // Сообщения
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Торговая форма
  const [tradeMode, setTradeMode] = useState<TradeMode | null>(null);
  const [selectedSecurityId, setSelectedSecurityId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [price, setPrice] = useState("");
  const [commission, setCommission] = useState("0");

  const [tradeError, setTradeError] = useState("");
  const [tradeLoading, setTradeLoading] = useState(false);

  // Модальное окно открытия счёта
  const [isCreateAccountOpen, setIsCreateAccountOpen] = useState(false);
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [currencyId, setCurrencyId] = useState("1");
  const [accountCreating, setAccountCreating] = useState(false);
  const [accountError, setAccountError] = useState("");

  // Модальное окно добавления дохода
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [incomeSecurityId, setIncomeSecurityId] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeType, setIncomeType] = useState<IncomeType>(
    INCOME_TYPES.DIVIDEND,
  );
  const [incomeDate, setIncomeDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [incomeError, setIncomeError] = useState("");
  const [incomeLoading, setIncomeLoading] = useState(false);

  // Форматирование денежных значений
  const formatMoney = (value: number) =>
    new Intl.NumberFormat("ru-RU", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);

  const selectedAccount = accounts.find(
    (account) => account.idAccount === selectedAccountId,
  );

  const selectedSecurity =
    tradeMode === "buy"
      ? securities.find((s) => String(s.idSecurity) === selectedSecurityId)
      : items.find((i) => String(i.idSecurity) === selectedSecurityId);

  const tradeAmount = (Number(quantity) || 0) * (Number(price) || 0);
  const tradeTotal =
    tradeMode === "sell"
      ? tradeAmount - (Number(commission) || 0)
      : tradeAmount + (Number(commission) || 0);

  // Загрузка счетов и каталога
  useEffect(() => {
    let cancelled = false;
    const loadInitialData = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          setError("Необходимо авторизоваться.");
          return;
        }
        const [accountsData, securitiesData] = await Promise.all([
          accountApi.getMyAccounts(token),
          securityApi.getAll(token),
        ]);
        if (cancelled) return;
        setAccounts(accountsData);
        setSecurities(securitiesData);
        if (accountsData.length > 0) {
          setSelectedAccountId(accountsData[0].idAccount);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Ошибка загрузки начальных данных:", err);
          setError("Не удалось загрузить счета или список бумаг.");
        }
      } finally {
        if (!cancelled) setAccountsLoading(false);
      }
    };
    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Обновление портфеля
  const refreshPortfolio = useCallback(
    async (token: string, accountId: number) => {
      const [portfolioData, summaryData] = await Promise.all([
        portfolioApi.getPortfolio(accountId, token),
        portfolioApi.getSummary(accountId, token),
      ]);
      setItems(portfolioData);
      setSummary(summaryData);
    },
    [],
  );

  // Загрузка портфеля при выборе счёта
  useEffect(() => {
    if (selectedAccountId === "") {
      setItems([]);
      setSummary(null);
      return;
    }
    let cancelled = false;
    const loadPortfolio = async () => {
      setPortfolioLoading(true);
      setError("");
      setItems([]);
      setSummary(null);
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          setError("Необходимо авторизоваться.");
          return;
        }
        const [portfolioData, summaryData] = await Promise.all([
          portfolioApi.getPortfolio(selectedAccountId, token),
          portfolioApi.getSummary(selectedAccountId, token),
        ]);
        if (cancelled) return;
        setItems(portfolioData);
        setSummary(summaryData);
      } catch (err) {
        if (!cancelled) {
          console.error("Ошибка загрузки портфеля:", err);
          setItems([]);
          setSummary(null);
          setError("Не удалось загрузить портфель.");
        }
      } finally {
        if (!cancelled) setPortfolioLoading(false);
      }
    };
    loadPortfolio();
    return () => {
      cancelled = true;
    };
  }, [selectedAccountId]);

  // Сброс торговой формы
  const resetTradeForm = () => {
    setSelectedSecurityId("");
    setQuantity("1");
    setPrice("");
    setCommission("0");
    setTradeError("");
  };

  const openBuyModal = () => {
    if (accounts.length === 0) {
      setError("Сначала необходимо открыть инвестиционный счёт.");
      return;
    }
    if (securities.length === 0) {
      setError("Список ценных бумаг пуст.");
      return;
    }
    const firstSecurity = securities[0];
    resetTradeForm();
    setSelectedSecurityId(String(firstSecurity.idSecurity));
    setPrice(String(firstSecurity.currentPrice));
    setTradeMode("buy");
    setError("");
    setSuccess("");
  };

  const openSellModal = () => {
    if (accounts.length === 0) {
      setError("Сначала необходимо открыть инвестиционный счёт.");
      return;
    }
    if (items.length === 0) {
      setError("В портфеле нет бумаг для продажи.");
      return;
    }
    const firstItem = items[0];
    resetTradeForm();
    setSelectedSecurityId(String(firstItem.idSecurity));
    setPrice(String(firstItem.currentPrice));
    setTradeMode("sell");
    setError("");
    setSuccess("");
  };

  const handleSecurityChange = (id: string) => {
    setSelectedSecurityId(id);
    const security =
      tradeMode === "buy"
        ? securities.find((item) => String(item.idSecurity) === id)
        : items.find((item) => String(item.idSecurity) === id);
    if (security) setPrice(String(security.currentPrice));
  };

  const closeTradeModal = () => {
    if (tradeLoading) return;
    setTradeMode(null);
    setTradeError("");
  };

  // Закрытие окон по Escape
  useEffect(() => {
    const isAnyModalOpen =
      tradeMode !== null || isCreateAccountOpen || isIncomeModalOpen;
    if (!isAnyModalOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || tradeLoading || incomeLoading) return;
      setTradeMode(null);
      setTradeError("");
      setIsCreateAccountOpen(false);
      setIsIncomeModalOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [
    tradeMode,
    isCreateAccountOpen,
    isIncomeModalOpen,
    tradeLoading,
    incomeLoading,
  ]);

  // Покупка или продажа
  const handleTrade = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!tradeMode || selectedAccountId === "" || !selectedSecurity) {
      setTradeError("Выберите счёт и ценную бумагу.");
      return;
    }
    const parsedQuantity = Number(quantity);
    const parsedPrice = Number(price);
    const parsedCommission = Number(commission);

    if (!Number.isSafeInteger(parsedQuantity) || parsedQuantity <= 0) {
      setTradeError("Количество должно быть положительным целым числом.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setTradeError("Укажите корректную цену.");
      return;
    }
    if (!Number.isFinite(parsedCommission) || parsedCommission < 0) {
      setTradeError("Комиссия не может быть отрицательной.");
      return;
    }
    if (
      tradeMode === "sell" &&
      parsedCommission > parsedQuantity * parsedPrice
    ) {
      setTradeError("Комиссия не может превышать сумму продажи.");
      return;
    }
    if (tradeMode === "sell") {
      const portfolioItem = selectedSecurity as PortfolioItem;
      if (parsedQuantity > portfolioItem.quantity) {
        setTradeError(
          `Недостаточно бумаг. Доступно: ${portfolioItem.quantity}.`,
        );
        return;
      }
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setTradeError("Необходимо авторизоваться.");
      return;
    }

    setTradeLoading(true);
    setTradeError("");

    try {
      const response = await operationApi.create(
        {
          idAccount: selectedAccountId,
          idSecurity: selectedSecurity.idSecurity,
          idOperationType:
            tradeMode === "buy" ? OPERATION_TYPES.BUY : OPERATION_TYPES.SELL,
          quantity: parsedQuantity,
          price: parsedPrice,
          commission: parsedCommission,
        },
        token,
      );
      await refreshPortfolio(token, selectedAccountId);
      const completedMode = tradeMode;
      setTradeMode(null);
      resetTradeForm();
      setSuccess(
        response ||
          (completedMode === "buy"
            ? "Покупка успешно выполнена."
            : "Продажа успешно выполнена."),
      );
    } catch (err: unknown) {
      console.error("Ошибка выполнения операции:", err);
      const errorMessage = (err as { response?: { data?: string } }).response
        ?.data;
      setTradeError(
        typeof errorMessage === "string"
          ? errorMessage
          : "Не удалось выполнить операцию. Проверьте данные и попробуйте ещё раз.",
      );
    } finally {
      setTradeLoading(false);
    }
  };

  // Создание счёта
  const handleCreateAccount = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      setAccountError("Необходимо авторизоваться.");
      return;
    }
    if (!accountNumber.trim() || !accountName.trim()) {
      setAccountError("Заполните все поля.");
      return;
    }
    setAccountCreating(true);
    setAccountError("");

    try {
      const response = await accountApi.create(
        {
          accountNumber: accountNumber.trim(),
          name: accountName.trim(),
          currencyId: Number(currencyId),
        },
        token,
      );
      const updatedAccounts = await accountApi.getMyAccounts(token);
      setAccounts(updatedAccounts);
      if (updatedAccounts.length > 0) {
        const newAccount = updatedAccounts.find(
          (account) => account.accountNumber === accountNumber.trim(),
        );
        setSelectedAccountId(
          newAccount?.idAccount ?? updatedAccounts[0].idAccount,
        );
      }
      setIsCreateAccountOpen(false);
      setAccountNumber("");
      setAccountName("");
      setCurrencyId("1");
      setSuccess(
        typeof response === "string" ? response : "Счёт успешно создан.",
      );
    } catch (err: unknown) {
      console.error("Ошибка создания счёта:", err);
      const message = (err as { response?: { data?: string } }).response?.data;
      setAccountError(
        typeof message === "string"
          ? message
          : "Не удалось создать счёт. Проверьте авторизацию и данные.",
      );
    } finally {
      setAccountCreating(false);
    }
  };

  // Открытие модалки дохода
  const openIncomeModal = () => {
    if (accounts.length === 0) {
      setError("Сначала необходимо открыть инвестиционный счёт.");
      return;
    }
    if (items.length === 0) {
      setError("В портфеле нет бумаг для начисления дохода.");
      return;
    }
    const firstItem = items[0];
    setIncomeSecurityId(String(firstItem.idSecurity));
    setIncomeAmount("");
    setIncomeType(INCOME_TYPES.DIVIDEND);
    setIncomeDate(new Date().toISOString().slice(0, 10));
    setIncomeError("");
    setError("");
    setSuccess("");
    setIsIncomeModalOpen(true);
  };

  // Создание дохода
  const handleCreateIncome = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (selectedAccountId === "") {
      setIncomeError("Выберите счёт.");
      return;
    }
    if (!incomeSecurityId) {
      setIncomeError("Выберите ценную бумагу.");
      return;
    }
    const parsedAmount = Number(incomeAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setIncomeError("Введите корректную сумму.");
      return;
    }
    if (!incomeDate) {
      setIncomeError("Укажите дату выплаты.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setIncomeError("Необходимо авторизоваться.");
      return;
    }

    setIncomeLoading(true);
    setIncomeError("");

    try {
      const response = await incomeApi.create(
        {
          idAccount: selectedAccountId,
          idSecurity: Number(incomeSecurityId),
          amount: parsedAmount,
          idIncomeType: incomeType,
          paymentDate: incomeDate,
        },
        token,
      );
      await refreshPortfolio(token, selectedAccountId);
      setIsIncomeModalOpen(false);
      setIncomeSecurityId("");
      setIncomeAmount("");
      setSuccess(response || "Доход успешно добавлен.");
    } catch (err: unknown) {
      console.error("Ошибка добавления дохода:", err);
      const message = (err as { response?: { data?: string } }).response?.data;
      setIncomeError(
        typeof message === "string"
          ? message
          : "Не удалось добавить доход. Проверьте данные и попробуйте ещё раз.",
      );
    } finally {
      setIncomeLoading(false);
    }
  };

  if (accountsLoading) {
    return <div className={styles.message}>Загрузка счетов...</div>;
  }

  return (
    <section className={styles.portfolio}>
      {/* Шапка */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Мой портфель</h1>
        </div>
        {accounts.length > 0 && (
          <div className={styles.accountSelect}>
            <label htmlFor="account">Инвестиционный счёт</label>
            <select
              id="account"
              value={selectedAccountId}
              onChange={(event) =>
                setSelectedAccountId(Number(event.target.value))
              }
            >
              {accounts.map((account) => (
                <option key={account.idAccount} value={account.idAccount}>
                  {account.name} — {account.accountNumber}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Сообщения */}
      {error && <div className={styles.error}>{error}</div>}
      {success && <div className={styles.success}>{success}</div>}

      {/* Нет счетов */}
      {accounts.length === 0 && (
        <div className={styles.emptyState}>
          <h2>У вас пока нет открытых счетов</h2>
          <p>
            Для покупки и продажи ценных бумаг необходимо выбрать инвестиционный
            счёт.
          </p>
          <button
            type="button"
            className={styles.openAccountButton}
            onClick={() => {
              setError("");
              setIsCreateAccountOpen(true);
            }}
          >
            Открыть счёт
          </button>
        </div>
      )}

      {/* Содержимое портфеля */}
      {accounts.length > 0 && (
        <>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.buyButton}
              onClick={openBuyModal}
              disabled={securities.length === 0 || portfolioLoading}
            >
              + Купить бумаги
            </button>
            <button
              type="button"
              className={styles.sellButton}
              onClick={openSellModal}
              disabled={items.length === 0 || portfolioLoading}
            >
              − Продать бумаги
            </button>
            <button
              type="button"
              className={styles.incomeButton}
              onClick={openIncomeModal}
              disabled={items.length === 0 || portfolioLoading}
            >
              + Добавить доход
            </button>
          </div>

          {portfolioLoading ? (
            <div className={styles.message}>Загрузка портфеля...</div>
          ) : (
            <>
              {summary && (
                <div className={styles.summary}>
                  <div className={styles.summaryCard}>
                    <span>Количество активов</span>
                    <strong>{summary.totalAssets}</strong>
                  </div>
                  <div className={styles.summaryCard}>
                    <span>Общая стоимость</span>
                    <strong>{formatMoney(summary.totalValue)}</strong>
                  </div>
                  <div className={styles.summaryCard}>
                    <span>Прибыль / убыток</span>
                    <strong
                      className={
                        summary.totalPnl >= 0
                          ? styles.positive
                          : styles.negative
                      }
                    >
                      {summary.totalPnl > 0 ? "+" : ""}
                      {formatMoney(summary.totalPnl)}
                    </strong>
                  </div>
                </div>
              )}

              <div className={styles.tableContainer}>
                <h2 className={styles.sectionTitle}>Активы в портфеле</h2>
                {items.length === 0 ? (
                  <p className={styles.message}>
                    В этом портфеле пока нет ценных бумаг.
                  </p>
                ) : (
                  <div className={styles.tableScroll}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Тикер</th>
                          <th>Название</th>
                          <th>Количество</th>
                          <th>Средняя цена</th>
                          <th>Текущая цена</th>
                          <th>Стоимость</th>
                          <th>Прибыль / убыток</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => (
                          <tr key={`${item.idAccount}-${item.idSecurity}`}>
                            <td className={styles.ticker}>{item.ticker}</td>
                            <td>{item.securityName}</td>
                            <td>{item.quantity}</td>
                            <td>{formatMoney(item.averagePurchasePrice)}</td>
                            <td>{formatMoney(item.currentPrice)}</td>
                            <td>{formatMoney(item.currentValue)}</td>
                            <td
                              className={
                                item.unrealizedPnl >= 0
                                  ? styles.positive
                                  : styles.negative
                              }
                            >
                              {item.unrealizedPnl > 0 ? "+" : ""}
                              {formatMoney(item.unrealizedPnl)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* Модальное окно покупки */}
      {tradeMode === "buy" && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeTradeModal();
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="buyModalTitle"
          >
            <button
              type="button"
              className={styles.closeButton}
              onClick={closeTradeModal}
              disabled={tradeLoading}
              aria-label="Закрыть"
            >
              ×
            </button>
            <div className={styles.modalHeader}>
              <span className={styles.buyIcon}>+</span>
              <div>
                <h2 id="buyModalTitle">Покупка ценных бумаг</h2>
                <p>Оформление заявки на покупку</p>
              </div>
            </div>
            <div className={styles.tradeAccount}>
              <span>Инвестиционный счёт</span>
              <strong>{selectedAccount?.name}</strong>
              <small>{selectedAccount?.accountNumber}</small>
            </div>
            <form onSubmit={handleTrade} className={styles.tradeForm}>
              <label htmlFor="buySecurity">Ценная бумага</label>
              <select
                id="buySecurity"
                value={selectedSecurityId}
                onChange={(event) => handleSecurityChange(event.target.value)}
                disabled={tradeLoading}
                required
              >
                {securities.map((security) => (
                  <option key={security.idSecurity} value={security.idSecurity}>
                    {security.ticker} — {security.name}
                  </option>
                ))}
              </select>

              <label htmlFor="buyQuantity">Количество</label>
              <input
                id="buyQuantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                disabled={tradeLoading}
                required
              />

              <label htmlFor="buyPrice">Цена за одну бумагу</label>
              <input
                id="buyPrice"
                type="number"
                min="0.01"
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                disabled={tradeLoading}
                required
              />

              <label htmlFor="buyCommission">Комиссия</label>
              <input
                id="buyCommission"
                type="number"
                min="0"
                step="0.01"
                value={commission}
                onChange={(event) => setCommission(event.target.value)}
                disabled={tradeLoading}
                required
              />

              <div className={styles.tradeTotal}>
                <span>Стоимость бумаг</span>
                <strong>{formatMoney(tradeAmount)}</strong>
              </div>
              <div className={styles.tradeTotal}>
                <span>Комиссия</span>
                <strong>{formatMoney(Number(commission) || 0)}</strong>
              </div>
              <div className={styles.finalTotal}>
                <span>Итого к оплате</span>
                <strong>{formatMoney(tradeTotal)}</strong>
              </div>

              {tradeError && <div className={styles.error}>{tradeError}</div>}

              <button
                type="submit"
                className={styles.buyButton}
                disabled={tradeLoading || !selectedSecurity || !selectedAccount}
              >
                {tradeLoading ? "Выполнение покупки..." : "Подтвердить покупку"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Модальное окно продажи */}
      {tradeMode === "sell" && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeTradeModal();
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sellModalTitle"
          >
            <button
              type="button"
              className={styles.closeButton}
              onClick={closeTradeModal}
              disabled={tradeLoading}
              aria-label="Закрыть"
            >
              ×
            </button>
            <div className={styles.modalHeader}>
              <span className={styles.sellIcon}>−</span>
              <div>
                <h2 id="sellModalTitle">Продажа ценных бумаг</h2>
                <p>Оформление заявки на продажу</p>
              </div>
            </div>
            <div className={styles.tradeAccount}>
              <span>Инвестиционный счёт</span>
              <strong>{selectedAccount?.name}</strong>
              <small>{selectedAccount?.accountNumber}</small>
            </div>
            <form onSubmit={handleTrade} className={styles.tradeForm}>
              <label htmlFor="sellSecurity">Ценная бумага</label>
              <select
                id="sellSecurity"
                value={selectedSecurityId}
                onChange={(event) => handleSecurityChange(event.target.value)}
                disabled={tradeLoading}
                required
              >
                {items.map((item) => (
                  <option key={item.idSecurity} value={item.idSecurity}>
                    {item.ticker} — {item.securityName}
                  </option>
                ))}
              </select>

              {selectedSecurity && (
                <div className={styles.availableQuantity}>
                  Доступно для продажи:{" "}
                  <strong>
                    {(selectedSecurity as PortfolioItem).quantity}
                  </strong>
                </div>
              )}

              <label htmlFor="sellQuantity">Количество</label>
              <input
                id="sellQuantity"
                type="number"
                min="1"
                max={
                  selectedSecurity
                    ? (selectedSecurity as PortfolioItem).quantity
                    : undefined
                }
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                disabled={tradeLoading}
                required
              />

              <label htmlFor="sellPrice">Цена за одну бумагу</label>
              <input
                id="sellPrice"
                type="number"
                min="0.01"
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                disabled={tradeLoading}
                required
              />

              <label htmlFor="sellCommission">Комиссия</label>
              <input
                id="sellCommission"
                type="number"
                min="0"
                step="0.01"
                value={commission}
                onChange={(event) => setCommission(event.target.value)}
                disabled={tradeLoading}
                required
              />

              <div className={styles.tradeTotal}>
                <span>Стоимость продажи</span>
                <strong>{formatMoney(tradeAmount)}</strong>
              </div>
              <div className={styles.tradeTotal}>
                <span>Комиссия</span>
                <strong>{formatMoney(Number(commission) || 0)}</strong>
              </div>
              <div className={styles.finalTotal}>
                <span>К получению</span>
                <strong>{formatMoney(tradeTotal)}</strong>
              </div>

              {tradeError && <div className={styles.error}>{tradeError}</div>}

              <button
                type="submit"
                className={styles.sellButton}
                disabled={tradeLoading || !selectedSecurity || !selectedAccount}
              >
                {tradeLoading ? "Выполнение продажи..." : "Подтвердить продажу"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Модальное окно открытия счёта */}
      {isCreateAccountOpen && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !accountCreating) {
              setIsCreateAccountOpen(false);
              setAccountError("");
            }
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="createAccountTitle"
          >
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => {
                setIsCreateAccountOpen(false);
                setAccountError("");
              }}
              disabled={accountCreating}
              aria-label="Закрыть"
            >
              ×
            </button>
            <h2 id="createAccountTitle" className={styles.modalTitle}>
              Открытие инвестиционного счёта
            </h2>
            <form className={styles.tradeForm} onSubmit={handleCreateAccount}>
              <label htmlFor="accountNumber">Номер счёта</label>
              <input
                id="accountNumber"
                type="text"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                placeholder="Например, 4081781050000000003"
                required
                disabled={accountCreating}
              />
              <label htmlFor="accountName">Название счёта</label>
              <input
                id="accountName"
                type="text"
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                placeholder="Мой брокерский счёт"
                required
                disabled={accountCreating}
              />
              <label htmlFor="currencyId">Валюта счёта</label>
              <select
                id="currencyId"
                value={currencyId}
                onChange={(event) => setCurrencyId(event.target.value)}
                disabled={accountCreating}
              >
                <option value="1">Российский рубль (RUB)</option>
                <option value="2">Доллар США (USD)</option>
                <option value="3">Китайский юань (CNY)</option>
              </select>
              {accountError && (
                <div className={styles.error}>{accountError}</div>
              )}
              <button
                type="submit"
                className={styles.buyButton}
                disabled={accountCreating}
              >
                {accountCreating ? "Создание счёта..." : "Открыть счёт"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Модальное окно добавления дохода */}
      {isIncomeModalOpen && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !incomeLoading) {
              setIsIncomeModalOpen(false);
              setIncomeError("");
            }
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="incomeModalTitle"
          >
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => {
                setIsIncomeModalOpen(false);
                setIncomeError("");
              }}
              disabled={incomeLoading}
              aria-label="Закрыть"
            >
              ×
            </button>
            <div className={styles.modalHeader}>
              <span className={styles.buyIcon}>₽</span>
              <div>
                <h2 id="incomeModalTitle">Добавить доход</h2>
                <p>Учёт дивидендов или купонов</p>
              </div>
            </div>
            <div className={styles.tradeAccount}>
              <span>Инвестиционный счёт</span>
              <strong>{selectedAccount?.name}</strong>
              <small>{selectedAccount?.accountNumber}</small>
            </div>
            <form onSubmit={handleCreateIncome} className={styles.tradeForm}>
              <label htmlFor="incomeSecurity">Ценная бумага</label>
              <select
                id="incomeSecurity"
                value={incomeSecurityId}
                onChange={(event) => setIncomeSecurityId(event.target.value)}
                disabled={incomeLoading}
                required
              >
                {items.map((item) => (
                  <option key={item.idSecurity} value={item.idSecurity}>
                    {item.ticker} — {item.securityName}
                  </option>
                ))}
              </select>

              <label htmlFor="incomeType">Тип дохода</label>
              <select
                id="incomeType"
                value={incomeType}
                onChange={(event) =>
                  setIncomeType(Number(event.target.value) as IncomeType)
                }
                disabled={incomeLoading}
              >
                <option value={INCOME_TYPES.DIVIDEND}>Дивиденд</option>
                <option value={INCOME_TYPES.COUPON}>Купон</option>
              </select>

              <label htmlFor="incomeAmount">Сумма дохода</label>
              <input
                id="incomeAmount"
                type="number"
                min="0.01"
                step="0.01"
                value={incomeAmount}
                onChange={(event) => setIncomeAmount(event.target.value)}
                placeholder="Например, 1500.50"
                disabled={incomeLoading}
                required
              />

              <label htmlFor="incomeDate">Дата выплаты</label>
              <input
                id="incomeDate"
                type="date"
                value={incomeDate}
                onChange={(event) => setIncomeDate(event.target.value)}
                disabled={incomeLoading}
                required
              />

              {incomeError && <div className={styles.error}>{incomeError}</div>}

              <button
                type="submit"
                className={styles.buyButton}
                disabled={incomeLoading}
              >
                {incomeLoading ? "Сохранение..." : "Добавить доход"}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
