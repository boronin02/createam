package com.example.securities.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PriceHistoryService {
    private final JdbcTemplate jdbcTemplate;
    private final RestClient restClient = RestClient.create();

    public BigDecimal getClosePrice(Long idSecurity, String ticker, LocalDate date) {
        String sql = "SELECT close_price FROM price_history WHERE id_security = ? AND trade_date = ?";
        List<BigDecimal> prices = jdbcTemplate.queryForList(sql, BigDecimal.class, idSecurity, date);

        if (!prices.isEmpty()) {
            return prices.get(0);
        }

        // Если нет в БД — идем в MOEX
        try {
            String url = String.format(
                    "https://iss.moex.com/iss/history/engines/stock/markets/shares/securities/%s.json?from=%s&till=%s",
                    ticker, date.toString(), date.toString()
            );
            String jsonResponse = restClient.get().uri(URI.create(url)).retrieve().body(String.class);
            ObjectMapper mapper = new ObjectMapper();
            JsonNode root = mapper.readTree(jsonResponse);

            JsonNode historyNode = root.path("history");
            JsonNode columns = historyNode.path("columns");
            int closeIdx = getColumnIndex(columns, "CLOSE");

            if (closeIdx != -1 && historyNode.path("data").size() > 0) {
                JsonNode row = historyNode.path("data").get(0);
                if (!row.get(closeIdx).isNull()) {
                    BigDecimal price = new BigDecimal(row.get(closeIdx).asText());

                    // Сохраняем в кэш (ON CONFLICT DO NOTHING, чтобы не было ошибок при параллельных запросах)
                    String insertSql = "INSERT INTO price_history (id_security, trade_date, close_price) VALUES (?, ?, ?) ON CONFLICT (id_security, trade_date) DO NOTHING";
                    jdbcTemplate.update(insertSql, idSecurity, date, price);

                    return price;
                }
            }
        } catch (Exception e) {
            System.out.println("Ошибка получения исторической цены для " + ticker + " на " + date + ": " + e.getMessage());
        }

        return BigDecimal.ZERO; // Если данных нет (выходной или ошибка)
    }

    private int getColumnIndex(JsonNode columnsNode, String columnName) {
        for (int i = 0; i < columnsNode.size(); i++) {
            if (columnName.equals(columnsNode.get(i).asText())) return i;
        }
        return -1;
    }
}
