package com.example.securities.repository;

import com.example.securities.dto.CurrencyDto;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
@RequiredArgsConstructor
public class CurrencyRepository {
    private final JdbcTemplate jdbcTemplate;

    public List<CurrencyDto> getAllCurrencies() {
        String sql = "SELECT id_currency, code, name_ru, symbol FROM currency_directory ORDER BY id_currency";

        return jdbcTemplate.query(sql, (rs, rowNum) -> new CurrencyDto(
                rs.getInt("id_currency"),
                rs.getString("code"),
                rs.getString("name_ru"),
                rs.getString("symbol")
        ));
    }
}
