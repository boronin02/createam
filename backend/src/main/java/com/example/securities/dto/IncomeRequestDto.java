package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@AllArgsConstructor
public class IncomeRequestDto {
    private Long idAccount;
    private Long idSecurity;
    private BigDecimal amount;
    private Integer idIncomeType; // 1 - Дивиденд, 2 - Купон
    private LocalDate paymentDate;
}
