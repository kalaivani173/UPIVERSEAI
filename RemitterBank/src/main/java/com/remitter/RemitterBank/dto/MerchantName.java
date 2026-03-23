package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlAttribute;

@XmlAccessorType(XmlAccessType.FIELD)
public class MerchantName {
    @XmlAttribute private String brand;
    @XmlAttribute private String franchise;
    @XmlAttribute private String legal;

    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }
    public String getFranchise() { return franchise; }
    public void setFranchise(String franchise) { this.franchise = franchise; }
    public String getLegal() { return legal; }
    public void setLegal(String legal) { this.legal = legal; }
}
