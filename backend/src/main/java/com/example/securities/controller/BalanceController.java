package com.example.securities.controller;

import com.example.securities.dto.BalanceOperationRequest;
import com.example.securities.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.Map;

@RestController
@RequestMapping("/api/accounts/{accountId}/balances")
@RequiredArgsConstructor
public class BalanceController {
    private final AccountRepository accountRepository;
    private final JdbcTemplate jdbcTemplate;

    @GetMapping
    public ResponseEntity<?> getBalances(@PathVariable Long accountId, Principal principal) {
        if (!accountRepository.isAccountOwnedByUser(accountId, principal.getName())) {
            return ResponseEntity.status(403).body("Доступ запрещен");
        }
        return ResponseEntity.ok(accountRepository.getBalances(accountId));
    }

    @PostMapping("/deposit")
    public ResponseEntity<?> deposit(@PathVariable Long accountId, @RequestBody BalanceOperationRequest request, Principal principal) {
        if (!accountRepository.isAccountOwnedByUser(accountId, principal.getName())) return ResponseEntity.status(403).body("Доступ запрещен");
        if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) return ResponseEntity.badRequest().body("Сумма должна быть больше нуля");

        String sql = """
                INSERT INTO operation_register 
                (id_account, id_security, id_operation_type, id_currency, quantity, price, total_amount, commission)
                VALUES (?, NULL, 3, ?, 1, ?, ?, 0)
                """;
        jdbcTemplate.update(sql, accountId, request.getIdCurrency(), request.getAmount(), request.getAmount());
        return ResponseEntity.ok("Баланс пополнен на " + request.getAmount());
    }

    @PostMapping("/withdraw")
    public ResponseEntity<?> withdraw(@PathVariable Long accountId, @RequestBody BalanceOperationRequest request, Principal principal) {
        if (!accountRepository.isAccountOwnedByUser(accountId, principal.getName())) return ResponseEntity.status(403).body("Доступ запрещен");
        if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) return ResponseEntity.badRequest().body("Сумма должна быть больше нуля");

        try {
            String sql = """
                    INSERT INTO operation_register 
                    (id_account, id_security, id_operation_type, id_currency, quantity, price, total_amount, commission)
                    VALUES (?, NULL, 4, ?, 1, ?, ?, 0)
                    """;
            jdbcTemplate.update(sql, accountId, request.getIdCurrency(), request.getAmount(), request.getAmount());
            return ResponseEntity.ok("Успешно выведено " + request.getAmount());
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            return ResponseEntity.badRequest().body("Ошибка: недостаточно средств на балансе");
        }
    }
}
