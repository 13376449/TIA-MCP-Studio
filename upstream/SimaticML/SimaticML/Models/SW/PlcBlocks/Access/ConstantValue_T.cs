using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IConstantValue
    {
        bool? Informative { get; set; }
        string Value { get; set; }
    }

    public interface IConstantValue_v2 : IConstantValue
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("ConstantValue", IsNullable = false)]
    public class ConstantValue_T : ObjectBase, IConstantValue
    {
        [XmlAttribute]
        public bool? Informative { get; set; } = null;

        [XmlText]
        public string Value { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (Informative != null)
                writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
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
    [XmlType(AnonymousType = true)]
    [XmlRoot(Namespace = "ConstantValue", IsNullable = false)]
    public class ConstantValue_T_v2 : ConstantValue_T, IConstantValue_v2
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
            base.ReadElements(reader);
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            base.WriteElements(writer);
        }
    }
}
