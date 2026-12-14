-- ============================================================
-- V5: Имя счёта в отчётах по доходам и комиссиям
-- ============================================================

-- 1. v_income_summary
CREATE OR REPLACE VIEW v_income_summary AS
SELECT
    ip.id_payment,
    ip.payment_date,
    a.account_number,
    s.ticker,
    s.name AS security_name,
    ip.amount,
    it.name AS income_type,
    a.name AS account_name          -- новая колонка в конец
FROM income_payments ip
JOIN securities s ON s.id_security = ip.id_security
JOIN account a ON a.id_account = ip.id_account
JOIN income_types it ON it.id_income_type = ip.id_income_type;

-- 2. v_commissions_by_day
CREATE OR REPLACE VIEW v_commissions_by_day AS
SELECT
    a.id_account,
    a.account_number,
    date_trunc('day', op.operation_date)::date AS day,
    SUM(op.commission) AS total_commission,
    COUNT(op.id_operation) AS operations_count,
    a.name AS account_name          -- новая колонка в конец
FROM operation_register op
JOIN account a ON a.id_account = op.id_account
GROUP BY a.id_account, a.account_number, a.name, date_trunc('day', op.operation_date);