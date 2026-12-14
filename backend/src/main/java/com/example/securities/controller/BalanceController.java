package com.example.securities.controller;

import com.example.securities.dto.BalanceOperationRequest;
import com.example.securities.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;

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
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) return ResponseEntity.badRequest().body("Сумма должна быть больше нуля");

        Long securityId = null;
        BigDecimal quantity;
        BigDecimal price;

        if (request.getIdCurrency() != 1) {
            String currencyCode = jdbcTemplate.queryForObject("SELECT code FROM currency_directory WHERE id_currency = ?", String.class, request.getIdCurrency());
            List<Long> ids = jdbcTemplate.queryForList("SELECT id_security FROM securities WHERE ticker = ?", Long.class, currencyCode + "RUB");
            if (ids.isEmpty()) return ResponseEntity.badRequest().body("Валютная пара не найдена");
            securityId = ids.get(0);

            quantity = request.getAmount();
            // ИСПРАВЛЕНИЕ: Если цена null или 0 - берем текущую
            price = (request.getPrice() != null && request.getPrice().compareTo(BigDecimal.ZERO) > 0)
                    ? request.getPrice()
                    : jdbcTemplate.queryForObject("SELECT current_price FROM securities WHERE id_security = ?", BigDecimal.class, securityId);
        } else {
            quantity = BigDecimal.ONE;
            price = request.getAmount();
        }

        BigDecimal totalAmount = quantity.multiply(price);

        jdbcTemplate.update("INSERT INTO operation_register (id_account, id_security, id_operation_type, id_currency, quantity, price, total_amount, commission) VALUES (?, ?, 3, ?, ?, ?, ?, 0)",
                accountId, securityId, request.getIdCurrency(), quantity.longValue(), price, totalAmount);

        return ResponseEntity.ok("Баланс пополнен на " + request.getAmount());
    }

    @PostMapping("/withdraw")
    public ResponseEntity<?> withdraw(@PathVariable Long accountId, @RequestBody BalanceOperationRequest request, Principal principal) {
        if (!accountRepository.isAccountOwnedByUser(accountId, principal.getName())) return ResponseEntity.status(403).body("Доступ запрещен");
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) return ResponseEntity.badRequest().body("Сумма должна быть больше нуля");

        Long securityId = null;
        BigDecimal quantity;
        BigDecimal price;

        if (request.getIdCurrency() != 1) {
            String currencyCode = jdbcTemplate.queryForObject("SELECT code FROM currency_directory WHERE id_currency = ?", String.class, request.getIdCurrency());
            List<Long> ids = jdbcTemplate.queryForList("SELECT id_security FROM securities WHERE ticker = ?", Long.class, currencyCode + "RUB");
            if (ids.isEmpty()) return ResponseEntity.badRequest().body("Валютная пара не найдена");
            securityId = ids.get(0);

            quantity = request.getAmount();
            // ИСПРАВЛЕНИЕ: Если цена null или 0 - берем текущую
            price = (request.getPrice() != null && request.getPrice().compareTo(BigDecimal.ZERO) > 0)
                    ? request.getPrice()
                    : jdbcTemplate.queryForObject("SELECT current_price FROM securities WHERE id_security = ?", BigDecimal.class, securityId);
        } else {
            quantity = BigDecimal.ONE;
            price = request.getAmount();
        }

        BigDecimal totalAmount = quantity.multiply(price);

        try {
            jdbcTemplate.update("INSERT INTO operation_register (id_account, id_security, id_operation_type, id_currency, quantity, price, total_amount, commission) VALUES (?, ?, 4, ?, ?, ?, ?, 0)",
                    accountId, securityId, request.getIdCurrency(), quantity.longValue(), price, totalAmount);
            return ResponseEntity.ok("Успешно выведено " + request.getAmount());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Ошибка: недостаточно средств");
        }
    }
}