-- ============================================================
-- V1: Полная инициализация базы данных "Учет ценных бумаг" (Multicurrency)
-- ============================================================

-- ==========================================
-- 1. СПРАВОЧНИКИ
-- ==========================================
CREATE TABLE currency_directory (
    id_currency     SERIAL PRIMARY KEY,
    code            VARCHAR(3)  NOT NULL UNIQUE,
    name_ru         VARCHAR(50) NOT NULL,
    symbol          VARCHAR(5)  NOT NULL
);

CREATE TABLE types_securities (
    id_type         SMALLSERIAL PRIMARY KEY,
    name            VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE operation_types (
    id_operation_type SMALLINT PRIMARY KEY,
    name              VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE income_types (
    id_income_type  SMALLINT PRIMARY KEY,
    name            VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE issuers (
    id_issuer       BIGSERIAL PRIMARY KEY,
    name            VARCHAR(255) NOT NULL,
    inn             VARCHAR(12)  NOT NULL UNIQUE
);

CREATE TABLE participants (
    id_investor     BIGSERIAL PRIMARY KEY,
    last_name       VARCHAR(100) NOT NULL,
    first_name      VARCHAR(100) NOT NULL,
    middle_name     VARCHAR(100),
    email           VARCHAR(255) NOT NULL UNIQUE,
    phone           VARCHAR(30),
    username        VARCHAR(100) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    inn             VARCHAR(12)
);

-- ==========================================
-- 2. ОСНОВНЫЕ ТАБЛИЦЫ
-- ==========================================
CREATE TABLE account (
    id_account      BIGSERIAL PRIMARY KEY,
    account_number  VARCHAR(30) NOT NULL UNIQUE,
    id_investor     BIGINT      NOT NULL REFERENCES participants(id_investor) ON DELETE RESTRICT,
    name            VARCHAR(100),
    CONSTRAINT account_number_digits_only CHECK (account_number ~ '^[0-9]+$')
);

CREATE TABLE securities (
    id_security       BIGSERIAL PRIMARY KEY,
    id_issuer         BIGINT      REFERENCES issuers(id_issuer) ON DELETE RESTRICT,
    id_type           SMALLINT    NOT NULL REFERENCES types_securities(id_type) ON DELETE RESTRICT,
    ticker            VARCHAR(30) NOT NULL UNIQUE,
    isin              VARCHAR(12) UNIQUE,
    name              VARCHAR(255) NOT NULL,
    current_price     NUMERIC(18,4) NOT NULL CHECK (current_price >= 0),
    prev_close_price  NUMERIC(18,4) CHECK (prev_close_price >= 0),
    updated_at        TIMESTAMPTZ,
    session_status    VARCHAR(10) CHECK (session_status IN ('OPEN','CLOSED','BREAK'))
);

CREATE TABLE account_balances (
    id_account  BIGINT NOT NULL REFERENCES account(id_account) ON DELETE RESTRICT,
    id_currency INT NOT NULL REFERENCES currency_directory(id_currency) ON DELETE RESTRICT,
    amount      NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    PRIMARY KEY (id_account, id_currency)
);

CREATE TABLE portfolio_of_assets (
    id_record               BIGSERIAL PRIMARY KEY,
    id_account              BIGINT NOT NULL REFERENCES account(id_account) ON DELETE RESTRICT,
    id_security             BIGINT NOT NULL REFERENCES securities(id_security) ON DELETE RESTRICT,
    quantity                BIGINT NOT NULL CHECK (quantity >= 0),
    average_purchase_price  NUMERIC(18,4) NOT NULL CHECK (average_purchase_price >= 0),
    UNIQUE (id_account, id_security)
);

CREATE TABLE operation_register (
    id_operation       BIGSERIAL PRIMARY KEY,
    id_account         BIGINT NOT NULL REFERENCES account(id_account) ON DELETE RESTRICT,
    id_security        BIGINT REFERENCES securities(id_security) ON DELETE RESTRICT,
    id_operation_type  SMALLINT NOT NULL REFERENCES operation_types(id_operation_type) ON DELETE RESTRICT,
    id_currency        INT REFERENCES currency_directory(id_currency) ON DELETE RESTRICT,
    quantity           BIGINT NOT NULL CHECK (quantity > 0),
    price              NUMERIC(18,4) NOT NULL CHECK (price >= 0),
    total_amount       NUMERIC(18,4) NOT NULL CHECK (total_amount >= 0),
    commission         NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (commission >= 0),
    operation_date     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE income_payments (
    id_payment      BIGSERIAL PRIMARY KEY,
    id_account      BIGINT NOT NULL REFERENCES account(id_account) ON DELETE RESTRICT,
    id_security     BIGINT NOT NULL REFERENCES securities(id_security) ON DELETE RESTRICT,
    amount          NUMERIC(18,4) NOT NULL CHECK (amount > 0),
    id_income_type  SMALLINT NOT NULL REFERENCES income_types(id_income_type) ON DELETE RESTRICT,
    payment_date    DATE NOT NULL
);

CREATE TABLE price_history (
    id_history   BIGSERIAL PRIMARY KEY,
    id_security  BIGINT NOT NULL REFERENCES securities(id_security) ON DELETE CASCADE,
    trade_date   DATE NOT NULL,
    close_price  NUMERIC(18,4) NOT NULL CHECK (close_price >= 0),
    UNIQUE (id_security, trade_date)
);

-- ИНДЕКСЫ
CREATE INDEX idx_securities_issuer  ON securities(id_issuer);
CREATE INDEX idx_securities_type    ON securities(id_type);
CREATE INDEX idx_op_account         ON operation_register(id_account);
CREATE INDEX idx_op_security        ON operation_register(id_security);
CREATE INDEX idx_op_date            ON operation_register(operation_date);
CREATE INDEX idx_portfolio_account  ON portfolio_of_assets(id_account);
CREATE INDEX idx_price_history_lookup ON price_history(id_security, trade_date);

-- ==========================================
-- 3. ФУНКЦИИ И ТРИГГЕРЫ
-- ==========================================

-- 3.1 Пересчет конкретной позиции в портфеле
CREATE OR REPLACE FUNCTION fn_recalculate_portfolio_item(p_account_id BIGINT, p_security_id BIGINT)
RETURNS VOID AS $$
DECLARE
    rec       RECORD;
    v_qty     BIGINT := 0;
    v_avg     NUMERIC(18,4) := 0;
BEGIN
    IF p_account_id IS NULL OR p_security_id IS NULL THEN RETURN; END IF;

    FOR rec IN
        SELECT op.quantity, op.price, ot.name AS op_name
        FROM operation_register op
        JOIN operation_types ot ON ot.id_operation_type = op.id_operation_type
        WHERE op.id_account = p_account_id AND op.id_security = p_security_id
        ORDER BY op.operation_date ASC, op.id_operation ASC
    LOOP
        IF rec.op_name IN ('Покупка', 'Зачисление') THEN
            v_avg := ((v_qty * v_avg) + (rec.quantity * rec.price)) / (v_qty + rec.quantity);
            v_qty := v_qty + rec.quantity;
        ELSIF rec.op_name IN ('Продажа', 'Списание') THEN
            IF v_qty < rec.quantity THEN
                RAISE EXCEPTION 'Недостаточно бумаг на счёте % для операции (доступно %, требуется %)',
                    p_account_id, v_qty, rec.quantity;
            END IF;
            v_qty := v_qty - rec.quantity;
            IF v_qty = 0 THEN v_avg := 0; END IF;
        END IF;
    END LOOP;

    IF v_qty > 0 THEN
        INSERT INTO portfolio_of_assets (id_account, id_security, quantity, average_purchase_price)
        VALUES (p_account_id, p_security_id, v_qty, v_avg)
        ON CONFLICT (id_account, id_security)
        DO UPDATE SET quantity               = EXCLUDED.quantity,
                      average_purchase_price = EXCLUDED.average_purchase_price;
    ELSE
        DELETE FROM portfolio_of_assets WHERE id_account = p_account_id AND id_security = p_security_id;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 3.2 Триггер на пересчет портфеля
CREATE OR REPLACE FUNCTION fn_sync_portfolio_on_operation()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM fn_recalculate_portfolio_item(OLD.id_account, OLD.id_security);
        RETURN OLD;
    ELSIF TG_OP = 'INSERT' THEN
        PERFORM fn_recalculate_portfolio_item(NEW.id_account, NEW.id_security);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.id_account IS DISTINCT FROM NEW.id_account OR OLD.id_security IS DISTINCT FROM NEW.id_security THEN
            PERFORM fn_recalculate_portfolio_item(OLD.id_account, OLD.id_security);
        END IF;
        PERFORM fn_recalculate_portfolio_item(NEW.id_account, NEW.id_security);
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_portfolio_on_operation
AFTER INSERT OR UPDATE OR DELETE ON operation_register
FOR EACH ROW EXECUTE FUNCTION fn_sync_portfolio_on_operation();

-- 3.3 Триггер на списание/начисление денег с кошелька
CREATE OR REPLACE FUNCTION fn_update_balances_on_operation()
RETURNS TRIGGER AS $$
DECLARE
    v_base_currency INT := 1; -- RUB
    v_security_type SMALLINT;
    v_security_ticker VARCHAR(30);
    v_target_currency_code VARCHAR(3);
    v_target_currency_id INT;
    v_currency_security_id BIGINT;
BEGIN
    -- ЛОГИКА ДЛЯ ОТКАТА (DELETE)
    IF TG_OP = 'DELETE' THEN
        IF OLD.id_security IS NOT NULL THEN
            IF OLD.id_operation_type = 1 THEN
                UPDATE account_balances SET amount = amount + (OLD.total_amount + OLD.commission) WHERE id_account = OLD.id_account AND id_currency = v_base_currency;
            ELSIF OLD.id_operation_type = 2 THEN
                UPDATE account_balances SET amount = amount - (OLD.total_amount - OLD.commission) WHERE id_account = OLD.id_account AND id_currency = v_base_currency;
            END IF;

            SELECT ticker, id_type INTO v_security_ticker, v_security_type FROM securities WHERE id_security = OLD.id_security;
            IF v_security_type = 4 THEN
                v_target_currency_code := REPLACE(v_security_ticker, 'RUB', '');
                SELECT id_currency INTO v_target_currency_id FROM currency_directory WHERE code = v_target_currency_code;
                IF OLD.id_operation_type = 1 AND v_target_currency_id IS NOT NULL THEN
                    UPDATE account_balances SET amount = amount - OLD.quantity WHERE id_account = OLD.id_account AND id_currency = v_target_currency_id;
                END IF;
            END IF;
        ELSE
            IF OLD.id_operation_type = 3 THEN
                UPDATE account_balances SET amount = amount - OLD.total_amount WHERE id_account = OLD.id_account AND id_currency = COALESCE(OLD.id_currency, 1);
            ELSIF OLD.id_operation_type = 4 THEN
                UPDATE account_balances SET amount = amount + OLD.total_amount WHERE id_account = OLD.id_account AND id_currency = COALESCE(OLD.id_currency, 1);
            END IF;
        END IF;
        RETURN OLD;
    END IF;

    -- ЛОГИКА ДЛЯ INSERT / UPDATE
    IF NEW.id_security IS NOT NULL THEN
        -- 1. ОПЕРАЦИИ С БУМАГАМИ (Списываем/начисляем рубли)
        IF NEW.id_operation_type = 1 THEN
            UPDATE account_balances SET amount = amount - (NEW.total_amount + NEW.commission) WHERE id_account = NEW.id_account AND id_currency = v_base_currency;
        ELSIF NEW.id_operation_type = 2 THEN
            INSERT INTO account_balances (id_account, id_currency, amount)
            VALUES (NEW.id_account, v_base_currency, NEW.total_amount - NEW.commission)
            ON CONFLICT (id_account, id_currency)
            DO UPDATE SET amount = account_balances.amount + (NEW.total_amount - NEW.commission);
        END IF;

        -- 2. ЕСЛИ КУПИЛИ/ПРОДАЛИ ВАЛЮТУ
        SELECT ticker, id_type INTO v_security_ticker, v_security_type FROM securities WHERE id_security = NEW.id_security;

        IF v_security_type = 4 THEN
            v_target_currency_code := REPLACE(v_security_ticker, 'RUB', '');
            SELECT id_currency INTO v_target_currency_id FROM currency_directory WHERE code = v_target_currency_code;

            IF v_target_currency_id IS NOT NULL THEN
                IF NEW.id_operation_type = 1 THEN
                    INSERT INTO account_balances (id_account, id_currency, amount)
                    VALUES (NEW.id_account, v_target_currency_id, NEW.quantity)
                    ON CONFLICT (id_account, id_currency)
                    DO UPDATE SET amount = account_balances.amount + EXCLUDED.amount;
                ELSIF NEW.id_operation_type = 2 THEN
                    UPDATE account_balances SET amount = amount - NEW.quantity WHERE id_account = NEW.id_account AND id_currency = v_target_currency_id;
                END IF;
            END IF;
        END IF;

    ELSE
        -- 3. ДЕНЕЖНЫЕ ОПЕРАЦИИ (Пополнение/Вывод)
        IF NEW.id_operation_type = 3 THEN
            v_target_currency_id := COALESCE(NEW.id_currency, 1);

            -- Если пополняем НЕ рубли (иностранной валютой), то нужно создать/обновить её как актив в портфеле
            IF v_target_currency_id != 1 THEN
                -- Находим код валюты (USD, EUR) и соответствующий тикер (USDRUB)
                SELECT code INTO v_target_currency_code FROM currency_directory WHERE id_currency = v_target_currency_id;
                SELECT id_security INTO v_currency_security_id FROM securities WHERE ticker = v_target_currency_code || 'RUB';

                IF v_currency_security_id IS NOT NULL THEN
                    -- Создаем/обновляем запись в портфеле (это сделает триггер fn_recalculate_portfolio_item,
                    -- но проще обновить напрямую, так как это пополнение, а не торговля)
                    INSERT INTO portfolio_of_assets (id_account, id_security, quantity, average_purchase_price)
                    VALUES (NEW.id_account, v_currency_security_id, NEW.total_amount, 1.0)
                    ON CONFLICT (id_account, id_security)
                    DO UPDATE SET quantity = portfolio_of_assets.quantity + EXCLUDED.quantity;
                END IF;
            END IF;

            -- Начисляем валюту на баланс
            INSERT INTO account_balances (id_account, id_currency, amount)
            VALUES (NEW.id_account, v_target_currency_id, NEW.total_amount)
            ON CONFLICT (id_account, id_currency)
            DO UPDATE SET amount = account_balances.amount + EXCLUDED.amount;

        ELSIF NEW.id_operation_type = 4 THEN
            UPDATE account_balances SET amount = amount - NEW.total_amount WHERE id_account = NEW.id_account AND id_currency = COALESCE(NEW.id_currency, 1);
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_balances_on_operation
AFTER INSERT OR UPDATE OR DELETE ON operation_register
FOR EACH ROW EXECUTE FUNCTION fn_update_balances_on_operation();

-- 3.4 Функция текущей доходности счета
CREATE OR REPLACE FUNCTION fn_get_portfolio_yield(p_account_id BIGINT)
RETURNS NUMERIC AS $$
DECLARE
    v_invested_sum NUMERIC;
    v_current_value NUMERIC;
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

    IF v_invested_sum <= 0 THEN RETURN 0; END IF;
    RETURN ROUND(((v_current_value - v_invested_sum) / v_invested_sum) * 100, 2);
END;
$$ LANGUAGE plpgsql;

-- 3.5 Функция расчета общего баланса кошелька в рублях
CREATE OR REPLACE FUNCTION fn_get_account_balance_rub(p_account_id BIGINT)
RETURNS NUMERIC AS $$
BEGIN
    RETURN COALESCE((
        SELECT SUM(
            ab.amount * CASE
                WHEN c.code = 'RUB' THEN 1.0
                ELSE COALESCE((SELECT s.current_price FROM securities s WHERE s.ticker = c.code || 'RUB'), 1.0)
            END
        )
        FROM account_balances ab
        JOIN currency_directory c ON c.id_currency = ab.id_currency
        WHERE ab.id_account = p_account_id
    ), 0);
END;
$$ LANGUAGE plpgsql;


-- ==========================================
-- 4. ПРЕДСТАВЛЕНИЯ (VIEW)
-- ==========================================

CREATE VIEW v_portfolio_pnl AS
SELECT
    pa.id_account, a.account_number, s.id_security, s.ticker, s.name AS security_name,
    pa.quantity, pa.average_purchase_price, s.current_price,
    (pa.quantity * s.current_price) AS current_value,
    ((s.current_price - pa.average_purchase_price) * pa.quantity) AS unrealized_pnl,
    CASE WHEN pa.average_purchase_price > 0
         THEN ROUND((((s.current_price - pa.average_purchase_price) / pa.average_purchase_price) * 100), 2)
         ELSE 0 END AS yield_percent
FROM portfolio_of_assets pa
JOIN account a ON a.id_account = pa.id_account
JOIN securities s ON s.id_security = pa.id_security;

CREATE VIEW v_portfolio_summary AS
SELECT
    id_account, COUNT(id_security) AS total_assets,
    SUM(current_value) AS total_value, SUM(unrealized_pnl) AS total_pnl
FROM v_portfolio_pnl GROUP BY id_account;

CREATE OR REPLACE VIEW v_accounts_summary AS
SELECT
    a.id_account, a.account_number, a.name AS account_name,
    COALESCE(ps.total_assets, 0) AS total_assets,
    COALESCE(ps.total_value, 0) AS total_value,
    COALESCE(ps.total_pnl, 0) AS total_pnl,
    fn_get_portfolio_yield(a.id_account) AS yield_percent,
    COALESCE(ps.total_value, 0) - COALESCE(
        (SELECT SUM(CASE WHEN id_operation_type = 1 THEN total_amount + commission WHEN id_operation_type = 2 THEN -(total_amount - commission) ELSE 0 END)
         FROM operation_register WHERE id_account = a.id_account AND id_security IS NOT NULL), 0) AS yield_rub,

    -- ТЕПЕРЬ ЭТО ТОЛЬКО СВОБОДНЫЕ РУБЛИ:
    COALESCE((SELECT amount FROM account_balances WHERE id_account = a.id_account AND id_currency = 1), 0) AS cash_balance_rub,

    -- ОБЩАЯ СТОИМОСТЬ СЧЕТА (Активы + Все валюты в рублях):
    COALESCE(ps.total_value, 0) + fn_get_account_balance_rub(a.id_account) AS total_portfolio_value
FROM account a
LEFT JOIN v_portfolio_summary ps ON a.id_account = ps.id_account;

CREATE VIEW v_operation_history AS
SELECT
    op.id_operation, op.operation_date, a.account_number, ot.name AS operation_type,
    s.ticker, s.name AS security_name, op.quantity, op.price, op.total_amount, op.commission
FROM operation_register op
JOIN operation_types ot ON ot.id_operation_type = op.id_operation_type
JOIN account a ON a.id_account = op.id_account
LEFT JOIN securities s ON s.id_security = op.id_security;

CREATE VIEW v_income_summary AS
SELECT
    ip.id_payment, ip.payment_date, a.account_number, s.ticker, s.name AS security_name,
    ip.amount, it.name AS income_type
FROM income_payments ip
JOIN securities s ON s.id_security = ip.id_security
JOIN account a ON a.id_account = ip.id_account
JOIN income_types it ON it.id_income_type = ip.id_income_type;

CREATE VIEW v_securities_detailed AS
SELECT
    s.id_security, s.ticker, s.isin, s.name, s.current_price, s.prev_close_price,
    (s.current_price - s.prev_close_price) AS daily_change_rub,
    CASE WHEN s.prev_close_price > 0 THEN ((s.current_price - s.prev_close_price) / s.prev_close_price) * 100 ELSE 0 END AS daily_change_percent,
    ts.name AS type_name,
    COALESCE(iss.name, 'Московская Биржа') AS issuer_name,
    -- АВТОМАТИЧЕСКИ ПОДТЯГИВАЕМ СИМВОЛ ВАЛЮТЫ, ЕСЛИ ЭТО ВАЛЮТА
    COALESCE(cd.symbol, '₽') AS currency_symbol,
    COALESCE(cd.name_ru, 'Российский рубль') AS currency_name
FROM securities s
JOIN types_securities ts ON ts.id_type = s.id_type
LEFT JOIN issuers iss ON iss.id_issuer = s.id_issuer
-- ДЖОЙН: если тикер заканчивается на RUB, отрезаем RUB и ищем по коду
LEFT JOIN currency_directory cd ON cd.code = REPLACE(s.ticker, 'RUB', '');

CREATE VIEW v_market_data_freshness AS
SELECT
    s.id_security, s.ticker, s.name, s.updated_at, s.session_status,
    CASE WHEN s.updated_at IS NULL THEN 'NO_DATA'
         WHEN s.updated_at < now() - INTERVAL '1 day' THEN 'STALE'
         ELSE 'FRESH' END AS freshness
FROM securities s;

CREATE VIEW v_commissions_by_day AS
SELECT
    a.id_account, a.account_number, date_trunc('day', op.operation_date)::date AS day,
    SUM(op.commission) AS total_commission, COUNT(op.id_operation) AS operations_count
FROM operation_register op
JOIN account a ON a.id_account = op.id_account
GROUP BY a.id_account, a.account_number, date_trunc('day', op.operation_date);

-- ==========================================
-- 5. ЗАПОЛНЕНИЕ ДАННЫМИ СПРАВОЧНИКИ
-- ==========================================

INSERT INTO types_securities (id_type, name) VALUES (1, 'Акция'), (2, 'Облигация'), (3, 'Пай (ETF)'), (4, 'Валюта');
INSERT INTO operation_types (id_operation_type, name) VALUES (1, 'Покупка'), (2, 'Продажа'), (3, 'Зачисление'), (4, 'Списание');
INSERT INTO income_types (id_income_type, name) VALUES (1, 'Дивиденд'), (2, 'Купон');
INSERT INTO currency_directory (code, name_ru, symbol) VALUES
    ('RUB', 'Российский рубль', '₽'),
    ('USD', 'Доллар США', '$'),
    ('EUR', 'Евро', '€'),
    ('CNY', 'Китайский юань', '¥'),
    ('GBP', 'Фунт стерлингов', '£'),
    ('CHF', 'Швейцарский франк', '₣'),
    ('JPY', 'Японская иена', '¥'),
    ('HKD', 'Гонконгский доллар', 'HK$'),
    ('TRY', 'Турецкая лира', '₺'),
    ('KZT', 'Казахстанский тенге', '₸'),
    ('UZS', 'Узбекский сум', 'som'),
    ('BYN', 'Белорусский рубль', 'Br'),
    ('AMD', 'Армянский драм', '֏');

-- ==========================================
-- 6. КОММЕНТАРИИ К ОБЪЕКТАМ
-- ==========================================
COMMENT ON TABLE participants IS 'Участники (инвесторы).';
COMMENT ON TABLE account IS 'Счета пользователей (мультивалютные).';
COMMENT ON TABLE account_balances IS 'Кошелек пользователя (остатки по валютам).';
COMMENT ON TABLE securities IS 'Справочник ценных бумаг и валютных пар.';
COMMENT ON TABLE operation_register IS 'Журнал всех операций.';
COMMENT ON TABLE portfolio_of_assets IS 'Текущее состояние портфеля (обновляется триггерами).';
COMMENT ON TABLE income_payments IS 'Выплаты дивидендов и купонов.';
COMMENT ON TABLE price_history IS 'Кэш исторических цен закрытия.';
COMMENT ON TABLE income_types IS 'Справочник типов доходов.';
COMMENT ON TABLE types_securities IS 'Справочник типов бумаг.';
COMMENT ON TABLE operation_types IS 'Справочник типов операций.';
COMMENT ON TABLE issuers IS 'Справочник эмитентов.';
COMMENT ON TABLE currency_directory IS 'Справочник валют.';

COMMENT ON VIEW v_portfolio_pnl IS 'Текущий состав портфеля с PnL и доходностью.';
COMMENT ON VIEW v_portfolio_summary IS 'Агрегированная сводка по счету.';
COMMENT ON VIEW v_accounts_summary IS 'Список счетов с текущей доходностью и свободными средствами.';
COMMENT ON VIEW v_operation_history IS 'История операций по счету.';
COMMENT ON VIEW v_income_summary IS 'История выплат доходов.';
COMMENT ON VIEW v_securities_detailed IS 'Расширенный справочник бумаг с изменением цены за день.';
COMMENT ON VIEW v_market_data_freshness IS 'Мониторинг свежести котировок.';
COMMENT ON VIEW v_commissions_by_day IS 'Суммарные комиссии по дням.';

COMMENT ON FUNCTION fn_recalculate_portfolio_item(BIGINT, BIGINT) IS 'Пересчитывает портфель по конкретной бумаге и счету.';
COMMENT ON FUNCTION fn_sync_portfolio_on_operation() IS 'Синхронизирует portfolio_of_assets при изменениях в operation_register.';
COMMENT ON FUNCTION fn_get_portfolio_yield(BIGINT) IS 'Возвращает текущую доходность счета в процентах.';
COMMENT ON FUNCTION fn_get_account_balance_rub(BIGINT) IS 'Возвращает общую сумму свободных средств в рублях по текущим курсам.';

COMMENT ON TRIGGER trg_sync_portfolio_on_operation ON operation_register IS 'Автоматический пересчет портфеля при INSERT, UPDATE или DELETE операции.';
COMMENT ON TRIGGER trg_update_balances_on_operation ON operation_register IS 'Списание/начисление денег на кошелек при операциях.';