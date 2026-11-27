using System;
using System.Diagnostics;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML.SW.Blocks
{
    [Serializable]
    [XmlRoot(IsNullable = false)]
    [DebuggerDisplay("{CompositionName} ID={ID}")]
    public class CompileUnit : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesCompileUnit))]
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
                var attributes = new AttributesCompileUnit();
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
            writer.WriteStartElement("SW.Blocks.CompileUnit");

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
    public class AttributesCompileUnit : AttributeList_G, IXmlSerializable
    {
        public NetworkSource_T NetworkSource { get; set; }

        public override XmlSchema GetSchema() => null;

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
                    case nameof(NetworkSource):
                        NetworkSource = new NetworkSource_T();
                        NetworkSource.ReadXml(reader);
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

            writer.WriteStartElement(nameof(NetworkSource));
            NetworkSource.WriteXml(writer);
            writer.WriteEndElement();
        }
    }
}
