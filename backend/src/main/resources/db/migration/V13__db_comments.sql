-- ============================================================
-- V10: Комментарии к объектам БД (для документации)
-- ============================================================

-- ТАБЛИЦЫ
COMMENT ON TABLE participants IS 'Участники (инвесторы). Хранит данные для аутентификации и профиль.';
COMMENT ON TABLE account IS 'Счета пользователей. Каждый счет привязан к конкретному инвестору и валюте.';
COMMENT ON TABLE securities IS 'Справочник ценных бумаг с текущими и предыдущими котировками.';
COMMENT ON TABLE operation_register IS 'Журнал всех операций (покупка, продажа, пополнение, списание).';
COMMENT ON TABLE portfolio_of_assets IS 'Текущее состояние портфеля (количество и средняя цена). Обновляется триггерами.';
COMMENT ON TABLE income_payments IS 'Выплаты дивидендов и купонов.';
COMMENT ON TABLE price_history IS 'Кэш исторических цен закрытия для расчета доходности по методу Дитца.';
COMMENT ON TABLE income_types IS 'Справочник типов доходов (Дивиденд, Купон).';
COMMENT ON TABLE types_securities IS 'Справочник типов бумаг (Акция, Облигация, ETF).';
COMMENT ON TABLE operation_types IS 'Справочник типов операций (Покупка, Продажа и т.д.).';
COMMENT ON TABLE issuers IS 'Справочник эмитентов (компаний, выпустивших бумаги).';
COMMENT ON TABLE currency_directory IS 'Справочник валют.';

-- VIEW
COMMENT ON VIEW v_portfolio_pnl IS 'Текущий состав портфеля: тикер, количество, средняя цена, текущая стоимость, PnL и доходность в % для каждой бумаги.';
COMMENT ON VIEW v_portfolio_summary IS 'Агрегированная сводка по счету: общая стоимость активов и общий PnL.';
COMMENT ON VIEW v_accounts_summary IS 'Список счетов с текущей доходностью в % (для вкладки "Портфель").';
COMMENT ON VIEW v_operation_history IS 'История операций по счету с расшифровкой типов и названий бумаг.';
COMMENT ON VIEW v_income_summary IS 'История выплат доходов (дивиденды/купоны) по счетам.';
COMMENT ON VIEW v_securities_detailed IS 'Расширенный справочник бумаг с изменением цены за день в рублях и %.';
COMMENT ON VIEW v_market_data_freshness IS 'Мониторинг свежести котировок (FRESH/STALE/NO_DATA).';
COMMENT ON VIEW v_commissions_by_day IS 'Суммарные комиссии по дням для аналитики расходов.';

-- ФУНКЦИИ
COMMENT ON FUNCTION fn_recalculate_portfolio_item(BIGINT, BIGINT) IS 'Пересчитывает количество и среднюю цену конкретной бумаги на счете, проходя по всей истории операций. Вызывается триггером.';
COMMENT ON FUNCTION fn_sync_portfolio_on_operation() IS 'Триггерная функция. Синхронизирует portfolio_of_assets при любых изменениях в operation_register.';
COMMENT ON FUNCTION fn_get_portfolio_yield(BIGINT) IS 'Возвращает текущую доходность счета в процентах. Считает разницу между текущей стоимостью и вложенными средствами.';

-- ТРИГГЕРЫ
COMMENT ON TRIGGER trg_sync_portfolio_on_operation ON operation_register IS 'Автоматический пересчет портфеля при INSERT, UPDATE или DELETE операции.';