package com.example.securities.dto;

import lombok.Data;

@Data
public class ProfileUpdateRequest {
    private String firstName;
    private String middleName;
    private String lastName;
    private String email;
    private String phone;
    private String inn;
}