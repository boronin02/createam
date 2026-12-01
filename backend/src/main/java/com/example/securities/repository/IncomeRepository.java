package com.example.securities.repository;

import com.example.securities.dto.IncomeRequestDto;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class IncomeRepository {
    private final JdbcTemplate jdbcTemplate;

    public void createIncome(IncomeRequestDto request) {
        String sql = """
                INSERT INTO income_payments (id_account, id_security, amount, id_income_type, payment_date)
                VALUES (?, ?, ?, ?, ?)
                """;
        jdbcTemplate.update(sql,
                request.getIdAccount(),
                request.getIdSecurity(),
                request.getAmount(),
                request.getIdIncomeType(),
                request.getPaymentDate()
        );
    }
}
