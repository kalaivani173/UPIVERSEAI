package com.remitter.RemitterBank.util;

import com.remitter.RemitterBank.dto.Ack;
import com.remitter.RemitterBank.dto.RespMandate;
import jakarta.xml.bind.JAXBContext;
import jakarta.xml.bind.Marshaller;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.io.StringWriter;
import java.time.Duration;

@Component
public class UpiMandateClient {

    private final RestTemplate restTemplate;

    @Value("${upi.baseUrl}")
    private String upiBaseUrl;

    public UpiMandateClient(RestTemplateBuilder builder) {
        this.restTemplate = builder
                .setConnectTimeout(Duration.ofSeconds(5))
                .setReadTimeout(Duration.ofSeconds(10))
                .build();
    }

    public void sendRespMandate(RespMandate respMandate, String txnId) {
        String url = upiBaseUrl + "/RespMandate/2.0/urn:txnid:" + txnId;
        try {
            JAXBContext context = JAXBContext.newInstance(RespMandate.class);
            Marshaller marshaller = context.createMarshaller();
            marshaller.setProperty(Marshaller.JAXB_FORMATTED_OUTPUT, Boolean.TRUE);
            StringWriter sw = new StringWriter();
            marshaller.marshal(respMandate, sw);
            String xml = sw.toString();

            System.out.println("---- Outgoing RespMandate XML ----\n" + xml);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_XML);
            HttpEntity<String> entity = new HttpEntity<>(xml, headers);

            ResponseEntity<String> response = restTemplate.postForEntity(url, entity, String.class);
            System.out.println("---- Ack from UPI Switch (RespMandate) ----\n" + response.getBody());

        } catch (Exception e) {
            System.err.println("Error posting RespMandate to UPI: " + e.getMessage());
            e.printStackTrace();
        }
    }
}
