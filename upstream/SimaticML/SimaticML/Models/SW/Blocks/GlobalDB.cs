using System;
using System.ComponentModel;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML.SW.Blocks
{
    [Serializable]
    [XmlRoot(IsNullable = false)]
    public class GlobalDB : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesGlobalDB))]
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
            if(reader.Name == "AttributeList")
            {
                var attributes = new AttributesGlobalDB();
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
            writer.WriteStartElement("SW.Blocks.GlobalDB");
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

    public class AttributesGlobalDB : AttributeList_G, IXmlSerializable
    {
        [DefaultValue(false)]
        public bool IsOnlyStoredInLoadMemory { get; set; } = false;
        [XmlIgnore]
        public bool IsOnlyStoredInLoadMemorySpecified { get; set; }

        [DefaultValue(false)]
        public bool IsPLCDB { get; set; } = false;
        [XmlIgnore]
        public bool IsPLCDBSpecified { get; set; }

        public bool? IsWriteProtectedInAS { get; set; } = null;
        [XmlIgnore]
        public bool IsWriteProtectedInASSpecified { get; set; }

        [DefaultValue(false)]
        public bool IsIECCheckEnabled { get; set; } = false;

        [DefaultValue(false)]
        public bool IsRetainMemResEnabled { get; set; } = false;

        [DefaultValue(0)]
        public uint MemoryReserve { get; set; } = 0;

        [DefaultValue(0)]
        public uint RetainMemoryReserve { get; set; } = 0;

        [DefaultValue(false)]
        public bool DownloadWithoutReinit { get; set; } = false;

        public bool? DBAccessibleFromOPCUA { get; set; } = null;
        [XmlIgnore]
        public bool DBAccessibleFromOPCUASpecified { get; set; }

        public bool? DBAccessibleFromWebserver { get; set; } = null;
        [XmlIgnore]
        public bool DBAccessibleFromWebserverSpecified { get; set; }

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
                    case nameof(IsOnlyStoredInLoadMemory):
                        IsOnlyStoredInLoadMemory = reader.ReadElementContentAsBoolean();
                        IsOnlyStoredInLoadMemorySpecified = true;
                        break;
                    case nameof(IsPLCDB):
                        IsPLCDB = reader.ReadElementContentAsBoolean();
                        IsPLCDBSpecified = true;
                        break;
                    case nameof(IsWriteProtectedInAS):
                        IsWriteProtectedInAS = reader.ReadElementContentAsBoolean();
                        IsWriteProtectedInASSpecified = true;
                        break;
                    case nameof(IsIECCheckEnabled):
                        IsIECCheckEnabled = reader.ReadElementContentAsBoolean();
                        break;
                    case nameof(IsRetainMemResEnabled):
                        IsRetainMemResEnabled = reader.ReadElementContentAsBoolean();
                        break;
                    case nameof(MemoryReserve):
                        MemoryReserve = (uint)reader.ReadElementContentAsInt();
                        break;
                    case nameof(RetainMemoryReserve):
                        RetainMemoryReserve = (uint)reader.ReadElementContentAsInt();
                        break;
                    case nameof(DownloadWithoutReinit):
                        DownloadWithoutReinit = reader.ReadElementContentAsBoolean();
                        break;
                    case nameof(DBAccessibleFromOPCUA):
                        DBAccessibleFromOPCUA = reader.ReadElementContentAsBoolean();
                        DBAccessibleFromOPCUASpecified = true;
                        break;
                    case nameof(DBAccessibleFromWebserver):
                        DBAccessibleFromWebserver = reader.ReadElementContentAsBoolean();
                        DBAccessibleFromWebserverSpecified = true;
                        break;

                    default:

                        base.ReadCommonAttributes(reader);
                        reader.Skip();
                        break;
                }
                
            }
            
            reader.ReadEndElement();
        }

        public override void WriteXml(XmlWriter writer)
        {
            base.WriteCommonAttributes(writer);

            if (IsOnlyStoredInLoadMemorySpecified)
                writer.WriteElementString(nameof(IsOnlyStoredInLoadMemory), IsOnlyStoredInLoadMemory.ToString().ToLower());

            if(IsPLCDBSpecified)
                writer.WriteElementString(nameof(IsPLCDB), IsPLCDB.ToString().ToLower());

            if(IsWriteProtectedInASSpecified)
                writer.WriteElementString(nameof(IsWriteProtectedInAS), IsWriteProtectedInAS.ToString().ToLower());

            writer.WriteElementString(nameof(IsIECCheckEnabled), IsIECCheckEnabled.ToString().ToLower());

            writer.WriteElementString(nameof(IsRetainMemResEnabled), IsRetainMemResEnabled.ToString().ToLower());

            writer.WriteElementString(nameof(MemoryReserve), MemoryReserve.ToString());

            writer.WriteElementString(nameof(RetainMemoryReserve), RetainMemoryReserve.ToString());

            writer.WriteElementString(nameof(DownloadWithoutReinit), DownloadWithoutReinit.ToString().ToLower());

            if(DBAccessibleFromOPCUASpecified)
                writer.WriteElementString(nameof(DBAccessibleFromOPCUA), DBAccessibleFromOPCUA.ToString().ToLower());

            if(DBAccessibleFromWebserverSpecified)
                writer.WriteElementString(nameof(DBAccessibleFromWebserver), DBAccessibleFromWebserver.ToString().ToLower());
        }
    }
}
