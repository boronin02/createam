package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;

@Data
@AllArgsConstructor
public class PriceChange {
    private BigDecimal startPrice;
    private BigDecimal endPrice;
    private BigDecimal changeRub;
    private BigDecimal changePercent;
}