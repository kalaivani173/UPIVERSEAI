package com.payee.psp.controller;

import com.payee.psp.dto.Ack;
import com.payee.psp.dto.ReqAuthMandate;
import com.payee.psp.service.RespAuthMandateService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/upi")
public class ReqAuthMandateController {

    private final RespAuthMandateService respAuthMandateService;

    public ReqAuthMandateController(RespAuthMandateService respAuthMandateService) {
        this.respAuthMandateService = respAuthMandateService;
    }

    @PostMapping(
            value = "/ReqAuthMandate/2.0/urn:txnid:{txnId}",
            consumes = MediaType.APPLICATION_XML_VALUE,
            produces = MediaType.APPLICATION_XML_VALUE
    )
    public ResponseEntity<Ack> receiveReqAuthMandate(
            @PathVariable String txnId,
            @RequestBody ReqAuthMandate req) {

        CompletableFuture.runAsync(() -> respAuthMandateService.processReqAuthMandate(req, txnId));

        Ack ack = new Ack();
        ack.setApi("ReqAuthMandate");
        ack.setReqMsgId(req.getHead().getMsgId());
        ack.setTs(OffsetDateTime.now().toString());
        return ResponseEntity.ok(ack);
    }
}
