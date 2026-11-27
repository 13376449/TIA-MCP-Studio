using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface ITemplateValue
    {
        string Name { get; set; }
        TemplateType_TE Type { get; set; }
        string Value { get; set; }
    }

    public interface ITemplateValue_v2 : ITemplateValue
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema :
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access (SW.Common)</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("TemplateValue", IsNullable = false)]
    public class TemplateValue_T : ObjectBase, ITemplateValue
    {
        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public TemplateType_TE Type { get; set; }

        [XmlText]
        public string Value { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Type):
                    Enum.TryParse<TemplateType_TE>(reader.ReadContentAsString(), out var type);
                    Type = type;
                    break;

                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Type), Type.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteValue(Value);
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("TemplateValue", IsNullable = false)]
    public class TemplateValue_T_v2 : TemplateValue_T, ITemplateValue_v2
    {
        [XmlAttribute]
        public int? UId { get; set; } = null;

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;

                default: base.ReadAttributes(reader); break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteValue(Value);
        }
    }
}
