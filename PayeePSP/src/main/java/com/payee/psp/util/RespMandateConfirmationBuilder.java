package com.payee.psp.util;

import com.payee.psp.dto.*;

import java.time.OffsetDateTime;
import java.util.UUID;

public class RespMandateConfirmationBuilder {

    public static RespMandateConfirmation build(ReqMandateConfirmation req, String txnId) {
        RespMandateConfirmation resp = new RespMandateConfirmation();

        Head head = new Head();
        head.setVer("2.0");
        head.setTs(OffsetDateTime.now().toString());
        head.setOrgId("400030");
        head.setMsgId("HDF" + UUID.randomUUID().toString().replace("-", "").substring(0, 29));
        resp.setHead(head);

        Resp respObj = new Resp();
        respObj.setReqMsgId(req.getHead().getMsgId());
        respObj.setResult("SUCCESS");
        resp.setResp(respObj);

        resp.setTxn(req.getTxn());

        return resp;
    }
}
