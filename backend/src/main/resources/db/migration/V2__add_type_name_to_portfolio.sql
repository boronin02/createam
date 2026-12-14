-- ============================================================
-- V2: Добавляем тип бумаги в View портфеля
-- ============================================================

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
    CASE WHEN pa.average_purchase_price > 0
         THEN ROUND((((s.current_price - pa.average_purchase_price) / pa.average_purchase_price) * 100), 2)
         ELSE 0 END AS yield_percent,
    ts.name AS type_name
FROM portfolio_of_assets pa
JOIN account a ON a.id_account = pa.id_account
JOIN securities s ON s.id_security = pa.id_security
JOIN types_securities ts ON ts.id_type = s.id_type;