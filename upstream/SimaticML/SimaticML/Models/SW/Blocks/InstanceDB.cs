using System;
using System.ComponentModel;
using System.Xml.Schema;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Blocks
{
    [Serializable]
    //[XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class InstanceDB : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesIDB))]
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
                var attributes = new AttributesIDB();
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
            writer.WriteStartElement("SW.Blocks.InstanceDB");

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

    public class AttributesIDB : AttributeList_G, IXmlSerializable
    {
        [DefaultValue(false)]
        public bool DownloadWithoutReinit { get; set; } = false;
        [XmlIgnore]
        public bool DownloadWithoutReinitSpecified { get; set; }

        [DefaultValue("")]
        public string UDABlockProperties { get; set; } = string.Empty;
        [XmlIgnore]
        public bool UDABlockPropertiesSpecified { get; set; }

        [DefaultValue(false)]
        public bool UDAEnableTagReadback { get; set; } = false;
        [XmlIgnore]
        public bool UDAEnableTagReadbackSpecified { get; set; }

        [DefaultValue("")]
        public string InstanceOfName { get; set; } = string.Empty;
        [XmlIgnore]
        public bool InstanceOfNameSpecified { get; set; }

        public ushort InstanceOfNumber { get; set; }
        [XmlIgnore]
        public bool InstanceOfNumberSpecified { get; set; }

        public InstanceOfType_TE InstanceOfType { get; set; }

        [DefaultValue("")]
        public string OfSystemLibElement { get; set; } = string.Empty;
        [XmlIgnore]
        public bool OfSystemLibElementSpecified { get; set; }

        [DefaultValue("")]
        public string OfSystemLibVersion { get; set; } = string.Empty;
        [XmlIgnore]
        public bool OfSystemLibVersionSpecified { get; set; }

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
                    case nameof(DownloadWithoutReinit):
                        DownloadWithoutReinit = reader.ReadElementContentAsBoolean();
                        DownloadWithoutReinitSpecified = true;
                        break;
                    case nameof(UDABlockProperties):
                        UDABlockProperties = reader.ReadElementContentAsString();
                        UDABlockPropertiesSpecified = true;
                        break;
                    case nameof(UDAEnableTagReadback):
                        UDAEnableTagReadback = reader.ReadElementContentAsBoolean();
                        UDAEnableTagReadbackSpecified = true;
                        break;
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
                        InstanceOfType =instanceOfType;
                        break;
                    case nameof(OfSystemLibElement):
                        OfSystemLibElement = reader.ReadElementContentAsString();
                        OfSystemLibElementSpecified = true;
                        break;
                    case nameof(OfSystemLibVersion):
                        OfSystemLibVersion = reader.ReadElementContentAsString();
                        OfSystemLibVersionSpecified = true;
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

            if (DownloadWithoutReinitSpecified)
                writer.WriteElementString(nameof(DownloadWithoutReinit), DownloadWithoutReinit.ToString().ToLower());

            if (UDABlockPropertiesSpecified)
                writer.WriteElementString(nameof(UDABlockProperties), UDABlockProperties);

            if(UDAEnableTagReadbackSpecified)
                writer.WriteElementString(nameof(UDAEnableTagReadback), UDAEnableTagReadback.ToString().ToLower());

            if (InstanceOfNameSpecified)
                writer.WriteElementString(nameof(InstanceOfName), InstanceOfName);

            if (InstanceOfNumberSpecified)
                writer.WriteElementString(nameof(InstanceOfNumber), InstanceOfNumber.ToString());

            writer.WriteElementString(nameof(InstanceOfType), InstanceOfType.ToString());

            if (OfSystemLibElementSpecified)
                writer.WriteElementString(nameof(OfSystemLibElement), OfSystemLibElement);

            if(OfSystemLibVersionSpecified)
                writer.WriteElementString(nameof(OfSystemLibVersion), OfSystemLibVersion);
        }
    }
}
