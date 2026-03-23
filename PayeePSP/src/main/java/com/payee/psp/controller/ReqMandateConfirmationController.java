package com.payee.psp.controller;

import com.payee.psp.dto.Ack;
import com.payee.psp.dto.ReqMandateConfirmation;
import com.payee.psp.service.RespMandateConfirmationService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/upi")
public class ReqMandateConfirmationController {

    private final RespMandateConfirmationService respMandateConfirmationService;

    public ReqMandateConfirmationController(RespMandateConfirmationService respMandateConfirmationService) {
        this.respMandateConfirmationService = respMandateConfirmationService;
    }

    @PostMapping(
            value = "/ReqMandateConfirmation/2.0/urn:txnid:{txnId}",
            consumes = MediaType.APPLICATION_XML_VALUE,
            produces = MediaType.APPLICATION_XML_VALUE
    )
    public ResponseEntity<Ack> receiveReqMandateConfirmation(
            @PathVariable String txnId,
            @RequestBody ReqMandateConfirmation req) {

        CompletableFuture.runAsync(() -> respMandateConfirmationService.processReqMandateConfirmation(req, txnId));

        Ack ack = new Ack();
        ack.setApi("ReqMandateConfirmation");
        ack.setReqMsgId(req.getHead().getMsgId());
        ack.setTs(OffsetDateTime.now().toString());
        return ResponseEntity.ok(ack);
    }
}
