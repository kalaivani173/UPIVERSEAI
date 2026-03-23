package com.remitter.RemitterBank.service;

import com.remitter.RemitterBank.dto.ReqMandate;
import com.remitter.RemitterBank.dto.RespMandate;
import com.remitter.RemitterBank.util.RespMandateBuilder;
import com.remitter.RemitterBank.util.UpiMandateClient;
import com.remitter.RemitterBank.util.XmlUtils;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;

@Service
public class RespMandateService {

    private final UpiMandateClient upiMandateClient;

    public RespMandateService(UpiMandateClient upiMandateClient) {
        this.upiMandateClient = upiMandateClient;
    }

    public void processReqMandate(ReqMandate reqMandate, String txnId) {
        CompletableFuture
                .supplyAsync(() -> RespMandateBuilder.build(reqMandate, txnId))
                .thenAccept(respMandate -> {
                    try {
                        String xml = XmlUtils.toXml(respMandate);
                        System.out.println("Generated RespMandate XML for txnId=" + txnId + ":\n" + xml);
                        upiMandateClient.sendRespMandate(respMandate, txnId);
                        System.out.println("RespMandate sent successfully for txnId=" + txnId);
                    } catch (Exception e) {
                        System.err.println("Failed to send RespMandate for txnId=" + txnId + ": " + e.getMessage());
                    }
                })
                .exceptionally(ex -> {
                    System.err.println("Error processing ReqMandate for txnId=" + txnId + ": " + ex.getMessage());
                    return null;
                });
    }
}
