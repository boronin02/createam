package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@AllArgsConstructor
public class YieldPeriodResponse {
    private Long accountId;
    private LocalDate periodFrom;
    private LocalDate periodTo;
    private BigDecimal startValue;      // S0
    private BigDecimal endValue;        // S1
    private BigDecimal netCashFlow;     // ΔCF
    private BigDecimal dividends;       // D
    private BigDecimal yieldRub;        // Абсолютная доходность в рублях
    private BigDecimal yieldPercent;    // Доходность в % (по Дитцу)
}
