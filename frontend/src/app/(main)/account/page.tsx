"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { userApi } from "@/entities/user/api/userApi";
import type { User } from "@/entities/user/model/types";
import styles from "./account.module.scss";

export default function AccountPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadUser = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      try {
        const data = await userApi.getMe(token);
        setUser(data);
      } catch (err) {
        console.error("Не удалось загрузить профиль:", err);
        setError("Не удалось загрузить данные профиля.");

        // Если сервер вернул 401, токен больше не действителен.
        // Остальные ошибки не должны автоматически разлогинивать пользователя.
        const status = (err as { response?: { status?: number } })?.response
          ?.status;

        if (status === 401) {
          localStorage.removeItem("token");
          router.replace("/login");
        }
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.replace("/login");
  };

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <p className={styles.message}>Загрузка профиля...</p>
        </div>
      </main>
    );
  }

  if (error || !user) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <div className={styles.error}>
            {error || "Данные пользователя не найдены."}
          </div>
        </div>
      </main>
    );
  }

  const fullName = [user.first_name, user.middle_name, user.last_name]
    .filter(Boolean)
    .join(" ");

  const initials =
    `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.toUpperCase();

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.avatar}>{initials || "U"}</div>

          <div className={styles.headerInfo}>
            <span className={styles.eyebrow}>ЛИЧНЫЙ КАБИНЕТ</span>
            <h1 className={styles.title}>{fullName || user.username}</h1>
            <p className={styles.subtitle}>Управление профилем и настройками</p>
          </div>

          <button className={styles.logoutButton} onClick={handleLogout}>
            Выйти
          </button>
        </header>

        <section className={styles.card}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Личная информация</h2>
              <p className={styles.sectionDescription}>
                Данные вашей учётной записи
              </p>
            </div>
          </div>

          <div className={styles.infoGrid}>
            <div className={styles.infoItem}>
              <span className={styles.label}>Имя</span>
              <span className={styles.value}>
                {user.first_name || "Не указано"}
              </span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>Фамилия</span>
              <span className={styles.value}>
                {user.last_name || "Не указана"}
              </span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>Отчество</span>
              <span className={styles.value}>
                {user.middle_name || "Не указано"}
              </span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>Имя пользователя</span>
              <span className={styles.value}>{user.username}</span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>Электронная почта</span>
              <span className={styles.value}>{user.email}</span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>Телефон</span>
              <span className={styles.value}>{user.phone || "Не указан"}</span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>ИНН</span>
              <span className={styles.value}>{user.inn || "Не указан"}</span>
            </div>

            <div className={styles.infoItem}>
              <span className={styles.label}>ID инвестора</span>
              <span className={styles.value}>{user.id_investor}</span>
            </div>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Управление инвестициями</h2>
              <p className={styles.sectionDescription}>
                Перейдите к управлению своими счетами
              </p>
            </div>
          </div>

          <Link
            href="/accounts"
            className={styles.primaryButton}
            style={{
              display: "inline-flex",
              alignItems: "center",
              textDecoration: "none",
            }}
          >
            Мои инвестиционные счета
          </Link>
        </section>
      </div>
    </main>
  );
}
