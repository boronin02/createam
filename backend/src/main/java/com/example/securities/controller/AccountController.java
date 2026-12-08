package com.example.securities.controller;

import com.example.securities.dto.*;
import com.example.securities.repository.AccountRepository;
import com.example.securities.service.YieldCalculationService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {
    private final AccountRepository accountRepository;
    private final YieldCalculationService yieldCalculationService;

    @GetMapping
    public List<AccountDto> getMyAccounts(Principal principal) {
        return accountRepository.findAccountsByUsername(principal.getName());
    }

    @PostMapping
    public ResponseEntity<String> createAccount(@RequestBody AccountCreateRequest request, Principal principal) {
        String accountNumber = request.getAccountNumber();
        if (accountNumber == null || accountNumber.isBlank()) {
            accountNumber = "40817" + String.format("%015d", (long) (Math.random() * 1_000_000_000_000_000L));
        }

        Long newId = accountRepository.createAccount(
                principal.getName(),
                accountNumber,
                request.getName(),
                request.getCurrencyId()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body("Счет успешно создан. ID: " + newId);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteAccount(@PathVariable Long id, Principal principal) {
        // Проверяем, что счет принадлежит текущему пользователю
        if (!accountRepository.isAccountOwnedByUser(id, principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Доступ запрещен: вы не владелец этого счета");
        }

        try {
            accountRepository.deleteAccount(id);
            return ResponseEntity.ok("Счет успешно удален");
        } catch (DataIntegrityViolationException e) {
            // Перехватываем ошибку БД (RESTRICT), если на счете есть операции/активы
            return ResponseEntity.badRequest().body("Невозможно удалить счет: по нему уже есть активы или история операций.");
        }
    }

    @PostMapping("/{id}")
    public ResponseEntity<String> updateAccountName(@PathVariable Long id, @RequestBody AccountUpdateRequest request,
                                                    Principal principal) {
        if (!accountRepository.isAccountOwnedByUser(id, principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Доступ запрещен: вы не владелец этого счета");
        }

        accountRepository.updateAccountName(id, request.getName());
        return ResponseEntity.ok("Название счёта обновлено");
    }

    @GetMapping("/{id}/yield")
    public ResponseEntity<?> getYield(
                                       @PathVariable Long id,
                                       @RequestParam String from,
                                       @RequestParam String to,
                                       Principal principal) {

        if (!accountRepository.isAccountOwnedByUser(id, principal.getName())) {
            // Возвращаем строку с ошибкой (это ResponseEntity<String>)
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Доступ запрещен");
        }

        try {
            LocalDate t0 = LocalDate.parse(from);
            LocalDate t1 = LocalDate.parse(to);
            YieldPeriodResponse response = yieldCalculationService.calculate(id, t0, t1);

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Ошибка расчета: " + e.getMessage());
        }
    }

    @GetMapping("/summary")
    public List<AccountSummaryDto> getAccountsSummary(Principal principal) {
        return accountRepository.getAccountsSummary(principal.getName());
    }
}