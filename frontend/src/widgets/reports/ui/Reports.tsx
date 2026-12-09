"use client";

import { useEffect, useState } from "react";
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

// Словарь для перевода ключей JSON в человекочитаемые заголовки
const columnTitles: Record<string, string> = {
  id_operation: "ID операции",
  operation_date: "Дата",
  account_number: "Счет",
  operation_type: "Тип операции",
  ticker: "Тикер",
  security_name: "Наименование",
  quantity: "Кол-во",
  price: "Цена",
  total_amount: "Сумма",
  commission: "Комиссия",

  id_payment: "ID выплаты",
  payment_date: "Дата",
  amount: "Сумма",
  income_type: "Тип дохода",

  id_account: "ID счета",
  day: "Дата",
  total_commission: "Сумма комиссий",
  operations_count: "Кол-во операций",

  status: "Статус",
  last_update: "Последнее обновление",
};

function formatValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return "—";

  // Форматируем дробные числа (цены, суммы)
  if (typeof value === "number" && !Number.isInteger(value)) {
    return new Intl.NumberFormat("ru-RU", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  // Форматируем целые числа (количество, суммы без копеек)
  if (typeof value === "number" && Number.isInteger(value)) {
    return new Intl.NumberFormat("ru-RU").format(value);
  }

  // Форматируем даты (если пришел ISO-формат с временем)
  if (
    key.includes("date") &&
    typeof value === "string" &&
    value.includes("T")
  ) {
    return new Date(value).toLocaleDateString("ru-RU");
  }

  // Если это поле статуса — можно подсветить, но пока просто возвращаем строку
  return String(value);
}

function ReportTable({ data }: { data: unknown }) {
  if (data === null || data === undefined) {
    return <p className={styles.message}>Данные отсутствуют</p>;
  }

  const rows = Array.isArray(data) ? data : [data];

  if (rows.length === 0) {
    return <p className={styles.message}>Данные отсутствуют</p>;
  }

  // Если пришел не массив объектов (например, просто строка статуса)
  if (
    rows.some(
      (item) =>
        item === null || typeof item !== "object" || Array.isArray(item),
    )
  ) {
    return (
      <div className={styles.reportValues}>
        {rows.map((item, index) => (
          <pre key={index}>{String(item)}</pre>
        ))}
      </div>
    );
  }

  // Собираем все уникальные ключи из всех объектов
  const columns = Array.from(
    new Set(
      rows.flatMap((item) => Object.keys(item as Record<string, unknown>)),
    ),
  );

  if (columns.length === 0) {
    return <p className={styles.message}>Данные отсутствуют</p>;
  }

  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{columnTitles[column] || column}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((item, index) => {
            const row = item as Record<string, unknown>;

            return (
              <tr key={index}>
                {columns.map((column) => (
                  <td key={column}>{formatValue(column, row[column])}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Reports() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<ReportType>("operations");
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

        if (!cancelled) {
          setData(result);
        }
      } catch (err) {
        if (cancelled) return;

        if (axios.isAxiosError(err)) {
          if (err.response?.status === 401 || err.response?.status === 403) {
            localStorage.removeItem("token");
            localStorage.removeItem("username");
            router.replace("/auth");
            return;
          }

          setError(err.response?.data?.message || "Не удалось загрузить отчёт");
        } else {
          setError("Произошла неизвестная ошибка");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchReport();

    return () => {
      cancelled = true;
    };
  }, [activeTab, router]);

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
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={styles.reportContent}>
          <h2 className={styles.reportTitle}>{reportTitles[activeTab]}</h2>

          {loading ? (
            <p className={styles.message}>Загрузка отчёта...</p>
          ) : error ? (
            <p className={styles.error}>{error}</p>
          ) : (
            <ReportTable data={data} />
          )}
        </div>
      </div>
    </main>
  );
}
