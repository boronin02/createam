package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;

@Data
@AllArgsConstructor
public class AccountSummaryDto {
    private Long idAccount;
    private String accountNumber;
    private String accountName;
    private Long totalAssets;
    private BigDecimal totalValue;
    private BigDecimal totalPnl;
    private BigDecimal yieldPercent;
    private BigDecimal yieldRub;
    private BigDecimal cashBalanceRub;
    private BigDecimal totalPortfolioValue;
}
