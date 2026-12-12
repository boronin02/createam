package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;

@Data
@AllArgsConstructor
public class BalanceDto {
    private Integer idCurrency;
    private String currencyCode;
    private String nameRu;
    private String symbol;
    private BigDecimal amount;
    private BigDecimal amountInRub; // Сколько это в рублях по текущему курсу
}
