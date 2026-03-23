package com.payee.psp.service;

import com.payee.psp.dto.ReqAuthMandate;
import com.payee.psp.util.RespAuthMandateBuilder;
import com.payee.psp.util.UPIMandateClient;
import com.payee.psp.util.XmlUtils;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;

@Service
public class RespAuthMandateService {

    private final UPIMandateClient upiMandateClient;

    public RespAuthMandateService(UPIMandateClient upiMandateClient) {
        this.upiMandateClient = upiMandateClient;
    }

    public void processReqAuthMandate(ReqAuthMandate req, String txnId) {
        CompletableFuture
                .supplyAsync(() -> RespAuthMandateBuilder.build(req, txnId))
                .thenAccept(resp -> {
                    try {
                        System.out.println(XmlUtils.toXml(resp));
                        upiMandateClient.sendRespAuthMandate(resp, txnId);
                        System.out.println("RespAuthMandate sent for txnId=" + txnId);
                    } catch (Exception e) {
                        System.err.println("Failed to send RespAuthMandate for txnId=" + txnId + ": " + e.getMessage());
                    }
                })
                .exceptionally(ex -> {
                    System.err.println("Error processing ReqAuthMandate for txnId=" + txnId + ": " + ex.getMessage());
                    return null;
                });
    }
}
