package com.example.securities.controller;

import com.example.securities.dto.IncomeRequestDto;
import com.example.securities.repository.AccountRepository;
import com.example.securities.repository.IncomeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;

@RestController
@RequestMapping("/api/incomes")
@RequiredArgsConstructor
public class IncomeController {
    private final IncomeRepository incomeRepository;
    private final AccountRepository accountRepository;

    @PostMapping
    public ResponseEntity<String> createIncome(@RequestBody IncomeRequestDto request, Principal principal) {
        // Проверка, что счет принадлежит пользователю
        if (!accountRepository.isAccountOwnedByUser(request.getIdAccount(), principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Доступ запрещен: вы не владелец этого счета");
        }

        try {
            incomeRepository.createIncome(request);
            return ResponseEntity.status(HttpStatus.CREATED).body("Выплата дохода успешно добавлена");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Ошибка при добавлении дохода: " + e.getMessage());
        }
    }
}