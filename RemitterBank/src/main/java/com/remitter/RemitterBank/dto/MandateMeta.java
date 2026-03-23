package com.remitter.RemitterBank.dto;

import jakarta.xml.bind.annotation.*;
import java.util.List;

@XmlAccessorType(XmlAccessType.FIELD)
public class MandateMeta {
    @XmlElement(name = "Tag")
    private List<Tag> tags;

    public List<Tag> getTags() { return tags; }
    public void setTags(List<Tag> tags) { this.tags = tags; }
}
