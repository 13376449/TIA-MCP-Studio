using System;
using System.Xml.Schema;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Blocks
{
    [Serializable]
    //[XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class ArrayDB : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesArrayDb))]
        public override IAttributeList Attributes { get; set; }

        public XmlSchema GetSchema() => null;

        public void ReadXml(XmlReader reader)
        {
            while (reader.MoveToNextAttribute())
            {
                switch (reader.LocalName)
                {
                    case nameof(ID):
                        ID = reader.ReadContentAsString();
                        break;

                    case nameof(CompositionName):
                        CompositionName = reader.ReadContentAsString();
                        CompositionNameSpecified = true;
                        break;

                    default:
                        break;
                }
            }

            reader.Read();
            reader.MoveToContent();
            if (reader.Name == "AttributeList")
            {
                var attributes = new AttributesArrayDb();
                attributes.ReadXml(reader);
                Attributes = attributes;
            }

            reader.MoveToContent();
            if (reader.Name == "ObjectList")
            {
                reader.Read();

                var items = Helpers.ObjectListHelper.Read(reader);
                if (items.Length > 0) Items = items;
            }

            reader.ReadEndElement();
        }

        public void WriteXml(XmlWriter writer)
        {
            writer.WriteStartElement("SW.Blocks.ArrayDB");
            writer.WriteAttributeString("ID", ID);
            if (CompositionNameSpecified)
                writer.WriteAttributeString("CompositionName", CompositionName);

            writer.WriteStartElement("AttributeList");
            Attributes.WriteXml(writer);
            writer.WriteEndElement();

            writer.WriteStartElement("ObjectList");
            foreach (var item in Items)
            {
                Helpers.ObjectListHelper.Write(writer, item);
            }
            writer.WriteEndElement();
            writer.WriteEndElement();
        }
    }

    public class AttributesArrayDb : AttributeList_G, IXmlSerializable
    {
        public string ArrayDataType { get; set; } = string.Empty;
        [XmlIgnore]
        public bool ArrayDataTypeSpecified { get; set; }

        public int? ArrayLimitUpperBound { get; set; } = null;
        [XmlIgnore]
        public bool ArrayLimitUpperBoundSpecified { get; set; }

        public override XmlSchema GetSchema() => throw new NotImplementedException();

        public override void ReadXml(XmlReader reader)
        {
            while (reader.MoveToNextAttribute())
            {
                switch (reader.LocalName)
                {
                    default:
                        break;
                }
            }

            reader.Read();

            while (reader.MoveToContent() == XmlNodeType.Element)
            {
                switch (reader.Name)
                {
                    case nameof(ArrayDataType):
                        ArrayDataType = reader.ReadElementContentAsString();
                        ArrayDataTypeSpecified = true;
                        break;
                    case nameof(ArrayLimitUpperBound):
                        ArrayLimitUpperBound = reader.ReadElementContentAsInt();
                        ArrayLimitUpperBoundSpecified = true;
                        break;
                    default:
                        if (!base.ReadCommonAttributes(reader))
                        {
                            reader.Skip();
                        }
                        break;
                }

            }

            reader.ReadEndElement();
        }

        public override void WriteXml(XmlWriter writer)
        {
            base.WriteCommonAttributes(writer);
            
            if(ArrayDataTypeSpecified)
                writer.WriteElementString(nameof(ArrayDataType), ArrayDataType);

            if (ArrayLimitUpperBoundSpecified)
                writer.WriteElementString(nameof(ArrayLimitUpperBound), ArrayLimitUpperBound.ToString());
        }
    }
}
