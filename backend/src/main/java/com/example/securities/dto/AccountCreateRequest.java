package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class AccountCreateRequest {
    private String accountNumber;
    private String name;         // Название (например, "Мой ИИС")
}
