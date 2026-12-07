-- ============================================================
-- V12: Справочник типов доходов (исправленная версия)
-- ============================================================

-- 1. Создаем справочник
CREATE TABLE IF NOT EXISTS income_types (
    id_income_type SMALLINT PRIMARY KEY,
    name VARCHAR(30) NOT NULL UNIQUE
);

INSERT INTO income_types (id_income_type, name) VALUES
    (1, 'Дивиденд'),
    (2, 'Купон')
ON CONFLICT (id_income_type) DO NOTHING;

-- 2. Рефакторинг income_payments
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'income_payments' AND column_name = 'type'
    ) THEN
        DROP VIEW IF EXISTS v_income_summary;
        ALTER TABLE income_payments DROP CONSTRAINT IF EXISTS income_payments_type_check;
        ALTER TABLE income_payments RENAME COLUMN type TO id_income_type;

        ALTER TABLE income_payments ALTER COLUMN id_income_type TYPE SMALLINT USING
            CASE
                WHEN id_income_type = 'DIVIDEND' THEN 1
                WHEN id_income_type = 'COUPON' THEN 2
                ELSE id_income_type::SMALLINT
            END;

        ALTER TABLE income_payments ADD CONSTRAINT fk_income_type FOREIGN KEY (id_income_type) REFERENCES income_types(id_income_type);
    END IF;
END $$;

-- 3. Удаление nkd (сначала удаляем View, который зависит от колонки)
DROP VIEW IF EXISTS v_operation_history;
ALTER TABLE operation_register DROP COLUMN IF EXISTS nkd;

-- 4. Восстанавливаем v_operation_history БЕЗ nkd
CREATE VIEW v_operation_history AS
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
    op.commission
FROM operation_register op
JOIN operation_types ot ON ot.id_operation_type = op.id_operation_type
JOIN account         a  ON a.id_account          = op.id_account
LEFT JOIN securities s  ON s.id_security         = op.id_security;

-- 5. Восстанавливаем v_income_summary
DROP VIEW IF EXISTS v_income_summary;
CREATE VIEW v_income_summary AS
SELECT
    ip.id_payment,
    ip.payment_date,
    a.account_number,
    s.ticker,
    s.name AS security_name,
    ip.amount,
    it.name AS income_type
FROM income_payments ip
JOIN securities s ON s.id_security = ip.id_security
JOIN account a ON a.id_account = ip.id_account
JOIN income_types it ON it.id_income_type = ip.id_income_type;