package com.example.securities.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;
import java.io.InputStream;
import java.net.http.HttpClient;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;

@Configuration
public class MoexRestClientConfig {

    @Bean
    public RestClient moexRestClient() {
        try {
            KeyStore keyStore = KeyStore.getInstance(KeyStore.getDefaultType());
            keyStore.load(null, null);

            CertificateFactory cf = CertificateFactory.getInstance("X.509");
            String[] certPaths = {
                    "certs/Russian_Trusted_Root_CA.cer",
                    "certs/Russian_Trusted_Sub_CA.cer"
            };
            for (int i = 0; i < certPaths.length; i++) {
                try (InputStream is = new ClassPathResource(certPaths[i]).getInputStream()) {
                    keyStore.setCertificateEntry("russian_ca_" + i, cf.generateCertificate(is));
                }
            }

            TrustManagerFactory tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
            tmf.init(keyStore);

            SSLContext sslContext = SSLContext.getInstance("TLS");
            sslContext.init(null, tmf.getTrustManagers(), null);

            HttpClient httpClient = HttpClient.newBuilder().sslContext(sslContext).build();

            return RestClient.builder()
                    .requestFactory(new JdkClientHttpRequestFactory(httpClient))
                    .defaultHeader("Accept", "application/json")
                    .defaultHeader("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                    .build();
        } catch (Exception e) {
            throw new RuntimeException("Ошибка инициализации SSL для MOEX", e);
        }
    }
}