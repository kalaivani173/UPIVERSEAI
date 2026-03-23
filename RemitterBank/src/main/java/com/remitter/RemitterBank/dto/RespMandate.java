package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.*;

@XmlRootElement(name = "RespMandate", namespace = "http://npci.org/upi/schema/")
@XmlAccessorType(XmlAccessType.FIELD)
public class RespMandate {
    @XmlElement(name = "Head")    private Head head;
    @XmlElement(name = "Resp")    private Resp resp;
    @XmlElement(name = "Txn")     private Txn txn;
    @XmlElement(name = "Mandate") private Mandate mandate;

    public Head getHead() { return head; }
    public void setHead(Head head) { this.head = head; }
    public Resp getResp() { return resp; }
    public void setResp(Resp resp) { this.resp = resp; }
    public Txn getTxn() { return txn; }
    public void setTxn(Txn txn) { this.txn = txn; }
    public Mandate getMandate() { return mandate; }
    public void setMandate(Mandate mandate) { this.mandate = mandate; }
}
