using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.LADFBD
{
    public interface ICall_T
    {
        Access.ICallInfo CallInfo { get; set; }
        List<Access.ITemplateValue> TemplateValues { get; set; }
        List<IAutomaticTyped> AutomaticTypeds { get; set; }
        List<IInvisible> Invisibles { get; set; }
        List<INeg> Negateds { get; set; }
        Common.IComment Comment { get; set; }
        int UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD => SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + </item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Call", IsNullable = false)]
    public class Call_T : ObjectBase, ICall_T
    {
        public Access.ICallInfo CallInfo { get; set; }

        [XmlElement("TemplateValue")]
        public List<Access.ITemplateValue> TemplateValues { get; set; }

        [XmlElement("AutomaticTyped")]
        public List<IAutomaticTyped> AutomaticTypeds { get; set; }

        [XmlElement("Invisible")]
        public List<IInvisible> Invisibles { get; set; }

        [XmlElement("Negated")]
        public List<INeg> Negateds { get; set; }

        public Common.IComment Comment { get; set; }

        [XmlAttribute]
        public int UId { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(CallInfo):
                    var callInfo = new Access.CallInfo_T();
                    callInfo.ReadXml(reader);
                    CallInfo = callInfo;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T();
                    template.ReadXml(reader);
                    TemplateValues.Add(template);
                    break;
                case "AutomaticTyped":
                    var typed = new AutomaticTyped_T();
                    typed.ReadXml(reader);
                    AutomaticTypeds.Add(typed);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Invisibles.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Negateds.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (CallInfo is Access.CallInfo_T callInfo)
            {
                writer.WriteStartElement(nameof(CallInfo));
                callInfo.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TemplateValues?.Count > 0)
                foreach (var item in TemplateValues)
                    switch (item)
                    {
                        case Access.TemplateValue_T templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (AutomaticTypeds?.Count > 0)
                foreach (var item in AutomaticTypeds)
                    switch (item)
                    {
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Comment is Common.Comment_T comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Invisibles?.Count > 0)
                foreach (var item in Invisibles)
                    switch (item)
                    {
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Negateds?.Count > 0)
                foreach (var item in Negateds)
                    switch (item)
                    {
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v2 => SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Call", IsNullable = false)]
    public class Call_T_v2 : Call_T, ICall_T
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(CallInfo):
                    var callInfo = new Access.CallInfo_T_v2();
                    callInfo.ReadXml(reader);
                    CallInfo = callInfo;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    TemplateValues.Add(template);
                    break;
                case "AutomaticTyped":
                    var typed = new AutomaticTyped_T();
                    typed.ReadXml(reader);
                    AutomaticTypeds.Add(typed);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Invisibles.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Negateds.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (CallInfo is Access.CallInfo_T_v2 callInfo)
            {
                writer.WriteStartElement(nameof(CallInfo));
                callInfo.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TemplateValues?.Count > 0)
                foreach (var item in TemplateValues)
                    switch (item)
                    {
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (AutomaticTypeds?.Count > 0)
                foreach (var item in AutomaticTypeds)
                {
                    switch (item)
                    {
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
                }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Invisibles?.Count > 0)
                foreach (var item in Invisibles)
                    switch (item)
                    {
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Negateds?.Count > 0)
                foreach (var item in Negateds)
                    switch (item)
                    {
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v3 => SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Call", IsNullable = false)]
    public class Call_T_v3 : Call_T_v2, ICall_T
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(CallInfo):
                    var callInfo = new Access.CallInfo_T_v3();
                    callInfo.ReadXml(reader);
                    CallInfo = callInfo;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    TemplateValues.Add(template);
                    break;
                case "AutomaticTyped":
                    var typed = new AutomaticTyped_T();
                    typed.ReadXml(reader);
                    AutomaticTypeds.Add(typed);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Invisibles.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Negateds.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (CallInfo is Access.CallInfo_T_v3 callInfo)
            {
                writer.WriteStartElement(nameof(CallInfo));
                callInfo.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TemplateValues?.Count > 0)
                foreach (var item in TemplateValues)
                    switch (item)
                    {
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (AutomaticTypeds?.Count > 0)
                foreach (var item in AutomaticTypeds)
                    switch (item)
                    {
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Invisibles?.Count > 0)
                foreach (var item in Invisibles)
                    switch (item)
                    {
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Negateds?.Count > 0)
                foreach (var item in Negateds)
                    switch (item)
                    {
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;

                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v4 => SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Call", IsNullable = false)]
    public class Call_T_v4 : Call_T_v3, ICall_T
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(CallInfo):
                    var callInfo = new Access.CallInfo_T_v4();
                    callInfo.ReadXml(reader);
                    CallInfo = callInfo;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    TemplateValues.Add(template);
                    break;
                case "AutomaticTyped":
                    var typed = new AutomaticTyped_T();
                    typed.ReadXml(reader);
                    AutomaticTypeds.Add(typed);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Invisibles.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Negateds.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (CallInfo is Access.CallInfo_T_v4 callInfo)
            {
                writer.WriteStartElement(nameof(CallInfo));
                callInfo.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TemplateValues?.Count > 0)
                foreach (var item in TemplateValues)
                    switch (item)
                    {
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (AutomaticTypeds?.Count > 0)
                foreach (var item in AutomaticTypeds)
                    switch (item)
                    {
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Invisibles?.Count > 0)
                foreach (var item in Invisibles)
                    switch (item)
                    {
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Negateds?.Count > 0)
                foreach (var item in Negateds)
                    switch (item)
                    {
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v5 => SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Call", IsNullable = false)]
    public class Call_T_v5 : Call_T_v4, ICall_T
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(CallInfo):
                    var callInfo = new Access.CallInfo_T_v5();
                    callInfo.ReadXml(reader);
                    CallInfo = callInfo;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    TemplateValues.Add(template);
                    break;
                case "AutomaticTyped":
                    var typed = new AutomaticTyped_T();
                    typed.ReadXml(reader);
                    AutomaticTypeds.Add(typed);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Invisibles.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Negateds.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (CallInfo is Access.CallInfo_T_v5 callInfo)
            {
                writer.WriteStartElement(nameof(CallInfo));
                callInfo.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TemplateValues?.Count > 0)
                foreach (var item in TemplateValues)
                    switch (item)
                    {
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (AutomaticTypeds?.Count > 0)
                foreach (var item in AutomaticTypeds)
                    switch (item)
                    {
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }


            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Invisibles?.Count > 0)
                foreach (var item in Invisibles)
                    switch (item)
                    {
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Negateds?.Count > 0)
                foreach (var item in Negateds)
                    switch (item)
                    {
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
