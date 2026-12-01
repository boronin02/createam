-- ============================================================
-- 9: Добавление аналитики по счетам (финализация View)
-- ============================================================

-- 1. Обновляем View v_portfolio_pnl (добавляем доходность в %)
-- Мы используем CREATE OR REPLACE, чтобы не ломать зависимости
CREATE OR REPLACE VIEW v_portfolio_pnl AS
SELECT
    pa.id_account,
    a.account_number,
    s.id_security,
    s.ticker,
    s.name AS security_name,
    pa.quantity,
    pa.average_purchase_price,
    s.current_price,
    (pa.quantity * s.current_price) AS current_value,
    ((s.current_price - pa.average_purchase_price) * pa.quantity) AS unrealized_pnl,
    CASE
        WHEN pa.average_purchase_price > 0
        THEN ROUND((((s.current_price - pa.average_purchase_price) / pa.average_purchase_price) * 100), 2)
        ELSE 0
    END AS yield_percent
FROM portfolio_of_assets pa
JOIN account    a ON a.id_account  = pa.id_account
JOIN securities s ON s.id_security = pa.id_security;

-- 2. Функция текущей доходности счета
CREATE OR REPLACE FUNCTION fn_get_portfolio_yield(p_account_id BIGINT)
RETURNS NUMERIC AS $$
DECLARE
    v_invested_sum NUMERIC;
    v_current_value NUMERIC;
    v_yield NUMERIC;
BEGIN
    SELECT COALESCE(SUM(
        CASE
            WHEN id_operation_type = 1 THEN total_amount + commission
            WHEN id_operation_type = 2 THEN -(total_amount - commission)
            ELSE 0
        END
    ), 0) INTO v_invested_sum
    FROM operation_register
    WHERE id_account = p_account_id AND id_security IS NOT NULL;

    SELECT COALESCE(SUM(current_value), 0) INTO v_current_value
    FROM v_portfolio_pnl
    WHERE id_account = p_account_id;

    IF v_invested_sum <= 0 THEN
        RETURN 0;
    END IF;

    v_yield := ((v_current_value - v_invested_sum) / v_invested_sum) * 100;
    RETURN ROUND(v_yield, 2);
END;
$$ LANGUAGE plpgsql;

-- 3. Создаем v_accounts_summary (список счетов с доходностью для вкладки "Портфель")
CREATE OR REPLACE VIEW v_accounts_summary AS
SELECT
    a.id_account,
    a.account_number,
    a.name AS account_name,
    COALESCE(ps.total_assets, 0) AS total_assets,
    COALESCE(ps.total_value, 0) AS total_value,
    COALESCE(ps.total_pnl, 0) AS total_pnl,
    fn_get_portfolio_yield(a.id_account) AS yield_percent
FROM account a
LEFT JOIN v_portfolio_summary ps ON a.id_account = ps.id_account;