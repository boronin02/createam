-- Обновляем View v_accounts_summary, добавляя прибыль в рублях
DROP VIEW IF EXISTS v_accounts_summary;

CREATE VIEW v_accounts_summary AS
SELECT
    a.id_account,
    a.account_number,
    a.name AS account_name,
    COALESCE(ps.total_assets, 0) AS total_assets,
    COALESCE(ps.total_value, 0) AS total_value,
    COALESCE(ps.total_pnl, 0) AS total_pnl,
    fn_get_portfolio_yield(a.id_account) AS yield_percent,
    -- Чистая прибыль в рублях: (текущая стоимость) - (вложенные средства с комиссиями)
    COALESCE(ps.total_value, 0) - COALESCE(
        (SELECT SUM(
            CASE
                WHEN id_operation_type = 1 THEN total_amount + commission
                WHEN id_operation_type = 2 THEN -(total_amount - commission)
                ELSE 0
            END
        ) FROM operation_register WHERE id_account = a.id_account AND id_security IS NOT NULL),
        0
    ) AS yield_rub
FROM account a
LEFT JOIN v_portfolio_summary ps ON a.id_account = ps.id_account;