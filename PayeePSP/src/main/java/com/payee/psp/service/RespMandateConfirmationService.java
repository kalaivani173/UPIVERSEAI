package com.payee.psp.service;

import com.payee.psp.dto.ReqMandateConfirmation;
import com.payee.psp.util.RespMandateConfirmationBuilder;
import com.payee.psp.util.UPIMandateClient;
import com.payee.psp.util.XmlUtils;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;

@Service
public class RespMandateConfirmationService {

    private final UPIMandateClient upiMandateClient;

    public RespMandateConfirmationService(UPIMandateClient upiMandateClient) {
        this.upiMandateClient = upiMandateClient;
    }

    public void processReqMandateConfirmation(ReqMandateConfirmation req, String txnId) {
        CompletableFuture
                .supplyAsync(() -> RespMandateConfirmationBuilder.build(req, txnId))
                .thenAccept(resp -> {
                    try {
                        System.out.println(XmlUtils.toXml(resp));
                        upiMandateClient.sendRespMandateConfirmation(resp, txnId);
                        System.out.println("RespMandateConfirmation sent for txnId=" + txnId);
                    } catch (Exception e) {
                        System.err.println("Failed to send RespMandateConfirmation for txnId=" + txnId + ": " + e.getMessage());
                    }
                })
                .exceptionally(ex -> {
                    System.err.println("Error processing ReqMandateConfirmation for txnId=" + txnId + ": " + ex.getMessage());
                    return null;
                });
    }
}
