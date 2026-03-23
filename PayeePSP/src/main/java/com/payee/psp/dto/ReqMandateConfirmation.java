package com.payee.psp.dto;

import jakarta.xml.bind.annotation.*;

@XmlRootElement(name = "ReqMandateConfirmation", namespace = "http://npci.org/upi/schema/")
@XmlAccessorType(XmlAccessType.FIELD)
public class ReqMandateConfirmation {
    @XmlElement(name = "Head")            private Head head;
    @XmlElement(name = "Txn")             private Txn txn;
    @XmlElement(name = "TxnConfirmation") private TxnConfirmation txnConfirmation;
    @XmlElement(name = "Mandate")         private Mandate mandate;

    public Head getHead() { return head; }
    public void setHead(Head head) { this.head = head; }
    public Txn getTxn() { return txn; }
    public void setTxn(Txn txn) { this.txn = txn; }
    public TxnConfirmation getTxnConfirmation() { return txnConfirmation; }
    public void setTxnConfirmation(TxnConfirmation txnConfirmation) { this.txnConfirmation = txnConfirmation; }
    public Mandate getMandate() { return mandate; }
    public void setMandate(Mandate mandate) { this.mandate = mandate; }
}
