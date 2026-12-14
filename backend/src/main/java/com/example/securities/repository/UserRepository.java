package com.example.securities.repository;

import com.example.securities.dto.ProfileUpdateRequest;
import com.example.securities.dto.RegisterRequest;
import com.example.securities.dto.UserProfileDto;
import lombok.AllArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;

@Repository
@AllArgsConstructor
public class UserRepository {
    private final JdbcTemplate jdbcTemplate;

    public Map<String, Object> findByUsername(String username) {
        String sql = "SELECT * FROM participants WHERE username = ?";
        List<Map<String, Object>> users = jdbcTemplate.queryForList(sql, username);
        return users.isEmpty() ? null : users.get(0);
    }

    public void createUser(RegisterRequest request, String passwordHash) {
        String sql = """
                INSERT INTO participants (username, password_hash, email, first_name, last_name)
                VALUES (?, ?, ?, ?, ?)
                """;
        jdbcTemplate.update(sql,
                request.getUsername(),
                passwordHash,
                request.getEmail(),
                request.getFirstName(),
                request.getLastName()
        );
    }

    public UserProfileDto getProfile(String username) {
        String sql = """
                SELECT id_investor, username, last_name, first_name, middle_name, email, phone, inn
                FROM participants
                WHERE username = ?
                """;
        List<UserProfileDto> list = jdbcTemplate.query(sql, (rs, rowNum) -> new UserProfileDto(
                rs.getLong("id_investor"),
                rs.getString("username"),
                rs.getString("last_name"),
                rs.getString("first_name"),
                rs.getString("middle_name"),
                rs.getString("email"),
                rs.getString("phone"),
                rs.getString("inn")
        ), username);
        return list.isEmpty() ? null : list.get(0);
    }

    public void updateUser(String username, ProfileUpdateRequest request) {
        String sql = """
                UPDATE participants
                SET first_name = ?, middle_name = ?, last_name = ?, email = ?, phone = ?, inn = ?
                WHERE username = ?
                """;
        jdbcTemplate.update(sql,
                request.getFirstName(),
                request.getMiddleName(),
                request.getLastName(),
                request.getEmail(),
                request.getPhone(),
                request.getInn(),
                username);
    }
}
