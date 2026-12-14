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
    private final RestClient moexRestClient;
    private final ObjectMapper mapper = new ObjectMapper();

    public BigDecimal getClosePrice(Long idSecurity, String ticker, LocalDate date) {
        // 1. Кэш
        List<BigDecimal> cached = jdbcTemplate.queryForList(
                "SELECT close_price FROM price_history WHERE id_security = ? AND trade_date = ?",
                BigDecimal.class, idSecurity, date);
        if (!cached.isEmpty()) return cached.get(0);

        // 2. MOEX
        try {
            String moexTicker = mapToMoexTicker(ticker);
            Integer typeId = jdbcTemplate.queryForObject(
                    "SELECT id_type FROM securities WHERE id_security = ?", Integer.class, idSecurity);

            String engine = "stock", market = "shares", board = "TQBR";
            if (typeId != null && typeId == 2) { market = "bonds"; board = "TQCB"; }
            else if (typeId != null && typeId == 4) { engine = "currency"; market = "selt"; board = "CETS"; }

            String url = String.format(
                    "https://iss.moex.com/iss/engines/%s/markets/%s/boards/%s/securities/%s/candles.json?from=%s&till=%s&interval=24&iss.meta=off",
                    engine, market, board, moexTicker, date, date);

            String json = moexRestClient.get().uri(URI.create(url)).retrieve().body(String.class);
            JsonNode root = mapper.readTree(json);
            JsonNode candles = root.path("candles");
            JsonNode columns = candles.path("columns");

            int closeIdx = -1;
            for (int i = 0; i < columns.size(); i++) {
                if ("close".equals(columns.get(i).asText())) { closeIdx = i; break; }
            }
            if (closeIdx != -1 && candles.path("data").size() > 0) {
                JsonNode row = candles.path("data").get(candles.path("data").size() - 1);
                if (!row.get(closeIdx).isNull()) {
                    BigDecimal price = new BigDecimal(row.get(closeIdx).asText());
                    jdbcTemplate.update(
                            "INSERT INTO price_history (id_security, trade_date, close_price) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                            idSecurity, date, price);
                    return price;
                }
            }
        } catch (Exception e) {
            System.out.println("Ошибка получения исторической цены для " + ticker + " на " + date + ": " + e.getMessage());
        }
        return BigDecimal.ZERO;
    }

    private String mapToMoexTicker(String ticker) {
        return switch (ticker.toUpperCase()) {
            case "USDRUB" -> "USD000UTSTOM";
            case "EURRUB" -> "EUR_RUB__TOM";
            case "CNYRUB" -> "CNYRUB_TOM";
            case "GBPRUB" -> "GBPRUB_TOM";
            case "CHFRUB" -> "CHFRUB_TOM";
            case "JPYRUB" -> "JPYRUB_TOM";
            case "HKDRUB" -> "HKDRUB_TOM";
            case "TRYRUB" -> "TRYRUB_TOM";
            case "KZTRUB" -> "KZTRUB_TOM";
            case "UZSRUB" -> "UZSRUB_TOM";
            case "BYNRUB" -> "BYNRUB_TOM";
            case "AMDRUB" -> "AMDRUB_TOM";
            case "KGSRUB" -> "KGSRUB_TOM";
            case "TJSRUB" -> "TJSRUB_TOM";
            default -> ticker;
        };
    }
}