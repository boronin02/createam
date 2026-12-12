"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { accountApi } from "@/entities/account/api/accountApi";
import type {
  Account,
  AccountSummary,
  CreateAccountDto,
} from "@/entities/account/model/types";
import styles from "./accounts.module.scss";

const CURRENCIES = [
  { id: 1, code: "RUB", name: "Российский рубль" },
  { id: 2, code: "USD", name: "Доллар США" },
  { id: 3, code: "CNY", name: "Китайский юань" },
];

export default function AccountsPage() {
  const router = useRouter();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [summary, setSummary] = useState<AccountSummary[]>([]);

  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [currencyId, setCurrencyId] = useState(1);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAccounts = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [accountsData, summaryData] = await Promise.all([
        accountApi.getMyAccounts(),
        accountApi.getSummary(),
      ]);

      setAccounts(accountsData);
      setSummary(summaryData);
    } catch (err) {
      console.error("Ошибка загрузки счетов:", err);
      setError("Не удалось загрузить счета. Попробуйте обновить страницу.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!accountNumber.trim() || !accountName.trim()) {
      setError("Заполните все поля");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const data: CreateAccountDto = {
        accountNumber: accountNumber.trim(),
        name: accountName.trim(),
        currencyId,
      };

      await accountApi.create(data);

      setAccountNumber("");
      setAccountName("");
      setCurrencyId(1);

      setSuccess("Счёт успешно создан");
      await loadAccounts();
    } catch (err) {
      console.error("Ошибка создания счёта:", err);
      setError("Не удалось создать счёт. Проверьте данные и попробуйте снова.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRename = async (id: number) => {
    if (!editingName.trim()) {
      setError("Введите новое название счёта");
      return;
    }

    try {
      setError("");
      setSuccess("");

      await accountApi.updateName(id, {
        name: editingName.trim(),
      });

      setEditingId(null);
      setEditingName("");

      setSuccess("Название счёта обновлено");
      await loadAccounts();
    } catch (err) {
      console.error("Ошибка переименования:", err);
      setError("Не удалось переименовать счёт");
    }
  };

  const handleDelete = async (id: number) => {
    const confirmed = window.confirm(
      "Вы действительно хотите удалить этот счёт?",
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await accountApi.delete(id);

      setSuccess("Счёт удалён");
      await loadAccounts();
    } catch (err) {
      console.error("Ошибка удаления:", err);
      setError(
        "Не удалось удалить счёт. Возможно, на нём уже есть активы или история операций.",
      );
    }
  };

  const formatMoney = (value: number | string, currency = "RUB") => {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const totalAssets = summary.reduce(
    (total, item) => total + Number(item.totalAssets || 0),
    0,
  );

  const totalPnl = summary.reduce(
    (total, item) => total + Number(item.totalPnl || 0),
    0,
  );

  const totalValueRub = summary.reduce((total, item) => {
    const account = accounts.find((acc) => acc.idAccount === item.idAccount);

    // Не складываем суммы разных валют.
    return account?.currencyCode === "RUB"
      ? total + Number(item.totalValue || 0)
      : total;
  }, 0);

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Загрузка счетов...</div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Мои счета</h1>
          </div>
        </header>

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className={styles.success} role="status">
            {success}
          </div>
        )}

        <section className={styles.statsGrid}>
          <article className={styles.statCard}>
            <span className={styles.statLabel}>Всего счетов</span>
            <strong className={styles.statValue}>{accounts.length}</strong>
          </article>

          <article className={styles.statCard}>
            <span className={styles.statLabel}>Всего активов</span>
            <strong className={styles.statValue}>{totalAssets}</strong>
          </article>

          <article className={styles.statCard}>
            <span className={styles.statLabel}>Стоимость в RUB</span>
            <strong className={styles.statValue}>
              {formatMoney(totalValueRub)}
            </strong>
          </article>

          <article className={styles.statCard}>
            <span className={styles.statLabel}>Прибыль / убыток</span>
            <strong
              className={`${styles.statValue} ${
                totalPnl >= 0 ? styles.positive : styles.negative
              }`}
            >
              {formatMoney(totalPnl)}
            </strong>
          </article>
        </section>

        <section className={styles.card}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Создать новый счёт</h2>
            </div>
          </div>

          <form onSubmit={handleCreate} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label htmlFor="accountNumber">Номер счёта</label>
                <input
                  id="accountNumber"
                  type="text"
                  placeholder="Например, 408178..."
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="accountName">Название счёта</label>
                <input
                  id="accountName"
                  type="text"
                  placeholder="Например, Основной счёт"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="currencyId">Валюта счёта</label>
                <select
                  id="currencyId"
                  value={currencyId}
                  onChange={(e) => setCurrencyId(Number(e.target.value))}
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency.id} value={currency.id}>
                      {currency.name} ({currency.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.formActions}>
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={submitting}
              >
                {submitting ? "Создание..." : "+ Создать счёт"}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.card}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Список счетов</h2>
            </div>
            <span className={styles.countBadge}>{accounts.length}</span>
          </div>

          {accounts.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}>▤</span>
              <h3>У вас пока нет счетов</h3>
              <p>Создайте первый счёт с помощью формы выше</p>
            </div>
          ) : (
            <div className={styles.accountsList}>
              {accounts.map((account) => {
                const accountSummary = summary.find(
                  (item) => item.idAccount === account.idAccount,
                );

                const isEditing = editingId === account.idAccount;

                return (
                  <article
                    className={styles.accountItem}
                    key={account.idAccount}
                  >
                    <div className={styles.accountIcon}>₽$¥</div>

                    <div className={styles.accountInfo}>
                      {isEditing ? (
                        <div className={styles.renameForm}>
                          <input
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            aria-label="Новое название счёта"
                            autoFocus
                          />

                          <button
                            type="button"
                            onClick={() => handleRename(account.idAccount)}
                            className={styles.saveButton}
                          >
                            Сохранить
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditingName("");
                            }}
                            className={styles.cancelButton}
                          >
                            Отмена
                          </button>
                        </div>
                      ) : (
                        <>
                          <h3 className={styles.accountName}>{account.name}</h3>
                          <p className={styles.accountNumber}>
                            {account.accountNumber}
                          </p>
                          <span className={styles.currencyBadge}>
                            {account.currencyCode}
                          </span>
                        </>
                      )}
                    </div>

                    {accountSummary && (
                      <div className={styles.accountMetrics}>
                        <span>Активов: {accountSummary.totalAssets}</span>
                        <strong>
                          {formatMoney(
                            accountSummary.totalValue,
                            account.currencyCode || "RUB",
                          )}
                        </strong>
                      </div>
                    )}

                    {!isEditing && (
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => {
                            setEditingId(account.idAccount);
                            setEditingName(account.name);
                          }}
                        >
                          Переименовать
                        </button>

                        <button
                          type="button"
                          className={styles.deleteButton}
                          onClick={() => handleDelete(account.idAccount)}
                        >
                          Удалить
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
