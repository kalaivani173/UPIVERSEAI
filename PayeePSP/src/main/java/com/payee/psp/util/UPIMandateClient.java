package com.payee.psp.util;

import com.payee.psp.dto.Ack;
import com.payee.psp.dto.RespAuthMandate;
import com.payee.psp.dto.RespMandateConfirmation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.Collections;

@Component
public class UPIMandateClient {

    private final RestTemplate restTemplate;

    @Value("${upi.baseUrl}")
    private String upiBaseUrl;

    public UPIMandateClient(RestTemplateBuilder builder) {
        this.restTemplate = builder
                .setConnectTimeout(Duration.ofSeconds(5))
                .setReadTimeout(Duration.ofSeconds(10))
                .build();
    }

    public void sendRespAuthMandate(RespAuthMandate resp, String txnId) {
        String url = upiBaseUrl + "/upi/RespAuthMandate/2.0/urn:txnid:" + txnId;
        try {
            String xml = XmlUtils.toXml(resp);
            System.out.println("---- Outgoing RespAuthMandate XML ----\n" + xml);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_XML);
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_XML));
            HttpEntity<String> entity = new HttpEntity<>(xml, headers);

            ResponseEntity<String> response = restTemplate.postForEntity(url, entity, String.class);
            System.out.println("---- Ack from UPI for RespAuthMandate ----\n" + response.getBody());
        } catch (Exception e) {
            System.err.println("Error posting RespAuthMandate to UPI: " + e.getMessage());
            e.printStackTrace();
        }
    }

    public void sendRespMandateConfirmation(RespMandateConfirmation resp, String txnId) {
        String url = upiBaseUrl + "/upi/RespMandateConfirmation/2.0/urn:txnid:" + txnId;
        try {
            String xml = XmlUtils.toXml(resp);
            System.out.println("---- Outgoing RespMandateConfirmation XML ----\n" + xml);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_XML);
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_XML));
            HttpEntity<String> entity = new HttpEntity<>(xml, headers);

            ResponseEntity<String> response = restTemplate.postForEntity(url, entity, String.class);
            System.out.println("---- Ack from UPI for RespMandateConfirmation ----\n" + response.getBody());
        } catch (Exception e) {
            System.err.println("Error posting RespMandateConfirmation to UPI: " + e.getMessage());
            e.printStackTrace();
        }
    }
}
