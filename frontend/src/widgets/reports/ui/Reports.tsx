"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { reportApi } from "@/entities/report/api/reportApi";
import styles from "./Reports.module.scss";

type ReportType = "operations" | "incomes" | "freshness" | "commissions";

const tabs: { id: ReportType; label: string }[] = [
  { id: "operations", label: "Операции" },
  { id: "incomes", label: "Доходы" },
  { id: "freshness", label: "Актуальность данных" },
  { id: "commissions", label: "Комиссии" },
];

const reportTitles: Record<ReportType, string> = {
  operations: "История операций",
  incomes: "Доходы",
  freshness: "Актуальность рыночных данных",
  commissions: "Комиссии",
};

const reportLoaders = {
  operations: reportApi.getOperations,
  incomes: reportApi.getIncomes,
  freshness: reportApi.getFreshness,
  commissions: reportApi.getCommissions,
};

// Словарь заголовков (убираем лишние id)
const columnTitles: Record<string, string> = {
  operation_date: "Дата",
  account_number: "Счёт",
  operation_type: "Тип",
  ticker: "Тикер",
  security_name: "Наименование",
  quantity: "Кол-во",
  price: "Цена",
  total_amount: "Сумма",
  commission: "Комиссия",
  payment_date: "Дата",
  amount: "Сумма",
  income_type: "Тип дохода",
  day: "Дата",
  total_commission: "Сумма комиссий",
  operations_count: "Кол-во операций",
};

// Какие столбцы показываем и в каком порядке
const visibleColumns: Record<ReportType, string[]> = {
  operations: [
    "operation_date",
    "account_number",
    "operation_type",
    "ticker",
    "security_name",
    "quantity",
    "price",
    "total_amount",
    "commission",
  ],
  incomes: [
    "payment_date",
    "account_number",
    "ticker",
    "security_name",
    "amount",
    "income_type",
  ],
  freshness: [], // выводим как текст
  commissions: [
    "day",
    "account_number",
    "total_commission",
    "operations_count",
  ],
};

function formatValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number" && !Number.isInteger(value)) {
    return new Intl.NumberFormat("ru-RU", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }
  if (typeof value === "number") {
    return new Intl.NumberFormat("ru-RU").format(value);
  }
  if (
    key.includes("date") &&
    typeof value === "string" &&
    value.includes("T")
  ) {
    return new Date(value).toLocaleDateString("ru-RU");
  }
  return String(value);
}

export function Reports() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ReportType>("operations");
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Сортировка: { column, direction }
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Фильтр по датам (для операций и доходов)
  const [dateFrom, setDateFrom] = useState("");
  const [dateTill, setDateTill] = useState("");

  useEffect(() => {
    let cancelled = false;
    const fetchReport = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.replace("/auth");
        return;
      }
      try {
        setLoading(true);
        setError("");
        setData(null);
        const result = await reportLoaders[activeTab](token);
        if (!cancelled) setData(result);
      } catch (err) {
        if (cancelled) return;
        if (axios.isAxiosError(err)) {
          if (err.response?.status === 401 || err.response?.status === 403) {
            localStorage.removeItem("token");
            router.replace("/auth");
            return;
          }
          setError(err.response?.data?.message || "Не удалось загрузить отчёт");
        } else {
          setError("Произошла неизвестная ошибка");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchReport();
    return () => {
      cancelled = true;
    };
  }, [activeTab, router]);

  // Нормализация данных в массив объектов
  const rows = useMemo(() => {
    if (!data) return [];
    const arr = Array.isArray(data) ? data : [data];
    return arr.filter((item) => item && typeof item === "object") as Record<
      string,
      unknown
    >[];
  }, [data]);

  // Фильтр по датам (если есть соответствующее поле)
  const filteredRows = useMemo(() => {
    if (!dateFrom && !dateTill) return rows;
    const dateKey =
      activeTab === "operations"
        ? "operation_date"
        : activeTab === "incomes"
          ? "payment_date"
          : null;
    if (!dateKey) return rows;
    return rows.filter((row) => {
      const val = String(row[dateKey] ?? "");
      if (!val) return true;
      const date = val.slice(0, 10);
      if (dateFrom && date < dateFrom) return false;
      if (dateTill && date > dateTill) return false;
      return true;
    });
  }, [rows, dateFrom, dateTill, activeTab]);

  // Сортировка
  const sortedRows = useMemo(() => {
    if (!sortColumn) return filteredRows;
    return [...filteredRows].sort((a, b) => {
      const av = a[sortColumn];
      const bv = b[sortColumn];
      if (av === bv) return 0;
      const res = String(av ?? "") > String(bv ?? "") ? 1 : -1;
      return sortDirection === "asc" ? res : -res;
    });
  }, [filteredRows, sortColumn, sortDirection]);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const columns = visibleColumns[activeTab];
  const showDateFilter = activeTab === "operations" || activeTab === "incomes";

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <h1 className={styles.title}>Отчёты и аналитика</h1>

        <div className={styles.tabs}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={activeTab === tab.id ? styles.activeTab : styles.tab}
              onClick={() => {
                setActiveTab(tab.id);
                setSortColumn(null);
                setDateFrom("");
                setDateTill("");
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={styles.reportContent}>
          <h2 className={styles.reportTitle}>{reportTitles[activeTab]}</h2>

          {showDateFilter && (
            <div className={styles.filters}>
              <label>
                От
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </label>
              <label>
                До
                <input
                  type="date"
                  value={dateTill}
                  onChange={(e) => setDateTill(e.target.value)}
                />
              </label>
              {(dateFrom || dateTill) && (
                <button
                  className={styles.resetButton}
                  onClick={() => {
                    setDateFrom("");
                    setDateTill("");
                  }}
                >
                  Сбросить
                </button>
              )}
            </div>
          )}

          {loading ? (
            <p className={styles.message}>Загрузка отчёта...</p>
          ) : error ? (
            <p className={styles.error}>{error}</p>
          ) : activeTab === "freshness" ? (
            <div className={styles.reportValues}>
              <pre>{JSON.stringify(data, null, 2)}</pre>
            </div>
          ) : sortedRows.length === 0 ? (
            <p className={styles.message}>Данные отсутствуют</p>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col}
                        onClick={() => handleSort(col)}
                        className={styles.sortable}
                      >
                        {columnTitles[col] || col}
                        {sortColumn === col && (
                          <span className={styles.sortArrow}>
                            {sortDirection === "asc" ? " ▲" : " ▼"}
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row, idx) => (
                    <tr key={idx}>
                      {columns.map((col) => (
                        <td key={col}>{formatValue(col, row[col])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
