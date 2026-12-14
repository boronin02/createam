package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class CurrencyDto {
    private Integer idCurrency;
    private String code;     // Например, "USD"
    private String nameRu;   // Например, "Доллар США"
    private String symbol;   // Например, "$"
}