package com.remitter.RemitterBank.controller;

import com.remitter.RemitterBank.dto.Ack;
import com.remitter.RemitterBank.dto.ReqMandate;
import com.remitter.RemitterBank.service.RespMandateService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/upi")
public class ReqMandateController {

    private final RespMandateService respMandateService;

    public ReqMandateController(RespMandateService respMandateService) {
        this.respMandateService = respMandateService;
    }

    @PostMapping(
            value = "/ReqMandate/2.0/urn:txnid:{txnId}",
            consumes = MediaType.APPLICATION_XML_VALUE,
            produces = MediaType.APPLICATION_XML_VALUE
    )
    public ResponseEntity<Ack> receiveReqMandate(
            @PathVariable String txnId,
            @RequestBody ReqMandate reqMandate) {

        // Async: block funds and send RespMandate
        CompletableFuture.runAsync(() -> respMandateService.processReqMandate(reqMandate, txnId));

        // Immediate Ack
        Ack ack = new Ack();
        ack.setApi("ReqMandate");
        ack.setReqMsgId(reqMandate.getHead().getMsgId());
        ack.setTs(OffsetDateTime.now().toString());
        return ResponseEntity.ok(ack);
    }
}
