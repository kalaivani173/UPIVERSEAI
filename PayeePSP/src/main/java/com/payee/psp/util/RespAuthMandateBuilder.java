package com.payee.psp.util;

import com.payee.psp.dto.*;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.UUID;

public class RespAuthMandateBuilder {

    public static RespAuthMandate build(ReqAuthMandate req, String txnId) {
        RespAuthMandate resp = new RespAuthMandate();

        // Head
        Head head = new Head();
        head.setVer("2.0");
        head.setTs(OffsetDateTime.now().toString());
        head.setOrgId("400030"); // Acquiring Bank OrgId
        head.setMsgId("HDF" + UUID.randomUUID().toString().replace("-", "").substring(0, 29));
        resp.setHead(head);

        // Resp
        Resp respObj = new Resp();
        respObj.setReqMsgId(req.getHead().getMsgId());
        respObj.setResult("SUCCESS");
        resp.setResp(respObj);

        // Txn
        resp.setTxn(req.getTxn());

        // Mandate
        resp.setMandate(req.getMandate());

        // Payer (as-is from request)
        resp.setPayer(req.getPayer());

        // Payee - enriched with Merchant info, Info, Ac
        Ac ac = new Ac();
        ac.setAddrType("ACCOUNT");
        Detail d1 = new Detail(); d1.setName("IFSC");   d1.setValue("ABCD0002373");
        Detail d2 = new Detail(); d2.setName("ACNUM");  d2.setValue("12345678909876");
        Detail d3 = new Detail(); d3.setName("ACTYPE"); d3.setValue("CURRENT");
        ac.setDetails(Arrays.asList(d1, d2, d3));

        Identity identity = new Identity();
        identity.setId("12345678909876");
        identity.setType("ACCOUNT");
        identity.setVerifiedName("Secondary Market");
        Rating rating = new Rating();
        rating.setVerifiedAddress("TRUE");
        Info info = new Info();
        info.setIdentity(identity);
        info.setRating(rating);

        MerchantIdentifier identifier = new MerchantIdentifier();
        identifier.setMerchantGenre("ONLINE");
        identifier.setMerchantType("SMALL");
        identifier.setMid("HDFC000008561666");
        identifier.setOnBoardingType("BANK");
        identifier.setSid("14914699");
        identifier.setSubCode("6211");
        identifier.setTid("HDFC000008561666");

        MerchantName merchantName = new MerchantName();
        merchantName.setBrand("Secondary Market");
        merchantName.setFranchise("Secondary Market");
        merchantName.setLegal("Secondary Market");

        MerchantOwnership ownership = new MerchantOwnership();
        ownership.setType("OTHERS");

        Merchant merchant = new Merchant();
        merchant.setIdentifier(identifier);
        merchant.setName(merchantName);
        merchant.setOwnership(ownership);

        Payee payee = new Payee();
        if (req.getPayees() != null && !req.getPayees().isEmpty()) {
            Payee src = req.getPayees().get(0);
            payee.setAddr(src.getAddr());
            payee.setSeqNum(src.getSeqNum());
            payee.setType("ENTITY");
            payee.setCode("6211");
            payee.setName("abcdefg");
        }
        payee.setAc(ac);
        payee.setInfo(info);
        payee.setMerchant(merchant);

        resp.setPayees(Arrays.asList(payee));

        return resp;
    }
}
