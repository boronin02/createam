package com.example.securities.repository;

import com.example.securities.dto.PortfolioItemDto;
import com.example.securities.dto.PortfolioSummaryDto;
import lombok.AllArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Repository
@AllArgsConstructor
public class PortfolioRepository {
    private final JdbcTemplate jdbcTemplate;

    public List<PortfolioItemDto> getPortfolioByAccount(Long accountId) {
        String sql = """
                SELECT id_account, account_number, id_security, ticker, security_name,
                       quantity, average_purchase_price, current_price, current_value,
                       unrealized_pnl, yield_percent, type_name
                FROM v_portfolio_pnl
                WHERE id_account = ?
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> new PortfolioItemDto(
                rs.getLong("id_account"),
                rs.getString("account_number"),
                rs.getLong("id_security"),
                rs.getString("ticker"),
                rs.getString("security_name"),
                rs.getLong("quantity"),
                rs.getBigDecimal("average_purchase_price"),
                rs.getBigDecimal("current_price"),
                rs.getBigDecimal("current_value"),
                rs.getBigDecimal("unrealized_pnl"),
                rs.getBigDecimal("yield_percent"),
                rs.getString("type_name")
        ), accountId);
    }

    public PortfolioSummaryDto getPortfolioSummary(Long accountId) {
        String sql = "SELECT total_assets, total_value, total_pnl FROM v_portfolio_summary WHERE id_account = ?";

        List<PortfolioSummaryDto> list = jdbcTemplate.query(sql, (rs, rowNum) -> {
            BigDecimal totalValue = rs.getBigDecimal("total_value");

            // Считаем вложения
            BigDecimal invested = getInvestedAmount(accountId);

            // Чистая прибыль в рублях = Текущая стоимость - Вложенные средства
            BigDecimal yieldRub = totalValue.subtract(invested);

            // Доходность в % (защита от деления на ноль)
            BigDecimal yieldPercent = BigDecimal.ZERO;
            if (invested.compareTo(BigDecimal.ZERO) > 0) {
                yieldPercent = yieldRub.divide(invested, 4, java.math.RoundingMode.HALF_UP)
                        .multiply(new BigDecimal(100))
                        .setScale(2, java.math.RoundingMode.HALF_UP);
            }

            return new PortfolioSummaryDto(
                    rs.getLong("total_assets"),
                    totalValue,
                    rs.getBigDecimal("total_pnl"),
                    yieldRub,
                    yieldPercent
            );
        }, accountId);

        // Если портфель пуст, возвращаем нули
        return list.isEmpty()
                ? new PortfolioSummaryDto(0L, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO)
                : list.get(0);
    }

    public BigDecimal getInvestedAmount(Long accountId) {
        String sql = """
                SELECT COALESCE(SUM(
                    CASE 
                        WHEN id_operation_type = 1 THEN total_amount + commission 
                        WHEN id_operation_type = 2 THEN -(total_amount - commission) 
                        ELSE 0 
                    END
                ), 0)
                FROM operation_register
                WHERE id_account = ? AND id_security IS NOT NULL
                """;
        return jdbcTemplate.queryForObject(sql, BigDecimal.class, accountId);
    }

    public java.math.BigDecimal getPortfolioYield(Long accountId) {
        String sql = "SELECT fn_get_portfolio_yield(?)";
        return jdbcTemplate.queryForObject(sql, java.math.BigDecimal.class, accountId);
    }

    public Map<String, Object> getSecurityYieldInAccount(Long accountId, String ticker) {
        String sql = """
                SELECT ticker, security_name, quantity, average_purchase_price, 
                       current_price, current_value, unrealized_pnl, yield_percent
                FROM v_portfolio_pnl
                WHERE id_account = ? AND ticker = ?
                """;
        List<Map<String, Object>> result = jdbcTemplate.queryForList(sql, accountId, ticker.toUpperCase());
        return result.isEmpty() ? null : result.get(0);
    }
}
