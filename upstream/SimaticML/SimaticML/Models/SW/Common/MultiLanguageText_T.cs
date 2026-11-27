using System;
using System.Diagnostics;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IMultiLanguageText
    {
        string Lang { get; set; }

        string Value { get; set; }
    }

    public interface IMultiLanguageText_v2 : IMultiLanguageText
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{(Lang)}{Value}")]
    [XmlRoot("MultiLanguageText", IsNullable = false)]
    public class MultiLanguageText_T : ObjectBase, IMultiLanguageText
    {
        [XmlAttribute("Lang")]
        public string Lang { get; set; }

        [XmlText]
        public string Value { get; set; }

        //public override void ReadXml(XmlReader reader)
        //{
        //    while (reader.MoveToNextAttribute())
        //    {
        //        switch (reader.LocalName)
        //        {
        //            case nameof(Lang):
        //                Lang = reader.ReadContentAsString();
        //                break;

        //            default:
        //                break;
        //        }
        //    }
        //    reader.MoveToContent();
        //    Value = reader.ReadInnerXml();
        //}

        //public override void WriteXml(XmlWriter writer)
        //{
        //    writer.WriteStartElement("MultiLanguageText");
        //    writer.WriteAttributeString(nameof(Lang), Lang);

        //    writer.WriteValue(Value);

        //    writer.WriteEndElement();
        //}

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Lang):
                    Lang = reader.ReadContentAsString();
                    break;

                default:
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteStartElement("MultiLanguageText");
            writer.WriteAttributeString(nameof(Lang), Lang);

            writer.WriteValue(Value);

            writer.WriteEndElement();
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common_v2</item>
    /// <item>SW_Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{(Lang)}{Value}")]
    [XmlRoot("MultiLanguageText", IsNullable = false)]
    public class MultiLanguageText_T_v2 : MultiLanguageText_T, IMultiLanguageText_v2
    {
        [XmlAttribute]
        public int? UId { get; set; } = null;
        [XmlIgnore]
        public bool UIdSpecified { get; set; }

        //public override void ReadXml(XmlReader reader)
        //{
        //    while (reader.MoveToNextAttribute())
        //    {
        //        switch(reader.LocalName)
        //        {
        //            case nameof(Lang):
        //                Lang = reader.ReadContentAsString();
        //                break;
        //            case nameof(UId):
        //                UId = reader.ReadContentAsInt();
        //                UIdSpecified = true;
        //                break;

        //            default:
        //                break;
        //        }
        //    }
        //    reader.MoveToContent();
        //    Value = reader.ReadInnerXml();
        //}

        //public override void WriteXml(XmlWriter writer)
        //{
        //    writer.WriteStartElement("MultiLanguageText");
        //    writer.WriteAttributeString(nameof(Lang), Lang);
        //    writer.WriteAttributeString(nameof(UId), UId.ToString());

        //    writer.WriteValue(Value);

        //    writer.WriteEndElement();
        //}

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Lang):
                    Lang = reader.ReadContentAsString();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    UIdSpecified = true;
                    break;
                default:
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteStartElement("MultiLanguageText");
            writer.WriteAttributeString(nameof(Lang), Lang);
            writer.WriteAttributeString(nameof(UId), UId.ToString());

            writer.WriteValue(Value);

            writer.WriteEndElement();
        }
    }
}
