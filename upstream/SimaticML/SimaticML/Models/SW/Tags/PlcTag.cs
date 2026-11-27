using System;
using System.Diagnostics;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML.SW.Tags
{
    [Serializable]
    [XmlRoot(IsNullable = false)]
    [DebuggerDisplay("{CompositionName} ID={ID}")]
    public class PlcTag : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesPlcTag))]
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
                }
            }

            reader.Read();
            reader.MoveToContent();
            if (reader.Name == "AttributeList")
            {
                var attributes = new AttributesPlcTag();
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
            writer.WriteStartElement("SW.Tags.PlcTagTable");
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

    public class AttributesPlcTag : IAttributeList, IXmlSerializable
    {
        public string Name { get; set; }
        public bool NameSpecified { get; set; }

        public string DataTypeName { get; set; }

        public bool ExternalAccessible { get; set; }

        public string LogicalAddress { get; set; }

        public Interface_T Interface { get => throw new NotImplementedException(); set => throw new NotImplementedException(); }
        public ProgrammingLanguage_TE? ProgrammingLanguage { get => throw new NotImplementedException(); set => throw new NotImplementedException(); }
        public bool ProgrammingLanguageSpecified { get => throw new NotImplementedException(); set => throw new NotImplementedException(); }

        public XmlSchema GetSchema() => null;

        public void ReadXml(XmlReader reader)
        {
            reader.Read();

            while (reader.MoveToContent() == XmlNodeType.Element)
            {
                switch (reader.Name)
                {
                    case nameof(Name):
                        Name = reader.ReadInnerXml();
                        NameSpecified = true;
                        break;

                    case nameof(DataTypeName):
                        DataTypeName = reader.ReadInnerXml();
                        break;

                    case nameof(ExternalAccessible):
                        ExternalAccessible = reader.ReadElementContentAsBoolean();
                        break;

                    case nameof(LogicalAddress):
                        LogicalAddress = reader.ReadInnerXml();
                        break;

                    default:
                        reader.Skip();
                        break;
                }

            }

            reader.ReadEndElement();
        }

        public void WriteXml(XmlWriter writer)
        {
            if(NameSpecified)
                writer.WriteElementString(nameof(Name), Name);

            writer.WriteElementString(nameof(DataTypeName), DataTypeName);

            writer.WriteElementString(nameof(ExternalAccessible), ExternalAccessible.ToString().ToLower());

            writer.WriteElementString(nameof(LogicalAddress), LogicalAddress);
        }
    }
}
