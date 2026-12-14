package com.example.securities.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class BalanceOperationRequest {
    private Integer idCurrency;
    private BigDecimal amount;
    private BigDecimal price;
}
