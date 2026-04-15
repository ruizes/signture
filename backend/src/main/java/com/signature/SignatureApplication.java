package com.signature;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class SignatureApplication {

    public static void main(String[] args) {
        SpringApplication.run(SignatureApplication.class, args);
        System.out.println("=============================================");
        System.out.println("  签名系统后端服务启动成功!");
        System.out.println("  访问地址: http://localhost:8080");
        System.out.println("=============================================");
    }
}
