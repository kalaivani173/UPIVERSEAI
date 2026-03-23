package com.payer.PayerPSP.controller;

import com.npci.UPISim.dto.Ack;
import com.payer.PayerPSP.dto.*;
import com.payer.PayerPSP.dto.RespMandate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;

@RestController
@RequestMapping("/upi")
public class RespMandatePayerController {

    private static final Logger log = LoggerFactory.getLogger(RespMandatePayerController.class);

    @PostMapping(
            value = "/RespMandate/2.0/urn:txnid:{txnId}",
            consumes = MediaType.APPLICATION_XML_VALUE,
            produces = MediaType.APPLICATION_XML_VALUE
    )
    public ResponseEntity<Ack> receiveRespMandate(
            @PathVariable String txnId,
            @RequestBody RespMandate respMandate) {

        String result = respMandate.getResp() != null ? respMandate.getResp().getResult() : "UNKNOWN";
        log.info("Final RespMandate received for txnId={}, result={}", txnId, result);
        System.out.println("==== MANDATE CREATION " + result + " for txnId=" + txnId + " ====");

        Ack ack = new Ack();
        ack.setApi("RespMandate");
        ack.setReqMsgId(respMandate.getHead().getMsgId());
        ack.setTs(OffsetDateTime.now().toString());
        return ResponseEntity.ok(ack);
    }
}
