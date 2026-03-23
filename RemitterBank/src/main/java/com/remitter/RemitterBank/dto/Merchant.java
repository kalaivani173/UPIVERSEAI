package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.*;

@XmlAccessorType(XmlAccessType.FIELD)
public class Merchant {
    @XmlElement(name = "Identifier") private MerchantIdentifier identifier;
    @XmlElement(name = "Name")       private MerchantName name;
    @XmlElement(name = "Ownership")  private MerchantOwnership ownership;

    public MerchantIdentifier getIdentifier() { return identifier; }
    public void setIdentifier(MerchantIdentifier identifier) { this.identifier = identifier; }
    public MerchantName getName() { return name; }
    public void setName(MerchantName name) { this.name = name; }
    public MerchantOwnership getOwnership() { return ownership; }
    public void setOwnership(MerchantOwnership ownership) { this.ownership = ownership; }
}
