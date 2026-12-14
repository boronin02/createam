package com.example.securities.controller;

import com.example.securities.dto.CurrencyDto;
import com.example.securities.repository.CurrencyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/currencies")
@RequiredArgsConstructor
public class CurrencyController {
    private final CurrencyRepository currencyRepository;

    @GetMapping
    public List<CurrencyDto> getAllCurrencies() {
        return currencyRepository.getAllCurrencies();
    }
}
