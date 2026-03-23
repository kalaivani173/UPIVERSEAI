package com.payer.PayerPSP.service;

import com.payer.PayerPSP.dto.*;
import com.payer.PayerPSP.util.TxnIdGenerator;
import org.springframework.stereotype.Service;

import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class MandateService {

    public ReqMandate createReqMandate(String payerVpa, String payeeVpa, String amount, String startDate, String endDate) {
        ReqMandate req = new ReqMandate();
        String now = ZonedDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
        String txnId = TxnIdGenerator.generateTxnId();

        // Head
        Head head = new Head();
        head.setMsgId("NHS" + UUID.randomUUID().toString().replace("-", "").substring(0, 29));
        head.setOrgId("112222");
        head.setTs(now);
        head.setVer("2.0");
        req.setHead(head);

        // Meta
        MandateMeta meta = new MandateMeta();
        Tag t1 = new Tag(); t1.setName("PAYREQSTART"); t1.setValue(now);
        Tag t2 = new Tag(); t2.setName("PAYREQEND");   t2.setValue("2023-11-17T23:59:59+05:30");
        meta.setTags(Arrays.asList(t1, t2));
        req.setMeta(meta);

        // Txn
        Txn txn = new Txn();
        txn.setId(txnId);
        txn.setCustRef("368724699298");
        txn.setInitiatedBy("PAYER");
        txn.setInitiationMode("10");
        txn.setNote("Sample Remarks");
        txn.setPurpose("76");
        txn.setRefCategory("02");
        txn.setRefId("123451");
        txn.setRefUrl("https://www.ss.com/");
        txn.setTs(now);
        txn.setType("CREATE");
        req.setTxn(txn);

        // Mandate
        Mandate mandate = new Mandate();
        mandate.setBlockFund("Y");
        mandate.setName("Sample Name");
        mandate.setRevokeable("N");
        mandate.setShareToPayee("Y");
        mandate.setTs(now);
        mandate.setTxnId(txnId);
        mandate.setType("CREATE");
        mandate.setUmn("385f9c2a9f0f47f59bf5d2a916de58d0@ypay");

        Validity validity = new Validity();
        validity.setStart(startDate);
        validity.setEnd(endDate);
        mandate.setValidity(validity);

        MandateAmount amount2 = new MandateAmount();
        amount2.setRule("MAX");
        amount2.setValue(amount);
        mandate.setAmount(amount2);

        Recurrence recurrence = new Recurrence();
        recurrence.setPattern("ASPRESENTED");
        mandate.setRecurrence(recurrence);

        req.setMandate(mandate);

        // Payer
        Payer payer = new Payer();
        payer.setAddr(payerVpa);
        payer.setCode("0000");
        payer.setName("Lee");
        payer.setSeqNum("1");
        payer.setType("PERSON");

        Identity identity = new Identity();
        identity.setId("50100113996205");
        identity.setType("ACCOUNT");
        identity.setVerifiedName("Lee");
        Rating rating = new Rating();
        rating.setVerifiedAddress("TRUE");
        Info info = new Info();
        info.setIdentity(identity);
        info.setRating(rating);
        payer.setInfo(info);

        Device device = new Device();
        device.setTags(Arrays.asList(
            tag("MOBILE", "919585570199"),
            tag("TYPE", "MOB"),
            tag("ID", "vijay-device"),
            tag("OS", "ANDROID 10.0"),
            tag("APP", "com.dummy.in"),
            tag("GEOCODE", "12.9667,77.5667"),
            tag("LOCATION", "Sarjapur Road, Bangalore, KA, IN"),
            tag("IP", "192.168.20.21"),
            tag("CAPABILITY", "011001")
        ));
        payer.setDevice(device);

        Ac ac = new Ac();
        ac.setAddrType("ACCOUNT");
        Detail d1 = new Detail(); d1.setName("ACTYPE"); d1.setValue("NRO");
        Detail d2 = new Detail(); d2.setName("IFSC");   d2.setValue("AABF0002373");
        Detail d3 = new Detail(); d3.setName("ACNUM");  d3.setValue("50100113996205");
        ac.setDetails(Arrays.asList(d1, d2, d3));
        payer.setAc(ac);

        Data data = new Data();
        data.setCode("NPCI");
        data.setKi("20150822");
        data.setValue("ravi123");
        Cred cred = new Cred();
        cred.setType("PIN");
        cred.setSubType("MPIN");
        cred.setData(data);
        payer.setCreds(Collections.singletonList(cred));

        req.setPayer(payer);

        // Payee (minimal)
        Payee payee = new Payee();
        payee.setAddr(payeeVpa);
        payee.setCode("0000");
        payee.setName("abcdefg");
        payee.setSeqNum("1");
        payee.setType("PERSON");
        req.setPayees(Collections.singletonList(payee));

        return req;
    }

    private Tag tag(String name, String value) {
        Tag t = new Tag();
        t.setName(name);
        t.setValue(value);
        return t;
    }
}
