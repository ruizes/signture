package com.signature.controller;

import com.signature.dto.*;
import com.signature.service.AuthService;
import com.signature.util.JwtUtil;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtUtil jwtUtil;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<JwtResponse>> register(@Valid @RequestBody RegisterRequest request) {
        log.info("收到注册请求: username={}", request.getUsername());

        JwtResponse response = authService.register(request);

        return ResponseEntity.ok(ApiResponse.success(response, "注册成功"));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<JwtResponse>> login(@Valid @RequestBody LoginRequest request) {
        log.info("收到登录请求: username={}", request.getUsername());

        JwtResponse response = authService.login(request);

        return ResponseEntity.ok(ApiResponse.success(response, "登录成功"));
    }

    @GetMapping("/check-username/{username}")
    public ResponseEntity<ApiResponse<Boolean>> checkUsername(@PathVariable String username) {
        boolean exists = authService.existsByUsername(username);
        return ResponseEntity.ok(ApiResponse.success(exists, exists ? "用户名已存在" : "用户名可用"));
    }

    @GetMapping("/check-email/{email}")
    public ResponseEntity<ApiResponse<Boolean>> checkEmail(@PathVariable String email) {
        boolean exists = authService.existsByEmail(email);
        return ResponseEntity.ok(ApiResponse.success(exists, exists ? "邮箱已被注册" : "邮箱可用"));
    }

    @PostMapping("/validate-token")
    public ResponseEntity<ApiResponse<Boolean>> validateToken(@RequestHeader("Authorization") String authHeader) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            boolean valid = jwtUtil.validateToken(token);
            return ResponseEntity.ok(ApiResponse.success(valid, valid ? "Token有效" : "Token无效或已过期"));
        }
        return ResponseEntity.ok(ApiResponse.success(false, "无效的Token格式"));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<String>> getCurrentUser(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.ok(ApiResponse.success(null, "未登录"));
        }

        String token = authHeader.substring(7);
        if (!jwtUtil.validateToken(token)) {
            return ResponseEntity.ok(ApiResponse.success(null, "Token无效"));
        }

        String username = jwtUtil.extractUsername(token);
        return ResponseEntity.ok(ApiResponse.success(username, "获取当前用户成功"));
    }
}
