package com.payee.psp.dto;

import jakarta.xml.bind.annotation.*;
import java.util.List;

@XmlAccessorType(XmlAccessType.FIELD)
public class TxnConfirmation {
    @XmlAttribute private String note;
    @XmlAttribute private String orgStatus;
    @XmlAttribute private String type;

    @XmlElement(name = "Ref")
    private List<Ref> refs;

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public String getOrgStatus() { return orgStatus; }
    public void setOrgStatus(String orgStatus) { this.orgStatus = orgStatus; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public List<Ref> getRefs() { return refs; }
    public void setRefs(List<Ref> refs) { this.refs = refs; }
}
