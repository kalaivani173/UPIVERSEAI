package com.payer.PayerPSP.controller;



import com.payer.PayerPSP.dto.ReqPay;
import com.payer.PayerPSP.service.PayerService;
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
public class PayerController {

    @Autowired
    private PayerService payerService;

    @Autowired
    private RestTemplate restTemplate;

    @PostMapping(value = "/Pay", produces = MediaType.APPLICATION_XML_VALUE)
    public String createReqPay(@RequestParam String payerVpa,
                               @RequestParam String payeeVpa,
                               @RequestParam double amount) throws Exception {

        ReqPay reqPay = payerService.createReqPay(payerVpa, payeeVpa, amount);

        String reqPayXml=XmlUtil.toXml(reqPay, ReqPay.class);
        System.out.println(reqPayXml);
        String txnId = reqPay.getTxn().getId();
        String upiSwitchUrl = "http://localhost:8081/upi/ReqPay/2.0/urn:txnid:" + txnId;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_XML);

        HttpEntity<String> entity = new HttpEntity<>(reqPayXml, headers);

        ResponseEntity<String> ackResponse = restTemplate.postForEntity(upiSwitchUrl, entity, String.class);
        System.out.println(ackResponse.getBody());


        return txnId;
    }
}
