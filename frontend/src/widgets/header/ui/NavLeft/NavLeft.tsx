"use client";

import styles from "./NavLeft.module.scss";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "CREABOOM" },
  { href: "/dashboard", label: "Дашборд" },
  { href: "/accounts", label: "Счета" },
  { href: "/securities", label: "Ценные бумаги" },
  { href: "/portfolio", label: "Портфель" },
  { href: "/reports", label: "Отчёты" },
];

export const NavLeft = () => {
  const pathname = usePathname();

  return (
    <nav className={styles.nav}>
      <ul className={styles.list}>
        {NAV_ITEMS.map((item) => {
          // Для главной страницы проверяем точное совпадение, для остальных — начало пути
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <li
              key={item.href}
              className={`${styles.text} ${isActive ? styles.active : ""}`}
            >
              <Link href={item.href}>
                <span className={styles.inner}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
