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
        if (!accountRepository.isAccountOwnedByUser(accountId, principal.getName())) {
            return ResponseEntity.status(403).body("Доступ запрещен");
        }
        if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().body("Сумма пополнения должна быть больше нуля");
        }

        // Если пополняем рубли (idCurrency = 1), id_security = null (это просто кэш)
        // Если пополняем валюту, находим соответствующий тикер (USDRUB, EURRUB и т.д.)
        Long securityId = null;
        BigDecimal price = request.getPrice();

        if (request.getIdCurrency() != 1) {
            String currencyCode = jdbcTemplate.queryForObject(
                    "SELECT code FROM currency_directory WHERE id_currency = ?",
                    String.class, request.getIdCurrency()
            );
            String ticker = currencyCode + "RUB";

            List<Long> ids = jdbcTemplate.queryForList(
                    "SELECT id_security FROM securities WHERE ticker = ?", Long.class, ticker
            );
            if (ids.isEmpty()) {
                return ResponseEntity.badRequest().body("Валютная пара " + ticker + " не найдена в базе");
            }
            securityId = ids.get(0);

            // Если цена не передана — берем текущую рыночную цену
            if (price == null) {
                price = jdbcTemplate.queryForObject(
                        "SELECT current_price FROM securities WHERE id_security = ?",
                        BigDecimal.class, securityId
                );
            }
        } else {
            // Для рублей price = amount (просто сумма)
            price = request.getAmount();
        }

        // Создаем операцию "Зачисление" (тип 3)
        String sql = """
                INSERT INTO operation_register 
                (id_account, id_security, id_operation_type, id_currency, quantity, price, total_amount, commission)
                VALUES (?, ?, 3, ?, ?, ?, ?, 0)
                """;
        jdbcTemplate.update(sql,
                accountId,
                securityId,
                request.getIdCurrency(),
                request.getAmount().longValue(),
                price,
                request.getAmount()
        );

        return ResponseEntity.ok("Баланс пополнен на " + request.getAmount());
    }

    @PostMapping("/withdraw")
    public ResponseEntity<?> withdraw(@PathVariable Long accountId, @RequestBody BalanceOperationRequest request, Principal principal) {
        if (!accountRepository.isAccountOwnedByUser(accountId, principal.getName())) {
            return ResponseEntity.status(403).body("Доступ запрещен");
        }
        if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().body("Сумма вывода должна быть больше нуля");
        }

        Long securityId = null;
        BigDecimal price = request.getPrice();

        if (request.getIdCurrency() != 1) {
            String currencyCode = jdbcTemplate.queryForObject(
                    "SELECT code FROM currency_directory WHERE id_currency = ?",
                    String.class, request.getIdCurrency()
            );
            String ticker = currencyCode + "RUB";

            List<Long> ids = jdbcTemplate.queryForList(
                    "SELECT id_security FROM securities WHERE ticker = ?", Long.class, ticker
            );
            if (ids.isEmpty()) {
                return ResponseEntity.badRequest().body("Валютная пара " + ticker + " не найдена в базе");
            }
            securityId = ids.get(0);

            if (price == null) {
                price = jdbcTemplate.queryForObject(
                        "SELECT current_price FROM securities WHERE id_security = ?",
                        BigDecimal.class, securityId
                );
            }
        } else {
            price = request.getAmount();
        }

        try {
            String sql = """
                    INSERT INTO operation_register 
                    (id_account, id_security, id_operation_type, id_currency, quantity, price, total_amount, commission)
                    VALUES (?, ?, 4, ?, ?, ?, ?, 0)
                    """;
            jdbcTemplate.update(sql,
                    accountId,
                    securityId,
                    request.getIdCurrency(),
                    request.getAmount().longValue(),
                    price,
                    request.getAmount()
            );
            return ResponseEntity.ok("Успешно выведено " + request.getAmount());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Ошибка: недостаточно средств или неверные данные");
        }
    }
}