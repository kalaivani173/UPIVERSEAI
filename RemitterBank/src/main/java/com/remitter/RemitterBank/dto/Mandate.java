package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.*;

@XmlAccessorType(XmlAccessType.FIELD)
public class Mandate {
    @XmlAttribute private String blockFund;
    @XmlAttribute private String name;
    @XmlAttribute private String revokeable;
    @XmlAttribute private String shareToPayee;
    @XmlAttribute private String ts;
    @XmlAttribute private String txnId;
    @XmlAttribute private String type;
    @XmlAttribute private String umn;

    @XmlElement(name = "Validity")   private Validity validity;
    @XmlElement(name = "Amount")     private MandateAmount amount;
    @XmlElement(name = "Recurrence") private Recurrence recurrence;

    public String getBlockFund() { return blockFund; }
    public void setBlockFund(String blockFund) { this.blockFund = blockFund; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getRevokeable() { return revokeable; }
    public void setRevokeable(String revokeable) { this.revokeable = revokeable; }
    public String getShareToPayee() { return shareToPayee; }
    public void setShareToPayee(String shareToPayee) { this.shareToPayee = shareToPayee; }
    public String getTs() { return ts; }
    public void setTs(String ts) { this.ts = ts; }
    public String getTxnId() { return txnId; }
    public void setTxnId(String txnId) { this.txnId = txnId; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getUmn() { return umn; }
    public void setUmn(String umn) { this.umn = umn; }
    public Validity getValidity() { return validity; }
    public void setValidity(Validity validity) { this.validity = validity; }
    public MandateAmount getAmount() { return amount; }
    public void setAmount(MandateAmount amount) { this.amount = amount; }
    public Recurrence getRecurrence() { return recurrence; }
    public void setRecurrence(Recurrence recurrence) { this.recurrence = recurrence; }
}
