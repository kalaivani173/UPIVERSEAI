package com.remitter.RemitterBank.util;

import com.remitter.RemitterBank.dto.*;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class RespMandateBuilder {

    public static RespMandate build(ReqMandate req, String txnId) {
        RespMandate resp = new RespMandate();

        // Head
        Head head = new Head();
        head.setVer("2.0");
        head.setTs(OffsetDateTime.now().toString());
        head.setOrgId("738383"); // Remitter Bank OrgId for Mandate
        head.setMsgId("REM" + UUID.randomUUID().toString().replace("-", "").substring(0, 29));
        resp.setHead(head);

        // Txn
        resp.setTxn(req.getTxn());

        // Mandate
        resp.setMandate(req.getMandate());

        // Resp with PAYER Ref
        Resp respObj = new Resp();
        respObj.setReqMsgId(req.getHead().getMsgId());
        respObj.setResult("SUCCESS");

        Ref payerRef = new Ref();
        payerRef.setType("PAYER");
        payerRef.setSeqNum("1");
        payerRef.setAddr(req.getPayer().getAddr());
        payerRef.setApprovalNum(String.valueOf((int)(Math.random() * 900000) + 100000));
        payerRef.setRespCode("00");
        payerRef.setRegName(req.getPayer().getName());
        payerRef.setCode(req.getPayer().getCode());

        if (req.getPayer().getAc() != null && req.getPayer().getAc().getDetails() != null) {
            req.getPayer().getAc().getDetails().forEach(d -> {
                if ("ACNUM".equalsIgnoreCase(d.getName())) payerRef.setAcNum(d.getValue());
                if ("IFSC".equalsIgnoreCase(d.getName()))  payerRef.setIFSC(d.getValue().trim());
                if ("ACTYPE".equalsIgnoreCase(d.getName())) payerRef.setAccType(d.getValue());
            });
        }

        List<Ref> refs = new ArrayList<>();
        refs.add(payerRef);
        respObj.setRefs(refs);
        resp.setResp(respObj);

        return resp;
    }
}
