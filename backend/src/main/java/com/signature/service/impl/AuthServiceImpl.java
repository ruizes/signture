package com.signature.service.impl;

import com.signature.dto.JwtResponse;
import com.signature.dto.LoginRequest;
import com.signature.dto.RegisterRequest;
import com.signature.entity.User;
import com.signature.repository.UserRepository;
import com.signature.service.AuthService;
import com.signature.util.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;

    @Override
    @Transactional
    public JwtResponse register(RegisterRequest request) {
        log.info("用户注册开始: username={}", request.getUsername());

        if (userRepository.existsByUsername(request.getUsername())) {
            log.warn("用户名已存在: {}", request.getUsername());
            throw new RuntimeException("用户名已存在");
        }

        if (request.getEmail() != null && !request.getEmail().isEmpty()
                && userRepository.existsByEmail(request.getEmail())) {
            log.warn("邮箱已被注册: {}", request.getEmail());
            throw new RuntimeException("该邮箱已被注册");
        }

        User user = User.builder()
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .email(request.getEmail())
                .realName(request.getRealName())
                .phone(request.getPhone())
                .enabled(true)
                .build();

        userRepository.save(user);
        log.info("用户注册成功: username={}, id={}", user.getUsername(), user.getId());

        String token = jwtUtil.generateToken(user.getUsername());

        return JwtResponse.builder()
                .token(token)
                .type("Bearer")
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .realName(user.getRealName())
                .message("注册成功")
                .build();
    }

    @Override
    public JwtResponse login(LoginRequest request) {
        log.info("用户登录开始: username={}", request.getUsername());

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getUsername(),
                            request.getPassword()
                    )
            );
        } catch (BadCredentialsException e) {
            log.warn("用户名或密码错误: username={}", request.getUsername());
            throw new RuntimeException("用户名或密码错误");
        }

        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> {
                    log.error("用户不存在: username={}", request.getUsername());
                    return new UsernameNotFoundException("用户不存在");
                });

        if (!user.getEnabled()) {
            log.warn("用户已被禁用: username={}", request.getUsername());
            throw new RuntimeException("用户已被禁用");
        }

        String token = jwtUtil.generateToken(user.getUsername());
        log.info("用户登录成功: username={}, id={}", user.getUsername(), user.getId());

        return JwtResponse.builder()
                .token(token)
                .type("Bearer")
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .realName(user.getRealName())
                .message("登录成功")
                .build();
    }

    @Override
    public boolean existsByUsername(String username) {
        return userRepository.existsByUsername(username);
    }

    @Override
    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }
}
