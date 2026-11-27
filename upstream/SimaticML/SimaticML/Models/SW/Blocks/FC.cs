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
    public class FC : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesFc))]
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
                var attributes = new AttributesFc();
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
            writer.WriteStartElement("SW.Blocks.FC");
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

    public class AttributesFc : AttributeList_G, IXmlSerializable
    {
        public string LibraryType { get; set; } = null;
        [XmlIgnore]
        public bool LibraryTypeSpecified { get; set; }

        public string LibraryTypeVersionGuid { get; set; } = null;
        [XmlIgnore]
        public bool LibraryTypeVersionGuidSpecified { get; set; }

        [DefaultValue(false)]
        public bool ParameterPassing { get; set; } = false;
        [XmlIgnore]
        public bool ParameterPassingSpecified { get; set; }

        [DefaultValue("")]
        public string UDABlockProperties { get; set; } = string.Empty;
        [XmlIgnore]
        public bool UDABlockPropertiesSpecified { get; set; }

        [DefaultValue(false)]
        public bool UDAEnableTagReadback { get; set; } = false;
        [XmlIgnore]
        public bool UDAEnableTagReadbackSpecified { get; set; }

        [DefaultValue(false)]
        public bool HandleErrorsWithinBlock { get; set; } = false;
        [XmlIgnore]
        public bool HandleErrorsWithinBlockSpecified { get; set; }

        public string LibraryConformanceStatus { get; set; } = null;
        [XmlIgnore]
        public bool LibraryConformanceStatusSpecified { get; set; }

        [DefaultValue(false)]
        public bool CheckArrayLimits { get; set; } = false;
        [XmlIgnore]
        public bool CheckArrayLimitsSpecified { get; set; }

        [DefaultValue(false)]
        public bool ExtendedStatus { get; set; } = false;
        [XmlIgnore]
        public bool ExtendedStatusSpecified { get; set; }

        [DefaultValue(true)]
        public bool DBAccessibleFromOPCUA { get; set; } = true;
        [XmlIgnore]
        public bool DBAccessibleFromOPCUASpecified { get; set; }

        public bool? SetENOAutomatically { get; set; } = null;
        [XmlIgnore]
        public bool SetENOAutomaticallySpecified { get; set; }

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
                    case nameof(LibraryType):
                        LibraryType = reader.ReadElementContentAsString();
                        LibraryTypeSpecified = true;
                        break;
                    case nameof(LibraryTypeVersionGuid):
                        LibraryTypeVersionGuid = reader.ReadElementContentAsString();
                        LibraryTypeVersionGuidSpecified = true;
                        break;
                    case nameof(ParameterPassing):
                        ParameterPassing = reader.ReadElementContentAsBoolean();
                        ParameterPassingSpecified = true;
                        break;
                    case nameof(UDABlockProperties):
                        UDABlockProperties = reader.ReadElementContentAsString();
                        UDABlockPropertiesSpecified = true;
                        break;
                    case nameof(UDAEnableTagReadback):
                        UDAEnableTagReadback = reader.ReadElementContentAsBoolean();
                        UDAEnableTagReadbackSpecified = true;
                        break;
                    case nameof(HandleErrorsWithinBlock):
                        HandleErrorsWithinBlock = reader.ReadElementContentAsBoolean();
                        HandleErrorsWithinBlockSpecified = true;
                        break;
                    case nameof(LibraryConformanceStatus):
                        LibraryConformanceStatus = reader.ReadElementContentAsString();
                        LibraryConformanceStatusSpecified = true;
                        break;

                    case nameof(CheckArrayLimits):
                        CheckArrayLimits = reader.ReadElementContentAsBoolean();
                        CheckArrayLimitsSpecified = true;
                        break;
                    case nameof(ExtendedStatus):
                        ExtendedStatus = reader.ReadElementContentAsBoolean();
                        ExtendedStatusSpecified = true;
                        break;
                    case nameof(DBAccessibleFromOPCUA):
                        DBAccessibleFromOPCUA = reader.ReadElementContentAsBoolean();
                        DBAccessibleFromOPCUASpecified = true;
                        break;
                    case nameof(SetENOAutomatically):
                        SetENOAutomatically = reader.ReadElementContentAsBoolean();
                        SetENOAutomaticallySpecified = true;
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

            if(LibraryTypeSpecified)
                writer.WriteElementString(nameof(LibraryType), LibraryType);

            if(LibraryTypeVersionGuidSpecified)
                writer.WriteElementString(nameof(LibraryTypeVersionGuid), LibraryTypeVersionGuid);

            if (ParameterPassingSpecified)
                writer.WriteElementString(nameof(ParameterPassing), ParameterPassing.ToString().ToLower());

            if(UDABlockPropertiesSpecified)
                writer.WriteElementString(nameof(UDABlockProperties), UDABlockProperties);

            if (UDAEnableTagReadbackSpecified)
                writer.WriteElementString(nameof(UDAEnableTagReadback), UDAEnableTagReadback.ToString().ToLower());

            if(HandleErrorsWithinBlockSpecified)
                writer.WriteElementString(nameof(HandleErrorsWithinBlock), HandleErrorsWithinBlock.ToString().ToLower());

            if(LibraryConformanceStatusSpecified)
                writer.WriteElementString(nameof(LibraryConformanceStatus), LibraryConformanceStatus);

            if(CheckArrayLimitsSpecified)
                writer.WriteElementString(nameof(CheckArrayLimits), CheckArrayLimits.ToString().ToLower());

            if(ExtendedStatusSpecified)
                writer.WriteElementString(nameof(ExtendedStatus), ExtendedStatus.ToString().ToLower());

            if(DBAccessibleFromOPCUASpecified)
                writer.WriteElementString(nameof(DBAccessibleFromOPCUA), DBAccessibleFromOPCUA.ToString().ToLower());

            if(SetENOAutomaticallySpecified)
                writer.WriteElementString(nameof(SetENOAutomatically), SetENOAutomatically.ToString().ToLower());
        }
    }
}
