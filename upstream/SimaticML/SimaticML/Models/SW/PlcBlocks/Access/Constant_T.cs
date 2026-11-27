using System;
using System.Collections.Generic;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IConstant
    {
        IConstantType ConstantType { get; set; }
        IConstantValue ConstantValue { get; set; }

        List<Common.IAttributeBase> Attributes { get; set; }

        string Name { get; set; }
    }

    public interface IConstant_v2 : IConstant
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
    [XmlRoot("Constant", IsNullable = false)]
    public class Constant_T : ObjectBase, IConstant
    {
        public IConstantType ConstantType { get; set; }

        public IConstantValue ConstantValue { get; set; }

        /// <summary>
        /// for Format and FormatFlags. They are informative..
        /// </summary>
        [XmlElement("StringAttribute")]
        public List<Common.IAttributeBase> Attributes { get; set; }

        [XmlAttribute]
        public string Name { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(ConstantType):
                    var constantType = new ConstantType_T();
                    constantType.ReadXml(reader);
                    ConstantType = constantType;
                    break;

                case nameof(ConstantValue):
                    var constantValue = new ConstantValue_T();
                    constantValue.ReadXml(reader);
                    ConstantValue = constantValue;
                    break;
                case "StringAttribute":
                    var stringAttribute = new Common.StringAttribute_T();
                    stringAttribute.ReadXml(reader);
                    Attributes.Add(stringAttribute);
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (ConstantType is ConstantType_T constantType)
            {
                writer.WriteStartElement("ConstantType");
                constantType.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (ConstantValue is ConstantValue_T constantValue)
            {
                writer.WriteStartElement("ConstantValue");
                constantValue.WriteXml(writer);
                writer.WriteEndElement();
            }

            if(Attributes?.Count > 0)
                foreach (var attribute in Attributes.OfType<Common.StringAttribute_T>())
                {
                    writer.WriteStartElement("StringAttribute");
                    attribute.WriteXml(writer);
                    writer.WriteEndElement();
                }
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
    [XmlRoot("Constant", IsNullable = false)]
    public class Constant_T_v2 : Constant_T, IConstant_v2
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
            switch (reader.Name)
            {
                case nameof(ConstantType):
                    var constantType = new ConstantType_T_v2();
                    constantType.ReadXml(reader);
                    ConstantType = constantType;
                    break;

                case nameof(ConstantValue):
                    var constantValue = new ConstantValue_T_v2();
                    constantValue.ReadXml(reader);
                    ConstantValue = constantValue;
                    break;
                case "StringAttribute":
                    var stringAttribute = new Common.StringAttribute_T_v2();
                    stringAttribute.ReadXml(reader);
                    Attributes.Add(stringAttribute);
                    break;
                case "BooleanAttribute":
                    var booleanAttribute = new Common.BooleanAttribute_T_v2();
                    booleanAttribute.ReadXml(reader);
                    Attributes.Add(booleanAttribute);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (ConstantType is ConstantType_T constantType)
            {
                writer.WriteStartElement("ConstantType");
                constantType.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (ConstantValue is ConstantValue_T constantValue)
            {
                writer.WriteStartElement("ConstantValue");
                constantValue.WriteXml(writer);
                writer.WriteEndElement();
            }

            if(Attributes?.Count > 0)
                foreach (var attribute in Attributes)
                    switch (attribute)
                    {
                        case Common.StringAttribute_T_v2 strAttr:
                            writer.WriteStartElement("StringAttribute");
                            strAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.BooleanAttribute_T_v2 boolAttr:
                            writer.WriteStartElement("BooleanAttribute");
                            boolAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
