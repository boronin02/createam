-- ============================================================
-- V3: Начисление дивидендов/куполов на рублёвый баланс
-- ============================================================

CREATE OR REPLACE FUNCTION fn_update_balance_on_income()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO account_balances (id_account, id_currency, amount)
        VALUES (NEW.id_account, 1, NEW.amount)
        ON CONFLICT (id_account, id_currency)
        DO UPDATE SET amount = account_balances.amount + EXCLUDED.amount;

    ELSIF TG_OP = 'DELETE' THEN
        UPDATE account_balances
        SET amount = amount - OLD.amount
        WHERE id_account = OLD.id_account AND id_currency = 1;

    ELSIF TG_OP = 'UPDATE' THEN
        -- снимаем старую сумму и добавляем новую
        UPDATE account_balances
        SET amount = amount - OLD.amount
        WHERE id_account = OLD.id_account AND id_currency = 1;

        INSERT INTO account_balances (id_account, id_currency, amount)
        VALUES (NEW.id_account, 1, NEW.amount)
        ON CONFLICT (id_account, id_currency)
        DO UPDATE SET amount = account_balances.amount + EXCLUDED.amount;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_balance_on_income
AFTER INSERT OR UPDATE OR DELETE ON income_payments
FOR EACH ROW EXECUTE FUNCTION fn_update_balance_on_income();