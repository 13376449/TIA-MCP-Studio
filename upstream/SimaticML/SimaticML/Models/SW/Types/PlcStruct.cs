using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML.SW.Types
{
    [Serializable]
    [XmlRoot(IsNullable = false)]
    public class PlcStruct : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributeListStruct))]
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
                var attributes = new AttributeListStruct();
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
            writer.WriteStartElement("SW.Types.PlcStruct");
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

    public class AttributeListStruct : AttributeList_G, IXmlSerializable
    {
        [DefaultValue("")]
        public string InstanceOfName { get; set; } = string.Empty;
        [XmlIgnore]
        public bool InstanceOfNameSpecified { get; set; }

        public ushort? InstanceOfNumber { get; set; } = null;
        [XmlIgnore]
        public bool InstanceOfNumberSpecified { get; set; }

        public InstanceOfType_TE InstanceOfType { get; set; }
        [XmlIgnore]
        public bool InstanceOfTypeSpecified { get; set; }

        [DefaultValue("")]
        public string OfSystemLibElement { get; set; } = string.Empty;
        [XmlIgnore]
        public bool OfSystemLibElementSpecified { get; set; }

        [DefaultValue("")]
        public string OfSystemLibVersion { get; set; } = string.Empty;
        [XmlIgnore]
        public bool OfSystemLibVersionSpecified { get; set; }

        public string LibraryConformanceStatus { get; set; } = null;
        [XmlIgnore]
        public bool LibraryConformanceStatusSpecified { get; set; }

        public string Namespace { get; set; } = string.Empty;

        public override XmlSchema GetSchema() => null;

        public override void ReadXml(XmlReader reader)
        {
            reader.Read();

            while (reader.MoveToContent() == XmlNodeType.Element)
            {
                switch (reader.Name)
                {
                    case nameof(InstanceOfName):
                        InstanceOfName = reader.ReadElementContentAsString();
                        InstanceOfNameSpecified = true;
                        break;
                    case nameof(InstanceOfNumber):
                        InstanceOfNumber = (ushort)reader.ReadElementContentAsInt();
                        InstanceOfNumberSpecified = true;
                        break;
                    case nameof(InstanceOfType):
                        Enum.TryParse<InstanceOfType_TE>(reader.ReadElementContentAsString(), out var instanceOfType);
                        InstanceOfType = instanceOfType;
                        break;
                    case nameof(OfSystemLibElement):
                        OfSystemLibElement = reader.ReadElementContentAsString();
                        OfSystemLibElementSpecified = true;
                        break;
                    case nameof(OfSystemLibVersion):
                        OfSystemLibVersion = reader.ReadElementContentAsString();
                        OfSystemLibVersionSpecified = true;
                        break;
                    case nameof(LibraryConformanceStatus):
                        LibraryConformanceStatus = reader.ReadElementContentAsString();
                        LibraryConformanceStatusSpecified = true;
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

            writer.WriteElementString(nameof(Namespace), Namespace);

            if (InstanceOfNameSpecified)
                writer.WriteElementString(nameof(InstanceOfName), InstanceOfName);

            if (InstanceOfNumberSpecified)
                writer.WriteElementString(nameof(InstanceOfNumber), InstanceOfNumber.ToString());

            if(InstanceOfTypeSpecified)
                writer.WriteElementString(nameof(InstanceOfType), InstanceOfType.ToString());

            if (OfSystemLibElementSpecified)
                writer.WriteElementString(nameof(OfSystemLibElement), OfSystemLibElement);

            if(OfSystemLibVersionSpecified)
                writer.WriteElementString(nameof(OfSystemLibVersion), OfSystemLibVersion);

            if(LibraryConformanceStatusSpecified)
                writer.WriteElementString(nameof(LibraryConformanceStatus), LibraryConformanceStatus);
        }
    }
}
