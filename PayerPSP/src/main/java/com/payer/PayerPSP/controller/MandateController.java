package com.payer.PayerPSP.controller;

import com.payer.PayerPSP.dto.ReqMandate;
import com.payer.PayerPSP.service.MandateService;
import com.payer.PayerPSP.util.XmlUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

@RestController
@RequestMapping("/upi")
public class MandateController {

    @Autowired
    private MandateService mandateService;

    @Autowired
    private RestTemplate restTemplate;

    @PostMapping(value = "/Mandate", produces = MediaType.APPLICATION_XML_VALUE)
    public String createMandate(
            @RequestParam String payerVpa,
            @RequestParam String payeeVpa,
            @RequestParam(defaultValue = "10000.00") String amount,
            @RequestParam(defaultValue = "17112023") String startDate,
            @RequestParam(defaultValue = "17112024") String endDate) throws Exception {

        ReqMandate reqMandate = mandateService.createReqMandate(payerVpa, payeeVpa, amount, startDate, endDate);
        String xml = XmlUtil.toXml(reqMandate, ReqMandate.class);
        System.out.println("---- Outgoing ReqMandate XML ----");
        System.out.println(xml);

        String txnId = reqMandate.getTxn().getId();
        String url = "http://localhost:8081/upi/ReqMandate/2.0/urn:txnid:" + txnId;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_XML);
        HttpEntity<String> entity = new HttpEntity<>(xml, headers);

        ResponseEntity<String> ackResponse = restTemplate.postForEntity(url, entity, String.class);
        System.out.println("Ack from UPI Switch: " + ackResponse.getBody());

        return txnId;
    }
}
