package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlAttribute;

@XmlAccessorType(XmlAccessType.FIELD)
public class MandateAmount {
    @XmlAttribute private String rule;
    @XmlAttribute private String value;

    public String getRule() { return rule; }
    public void setRule(String rule) { this.rule = rule; }
    public String getValue() { return value; }
    public void setValue(String value) { this.value = value; }
}
