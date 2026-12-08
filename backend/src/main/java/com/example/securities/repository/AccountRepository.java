package com.example.securities.repository;

import com.example.securities.dto.AccountDto;
import com.example.securities.dto.AccountSummaryDto;
import lombok.AllArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
@AllArgsConstructor
public class AccountRepository {
    private final JdbcTemplate jdbcTemplate;

    public List<AccountDto> findAccountsByUsername(String username) {
        String sql = """
                SELECT a.id_account, a.account_number, a.name, c.code
                FROM account a
                JOIN participants p ON p.id_investor = a.id_investor
                JOIN currency_directory c ON c.id_currency = a.id_currency
                WHERE p.username = ?
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new AccountDto(
                rs.getLong("id_account"),
                rs.getString("account_number"),
                rs.getString("name"),
                rs.getString("code")
        ), username);
    }

    // Проверяет, есть ли у пользователя такой счет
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

    public Long createAccount(String username, String accountNumber, String name, Integer currencyId) {
        // Получаем ID инвестора по его логину
        String getInvestorSql = "SELECT id_investor FROM participants WHERE username = ?";
        Long investorId = jdbcTemplate.queryForObject(getInvestorSql, Long.class, username);

        // Сохраняем в БД и возвращаем новый ID
        String insertSql = "INSERT INTO account (account_number, id_investor, id_currency, name) VALUES (?, ?, ?, ?) RETURNING id_account";
        return jdbcTemplate.queryForObject(insertSql, Long.class, accountNumber, investorId, currencyId, name);
    }

    // Удаление счета
    public void deleteAccount(Long accountId) {
        String sql = "DELETE FROM account WHERE id_account = ?";
        jdbcTemplate.update(sql, accountId);
    }

    public void updateAccountName(Long id, String newName) {
        jdbcTemplate.update("UPDATE account SET name = ? WHERE id_account = ?", newName, id);
    }

    public List<AccountSummaryDto> getAccountsSummary(String username) {
        String sql = """
                SELECT v.id_account, v.account_number, v.account_name, v.total_assets,
                       v.total_value, v.total_pnl, v.yield_rub, v.yield_percent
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
                rs.getBigDecimal("yield_rub"),        // <-- маппинг
                rs.getBigDecimal("yield_percent")
        ), username);
    }
}
