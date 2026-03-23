package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlAttribute;

@XmlAccessorType(XmlAccessType.FIELD)
public class MerchantIdentifier {
    @XmlAttribute private String merchantGenre;
    @XmlAttribute private String merchantType;
    @XmlAttribute private String mid;
    @XmlAttribute private String onBoardingType;
    @XmlAttribute private String sid;
    @XmlAttribute private String subCode;
    @XmlAttribute private String tid;

    public String getMerchantGenre() { return merchantGenre; }
    public void setMerchantGenre(String v) { this.merchantGenre = v; }
    public String getMerchantType() { return merchantType; }
    public void setMerchantType(String v) { this.merchantType = v; }
    public String getMid() { return mid; }
    public void setMid(String v) { this.mid = v; }
    public String getOnBoardingType() { return onBoardingType; }
    public void setOnBoardingType(String v) { this.onBoardingType = v; }
    public String getSid() { return sid; }
    public void setSid(String v) { this.sid = v; }
    public String getSubCode() { return subCode; }
    public void setSubCode(String v) { this.subCode = v; }
    public String getTid() { return tid; }
    public void setTid(String v) { this.tid = v; }
}
