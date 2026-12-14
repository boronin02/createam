package com.example.securities.service;

import com.example.securities.dto.YieldPeriodResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class YieldCalculationService {
    private final JdbcTemplate jdbcTemplate;
    private final PriceHistoryService priceHistoryService;

    public YieldPeriodResponse calculate(Long accountId, LocalDate t0, LocalDate t1) {
        long totalDays = ChronoUnit.DAYS.between(t0, t1);
        if (totalDays <= 0) throw new IllegalArgumentException("Дата окончания должна быть позже даты начала");

        // Восстановление состава портфеля на T0
        // Берем текущий портфель и откатываем операции назад до T0
        String portfolioAtT0Sql = """
            SELECT op.id_security, s.ticker, 
                   SUM(CASE WHEN ot.name IN ('Покупка', 'Зачисление') THEN op.quantity ELSE -op.quantity END) as qty_at_t0
            FROM operation_register op
            JOIN operation_types ot ON op.id_operation_type = ot.id_operation_type
            JOIN securities s ON s.id_security = op.id_security
            WHERE op.id_account = ? AND op.operation_date <= ? AND op.id_security IS NOT NULL
            GROUP BY op.id_security, s.ticker
        """;

        List<Map<String, Object>> portfolioAtT0 = jdbcTemplate.queryForList(portfolioAtT0Sql, accountId, t0);

        BigDecimal s0 = BigDecimal.ZERO;
        BigDecimal s1 = BigDecimal.ZERO;

        // Считаем S0
        for (Map<String, Object> row : portfolioAtT0) {
            Long secId = ((Number) row.get("id_security")).longValue();
            String ticker = (String) row.get("ticker");
            BigDecimal qtyAtT0 = new BigDecimal(row.get("qty_at_t0").toString());

            if (qtyAtT0.compareTo(BigDecimal.ZERO) > 0) {
                // Берем цену на T0 из PriceHistoryService
                BigDecimal priceAtT0 = priceHistoryService.getClosePrice(secId, ticker, t0);
                if (priceAtT0.compareTo(BigDecimal.ZERO) == 0) {
                    System.out.println("WARN: нет цены на " + t0 + " для " + ticker);
                }
                s0 = s0.add(qtyAtT0.multiply(priceAtT0));
            }
        }

        String portfolioNowSql = """
            SELECT pa.id_security, pa.quantity, s.current_price
            FROM portfolio_of_assets pa
            JOIN securities s ON s.id_security = pa.id_security
            WHERE pa.id_account = ?
        """;

        List<Map<String, Object>> portfolioNow = jdbcTemplate.queryForList(portfolioNowSql, accountId);

        for (Map<String, Object> row : portfolioNow) {
            BigDecimal currentQty = new BigDecimal(row.get("quantity").toString());
            BigDecimal currentPrice = new BigDecimal(row.get("current_price").toString());
            s1 = s1.add(currentQty.multiply(currentPrice));
        }

        // Денежные потоки (CF) и Дивиденды (D)
        String cashFlowSql = """
            SELECT op.operation_date, op.total_amount, op.commission, ot.name as op_type
        FROM operation_register op
        JOIN operation_types ot ON op.id_operation_type = ot.id_operation_type
        WHERE op.id_account = ?
                AND op.operation_date >= ?
                AND op.operation_date < ?
                AND op.id_security IS NOT NULL
        """;
        java.sql.Timestamp t0Start = java.sql.Timestamp.valueOf(t0.atStartOfDay());
        java.sql.Timestamp t1NextDay = java.sql.Timestamp.valueOf(t1.plusDays(1).atStartOfDay());

        List<Map<String, Object>> ops = jdbcTemplate.queryForList(cashFlowSql, accountId, t0Start, t1NextDay);

    BigDecimal deltaCf = BigDecimal.ZERO;
    BigDecimal weightedCf = BigDecimal.ZERO;

    for (Map<String, Object> op : ops) {
        java.sql.Timestamp opTs = (java.sql.Timestamp) op.get("operation_date");
        LocalDate opDate = opTs.toLocalDateTime().toLocalDate();

        BigDecimal amount = new BigDecimal(op.get("total_amount").toString());
        BigDecimal commission = new BigDecimal(op.get("commission").toString());
        String type = (String) op.get("op_type");

        BigDecimal cf = BigDecimal.ZERO;
        if (type.equals("Покупка") || type.equals("Зачисление")) {
            cf = amount.add(commission); // Поток в портфель (+)
        } else if (type.equals("Продажа") || type.equals("Списание")) {
            cf = amount.subtract(commission).negate(); // Поток из портфеля (-)
        }

        deltaCf = deltaCf.add(cf);

        // Считаем вес Wi: (Дней от сделки до T1) / Всего дней
        long daysFromOpToT1 = ChronoUnit.DAYS.between(opDate, t1); //от сделки до конца периода
        BigDecimal weight = new BigDecimal(daysFromOpToT1).divide(new BigDecimal(totalDays), 4, RoundingMode.HALF_UP);

        weightedCf = weightedCf.add(cf.multiply(weight));
    }

    String dividendsSql = "SELECT COALESCE(SUM(amount), 0) FROM income_payments WHERE id_account = ? AND payment_date > ? AND payment_date <= ?";
    BigDecimal dividends = jdbcTemplate.queryForObject(dividendsSql, BigDecimal.class, accountId, t0, t1);

    // Формула Дитца
    // Доходность в рублях = S1 - S0 + D - CF
    BigDecimal yieldRub = s1.subtract(s0).add(dividends).subtract(deltaCf);

    // Знаменатель: S0 + Сумма(CFi * Wi)
    BigDecimal denominator = s0.add(weightedCf);

        BigDecimal yieldPercent = BigDecimal.ZERO;
        if (denominator.compareTo(BigDecimal.ZERO) != 0) {
            yieldPercent = yieldRub
                    .divide(denominator, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .setScale(2, RoundingMode.HALF_UP);
        } else if (deltaCf.compareTo(BigDecimal.ZERO) != 0) {
            // Все деньги пришли в последний день — Дитц не работает, считаем простую доходность от вложенного
            yieldPercent = yieldRub
                    .divide(deltaCf, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .setScale(2, RoundingMode.HALF_UP);
        }

    return new YieldPeriodResponse(accountId, t0, t1, s0, s1, deltaCf, dividends, yieldRub, yieldPercent);
}

private BigDecimal getCurrentPrice(Long idSecurity) {
    return jdbcTemplate.queryForObject("SELECT current_price FROM securities WHERE id_security = ?", BigDecimal.class, idSecurity);
}
}
