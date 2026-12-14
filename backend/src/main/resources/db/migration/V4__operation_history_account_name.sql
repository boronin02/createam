-- ============================================================
-- V4: Добавляем имя счёта в историю операций
-- ============================================================

CREATE OR REPLACE VIEW v_operation_history AS
SELECT
    op.id_operation,
    op.operation_date,
    a.account_number,
    ot.name AS operation_type,
    s.ticker,
    s.name AS security_name,
    op.quantity,
    op.price,
    op.total_amount,
    op.commission,
    a.name AS account_name
FROM operation_register op
JOIN operation_types ot ON ot.id_operation_type = op.id_operation_type
JOIN account a ON a.id_account = op.id_account
LEFT JOIN securities s ON s.id_security = op.id_security;