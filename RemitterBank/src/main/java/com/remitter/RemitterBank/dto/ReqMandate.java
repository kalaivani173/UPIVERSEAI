package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.*;
import java.util.List;

@XmlRootElement(name = "ReqMandate", namespace = "http://npci.org/upi/schema/")
@XmlAccessorType(XmlAccessType.FIELD)
public class ReqMandate {
    @XmlElement(name = "Head")    private Head head;
    @XmlElement(name = "Meta")    private MandateMeta meta;
    @XmlElement(name = "Txn")     private Txn txn;
    @XmlElement(name = "Mandate") private Mandate mandate;
    @XmlElement(name = "Payer")   private Payer payer;

    @XmlElementWrapper(name = "Payees")
    @XmlElement(name = "Payee")
    private List<Payee> payees;

    public Head getHead() { return head; }
    public void setHead(Head head) { this.head = head; }
    public MandateMeta getMeta() { return meta; }
    public void setMeta(MandateMeta meta) { this.meta = meta; }
    public Txn getTxn() { return txn; }
    public void setTxn(Txn txn) { this.txn = txn; }
    public Mandate getMandate() { return mandate; }
    public void setMandate(Mandate mandate) { this.mandate = mandate; }
    public Payer getPayer() { return payer; }
    public void setPayer(Payer payer) { this.payer = payer; }
    public List<Payee> getPayees() { return payees; }
    public void setPayees(List<Payee> payees) { this.payees = payees; }
}
