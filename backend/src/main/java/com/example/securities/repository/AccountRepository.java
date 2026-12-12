package com.example.securities.repository;

import com.example.securities.dto.AccountDto;
import com.example.securities.dto.AccountSummaryDto;
import com.example.securities.dto.BalanceDto;
import lombok.AllArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
@AllArgsConstructor
public class AccountRepository {
    private final JdbcTemplate jdbcTemplate;

    public boolean isAccountOwnedByUser(Long accountId, String username) {
        String sql = """
                SELECT COUNT(*) 
                FROM account a
                JOIN participants p ON p.id_investor = a.id_investor
                WHERE a.id_account = ? AND p.username = ?
                """;
        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, accountId, username);
        return count != null && count > 0;
    }

    public List<AccountDto> findAccountsByUsername(String username) {
        String sql = """
                SELECT a.id_account, a.account_number, a.name
                FROM account a
                JOIN participants p ON p.id_investor = a.id_investor
                WHERE p.username = ?
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new AccountDto(
                rs.getLong("id_account"),
                rs.getString("account_number"),
                rs.getString("name")
        ), username);
    }

    public Long createAccount(String username, String name) {
        String getInvestorSql = "SELECT id_investor FROM participants WHERE username = ?";
        Long investorId = jdbcTemplate.queryForObject(getInvestorSql, Long.class, username);

        String accountNumber = "40817" + String.format("%015d", (long) (Math.random() * 1_000_000_000_000_000L));

        // Убрали id_currency
        String insertSql = "INSERT INTO account (account_number, id_investor, name) VALUES (?, ?, ?) RETURNING id_account";
        Long newAccountId = jdbcTemplate.queryForObject(insertSql, Long.class, accountNumber, investorId, name);

        // Сразу создаем нулевой баланс в рублях для нового счета
        jdbcTemplate.update("INSERT INTO account_balances (id_account, id_currency, amount) VALUES (?, 1, 0)", newAccountId);

        return newAccountId;
    }

    public void updateAccountName(Long id, String newName) {
        jdbcTemplate.update("UPDATE account SET name = ? WHERE id_account = ?", newName, id);
    }

    public void deleteAccount(Long accountId) {
        jdbcTemplate.update("DELETE FROM account WHERE id_account = ?", accountId);
    }

    public List<AccountSummaryDto> getAccountsSummary(String username) {
        String sql = """
                SELECT v.id_account, v.account_number, v.account_name, v.total_assets, 
                       v.total_value, v.total_pnl, v.yield_percent, v.yield_rub, v.cash_balance_rub, v.total_portfolio_value
                FROM v_accounts_summary v
                JOIN participants p ON p.id_investor = (
                    SELECT id_investor FROM account WHERE id_account = v.id_account
                )
                WHERE p.username = ?
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new AccountSummaryDto(
                rs.getLong("id_account"),
                rs.getString("account_number"),
                rs.getString("account_name"),
                rs.getLong("total_assets"),
                rs.getBigDecimal("total_value"),
                rs.getBigDecimal("total_pnl"),
                rs.getBigDecimal("yield_percent"),
                rs.getBigDecimal("yield_rub"),
                rs.getBigDecimal("cash_balance_rub"),
                rs.getBigDecimal("total_portfolio_value")

        ), username);
    }

    // НОВЫЙ МЕТОД: Получить все валютные остатки на счете
    public List<BalanceDto> getBalances(Long accountId) {
        String sql = """
                SELECT ab.id_currency, c.code, c.name_ru, c.symbol, ab.amount,
                       (ab.amount * CASE 
                           WHEN c.code = 'RUB' THEN 1.0
                           ELSE COALESCE((SELECT current_price FROM securities WHERE ticker = c.code || 'RUB'), 1.0)
                       END) AS amount_in_rub
                FROM account_balances ab
                JOIN currency_directory c ON c.id_currency = ab.id_currency
                WHERE ab.id_account = ?
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new BalanceDto(
                rs.getInt("id_currency"),
                rs.getString("code"),
                rs.getString("name_ru"),
                rs.getString("symbol"),
                rs.getBigDecimal("amount"),
                rs.getBigDecimal("amount_in_rub")
        ), accountId);
    }
}
