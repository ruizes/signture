package com.signature.service;

import com.signature.dto.JwtResponse;
import com.signature.dto.LoginRequest;
import com.signature.dto.RegisterRequest;

public interface AuthService {

    JwtResponse register(RegisterRequest request);

    JwtResponse login(LoginRequest request);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);
}
