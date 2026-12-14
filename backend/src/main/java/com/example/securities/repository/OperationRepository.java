package com.example.securities.repository;

import com.example.securities.dto.OperationRequestDto;
import lombok.AllArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Repository
@AllArgsConstructor
public class OperationRepository {
    private final JdbcTemplate jdbcTemplate;

    public void createOperation(OperationRequestDto request) {
        // Считаем общую сумму сделки (цена * количество)
        BigDecimal totalAmount = request.getPrice().multiply(BigDecimal.valueOf(request.getQuantity()));

        String sql = """
                INSERT INTO operation_register 
                (id_account, id_security, id_operation_type, quantity, price, total_amount, commission)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """;

        jdbcTemplate.update(sql,
                request.getIdAccount(),
                request.getIdSecurity(),
                request.getIdOperationType(),
                request.getQuantity(),
                request.getPrice(),
                totalAmount,
                request.getCommission()
        );
    }

    // Проверка, принадлежит ли операция счёту текущего пользователя
    public boolean isOperationOwnedByUser(Long idOperation, String username) {
        String sql = """
            SELECT COUNT(*) FROM operation_register op
            JOIN account a ON a.id_account = op.id_account
            JOIN participants p ON p.id_investor = a.id_investor
            WHERE op.id_operation = ? AND p.username = ?
            """;
        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, idOperation, username);
        return count != null && count > 0;
    }

    public void updateOperation(Long idOperation, OperationRequestDto request) {
        BigDecimal totalAmount = request.getPrice().multiply(BigDecimal.valueOf(request.getQuantity()));

        String sql = """
            UPDATE operation_register
            SET id_account = ?,
                id_security = ?,
                id_operation_type = ?,
                quantity = ?,
                price = ?,
                total_amount = ?,
                commission = ?
            WHERE id_operation = ?
            """;

        jdbcTemplate.update(sql,
                request.getIdAccount(),
                request.getIdSecurity(),
                request.getIdOperationType(),
                request.getQuantity(),
                request.getPrice(),
                totalAmount,
                request.getCommission(),
                idOperation
        );
    }

    public void deleteOperation(Long idOperation) {
        jdbcTemplate.update("DELETE FROM operation_register WHERE id_operation = ?", idOperation);
    }

    public List<Map<String, Object>> getCurrencyOperations(Long accountId) {
        String sql = """
                SELECT op.id_operation,
                       op.operation_date,
                       a.account_number,
                       a.name AS account_name,
                       ot.name AS operation_type,
                       s.ticker,
                       s.name AS security_name,
                       op.quantity,
                       op.price,
                       op.total_amount,
                       op.commission
                FROM operation_register op
                JOIN operation_types ot ON op.id_operation_type = ot.id_operation_type
                JOIN account a ON a.id_account = op.id_account
                LEFT JOIN securities s ON s.id_security = op.id_security
                WHERE op.id_account = ?
                  AND (s.id_type = 4 OR op.id_security IS NULL)
                ORDER BY op.operation_date DESC
                """;
        return jdbcTemplate.queryForList(sql, accountId);
    }
}