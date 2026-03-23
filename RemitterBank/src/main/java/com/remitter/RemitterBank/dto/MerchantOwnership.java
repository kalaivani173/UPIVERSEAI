package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlAttribute;

@XmlAccessorType(XmlAccessType.FIELD)
public class MerchantOwnership {
    @XmlAttribute private String type;

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
}
