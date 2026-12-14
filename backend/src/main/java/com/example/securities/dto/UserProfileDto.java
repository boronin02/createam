package com.example.securities.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class UserProfileDto {
    private Long idInvestor;
    private String username;
    private String lastName;
    private String firstName;
    private String middleName;
    private String email;
    private String phone;
    private String inn;
}