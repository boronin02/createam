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
  const [success, setSuccess] = useState("");

  // Режим редактирования
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    middle_name: "",
    email: "",
    phone: "",
  });
  const [saving, setSaving] = useState(false);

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
        setForm({
          first_name: data.first_name || "",
          last_name: data.last_name || "",
          middle_name: data.middle_name || "",
          email: data.email || "",
          phone: data.phone || "",
        });
      } catch (err) {
        console.error("Не удалось загрузить профиль:", err);
        setError("Не удалось загрузить данные профиля.");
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

  const handleSave = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");
      const updated = await userApi.updateMe(form, token);
      setUser(updated);
      setIsEditing(false);
      setSuccess("Данные профиля обновлены.");
    } catch (err) {
      console.error("Ошибка сохранения профиля:", err);
      setError("Не удалось сохранить изменения. Проверьте данные.");
    } finally {
      setSaving(false);
    }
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

        {error && <div className={styles.error}>{error}</div>}
        {success && <div className={styles.success}>{success}</div>}

        <section className={styles.card}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Личная информация</h2>
              <p className={styles.sectionDescription}>
                Данные вашей учётной записи
              </p>
            </div>
            {!isEditing && (
              <button
                className={styles.secondaryButton}
                onClick={() => {
                  setIsEditing(true);
                  setError("");
                  setSuccess("");
                }}
              >
                Редактировать
              </button>
            )}
          </div>

          <div className={styles.infoGrid}>
            {isEditing ? (
              <>
                <div className={styles.field}>
                  <label className={styles.label}>Имя</label>
                  <input
                    className={styles.input}
                    value={form.first_name}
                    onChange={(e) =>
                      setForm({ ...form, first_name: e.target.value })
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Фамилия</label>
                  <input
                    className={styles.input}
                    value={form.last_name}
                    onChange={(e) =>
                      setForm({ ...form, last_name: e.target.value })
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Отчество</label>
                  <input
                    className={styles.input}
                    value={form.middle_name}
                    onChange={(e) =>
                      setForm({ ...form, middle_name: e.target.value })
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Email</label>
                  <input
                    className={styles.input}
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Телефон</label>
                  <input
                    className={styles.input}
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>ИНН</label>
                  <span className={styles.value}>
                    {user.inn || "Не указан"}
                  </span>
                </div>
              </>
            ) : (
              <>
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
                  <span className={styles.value}>
                    {user.phone || "Не указан"}
                  </span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.label}>ИНН</span>
                  <span className={styles.value}>
                    {user.inn || "Не указан"}
                  </span>
                </div>
              </>
            )}
          </div>

          {isEditing && (
            <div className={styles.formActions}>
              <button
                className={styles.secondaryButton}
                onClick={() => setIsEditing(false)}
                disabled={saving}
              >
                Отмена
              </button>
              <button
                className={styles.primaryButton}
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          )}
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

          <Link href="/accounts" className={styles.primaryButton}>
            Мои инвестиционные счета
          </Link>
        </section>
      </div>
    </main>
  );
}
