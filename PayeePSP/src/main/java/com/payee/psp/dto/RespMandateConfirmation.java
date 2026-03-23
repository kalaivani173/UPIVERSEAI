package com.payee.psp.dto;

import jakarta.xml.bind.annotation.*;

@XmlRootElement(name = "RespMandateConfirmation", namespace = "http://npci.org/upi/schema/")
@XmlAccessorType(XmlAccessType.FIELD)
public class RespMandateConfirmation {
    @XmlElement(name = "Head") private Head head;
    @XmlElement(name = "Resp") private Resp resp;
    @XmlElement(name = "Txn")  private Txn txn;

    public Head getHead() { return head; }
    public void setHead(Head head) { this.head = head; }
    public Resp getResp() { return resp; }
    public void setResp(Resp resp) { this.resp = resp; }
    public Txn getTxn() { return txn; }
    public void setTxn(Txn txn) { this.txn = txn; }
}
