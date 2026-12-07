CREATE TABLE IF NOT EXISTS price_history (
    id_history   BIGSERIAL PRIMARY KEY,
    id_security  BIGINT NOT NULL REFERENCES securities(id_security) ON DELETE CASCADE,
    trade_date   DATE NOT NULL,
    close_price  NUMERIC(18,4) NOT NULL CHECK (close_price >= 0),
    UNIQUE (id_security, trade_date)
);
CREATE INDEX IF



NOT EXISTS idx_price_history_lookup ON price_history (id_security, trade_date);