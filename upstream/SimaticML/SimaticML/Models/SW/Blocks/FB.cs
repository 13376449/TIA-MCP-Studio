using System;
using System.ComponentModel;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML.SW.Blocks
{
    [Serializable]
    [XmlRoot(IsNullable = false)]
    public class FB : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesFb))]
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
                var attributes = new AttributesFb();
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
            writer.WriteStartElement("SW.Blocks.FB");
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

    public class AttributesFb : AttributeList_G, IXmlSerializable
    {
        public string AssignedProDiagFB { get; set; } = null;
        [XmlIgnore]
        public bool AssignedProDiagFBSpecified { get; set; }

        public bool? ISMultiInstanceCapable { get; set; } = null;
        [XmlIgnore]
        public bool ISMultiInstanceCapableSpecified { get; set; }

        // TODO : Update commande
        //[XmlElement("BlockTypeSupervisions", typeof(PlcBlocks.TypeSupervisions.BlockTypeSupervisions))]
        [DefaultValue("​no supervisions")]
        public PlcBlocks.TypeSupervisions.BlockTypeSupervisions_T Supervisions { get; set; } = null;
        [XmlIgnore]
        public bool SupervisionsSpecified { get; set; }

        [DefaultValue(false)]
        public bool IsIECCheckEnabled { get; set; } = false;
        [XmlIgnore]
        public bool IsIECCheckEnabledSpecified { get; set; }

        [DefaultValue(false)]
        public bool IsRetainMemResEnabled { get; set; } = false;
        [XmlIgnore]
        public bool IsRetainMemResEnabledSpecified { get; set; }

        [DefaultValue(0)]
        public uint MemoryReserve { get; set; } = 0;
        [XmlIgnore]
        public bool MemoryReserveSpecified { get; set; }

        [DefaultValue(0)]
        public uint RetainMemoryReserve { get; set; } = 0;
        [XmlIgnore]
        public bool RetainMemoryReserveSpecified { get; set; }

        [DefaultValue(false)]
        public bool DownloadWithoutReinit { get; set; } = false;
        [XmlIgnore]
        public bool DownloadWithoutReinitSpecified { get; set; }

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

        [DefaultValue(true)]
        public bool AcknowledgeErrorsRequired { get; set; } = true;
        [XmlIgnore]
        public bool AcknowledgeErrorsRequiredSpecified { get; set; }

        [DefaultValue(false)]
        public bool CreateMinimizedDB { get; set; } = false;
        [XmlIgnore]
        public bool CreateMinimizedDBSpecified { get; set; }

        public string ExtensionBlockName { get; set; } = null;
        [XmlIgnore]
        public bool ExtensionBlockNameSpecified { get; set; }

        public string GraphVersion { get; set; } = null;
        [XmlIgnore]
        public bool GraphVersionSpecified { get; set; }

        public string InitialValuesAcquisition { get; set; } = null;
        [XmlIgnore]
        public bool InitialValuesAcquisitionSpecified { get; set; }

        public string LanguageInNetworks { get; set; } = null;
        [XmlIgnore]
        public bool LanguageInNetworksSpecified { get; set; }

        [DefaultValue(false)]
        public bool LockOperatingMode { get; set; } = false;
        [XmlIgnore]
        public bool LockOperatingModeSpecified { get; set; }

        [DefaultValue(false)]
        public bool PermanentILProcessingInMANMode { get; set; } = false;
        [XmlIgnore]
        public bool PermanentILProcessingInMANModeSpecified { get; set; }

        [DefaultValue(false)]
        public bool SkipSteps { get; set; } = false;
        [XmlIgnore]
        public bool SkipStepsSpecified { get; set; }

        [DefaultValue(true)]
        public bool WithAlarmHandling { get; set; } = true;
        [XmlIgnore]
        public bool WithAlarmHandlingSpecified { get; set; }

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
        public bool DBAccessibleFromOPCUASpecified {  get; set; }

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
                    case nameof(AssignedProDiagFB):
                        AssignedProDiagFB = reader.ReadContentAsString();
                        AssignedProDiagFBSpecified = true;
                        break;
                    case nameof(ISMultiInstanceCapable):
                        ISMultiInstanceCapable = reader.ReadElementContentAsBoolean();
                        ISMultiInstanceCapableSpecified = true;
                        break;
                    case nameof(Supervisions):

                        //[DefaultValue("​no supervisions")]
                        var supervisions = new PlcBlocks.TypeSupervisions.BlockTypeSupervisions_T();
                        supervisions.ReadXml(reader);

                        Supervisions = supervisions;
                        SupervisionsSpecified = true;
                        break;
                    case nameof(IsIECCheckEnabled):
                        IsIECCheckEnabled = reader.ReadElementContentAsBoolean();
                        IsIECCheckEnabledSpecified = true;
                        break;
                    case nameof(IsRetainMemResEnabled):
                        IsRetainMemResEnabled = reader.ReadElementContentAsBoolean();
                        IsRetainMemResEnabledSpecified = true;
                        break;
                    case nameof(MemoryReserve):
                        MemoryReserve = (uint)reader.ReadElementContentAsInt();
                        MemoryReserveSpecified = true;
                        break;
                    case nameof(RetainMemoryReserve):
                        RetainMemoryReserve = (uint)reader.ReadElementContentAsInt();
                        RetainMemoryReserveSpecified = true;
                        break;
                    case nameof(DownloadWithoutReinit):
                        DownloadWithoutReinit = reader.ReadElementContentAsBoolean();
                        DownloadWithoutReinitSpecified = true;
                        break;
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
                    case nameof(AcknowledgeErrorsRequired):
                        AcknowledgeErrorsRequired = reader.ReadElementContentAsBoolean();
                        AcknowledgeErrorsRequiredSpecified = true;
                        break;
                    case nameof(CreateMinimizedDB):
                        CreateMinimizedDB = reader.ReadElementContentAsBoolean();
                        CreateMinimizedDBSpecified = true;
                        break;
                    case nameof(ExtensionBlockName):
                        ExtensionBlockName = reader.ReadElementContentAsString();
                        ExtensionBlockNameSpecified = true;
                        break;
                    case nameof(GraphVersion):
                        GraphVersion = reader.ReadElementContentAsString();
                        GraphVersionSpecified = true;
                        break;
                    case nameof(InitialValuesAcquisition):
                        InitialValuesAcquisition = reader.ReadElementContentAsString();
                        InitialValuesAcquisitionSpecified = true;
                        break;
                    case nameof(LanguageInNetworks):
                        LanguageInNetworks = reader.ReadElementContentAsString();
                        LanguageInNetworksSpecified = true;
                        break;
                    case nameof(LockOperatingMode):
                        LockOperatingMode = reader.ReadElementContentAsBoolean();
                        LockOperatingModeSpecified = true;
                        break;
                    case nameof(PermanentILProcessingInMANMode):
                        PermanentILProcessingInMANMode = reader.ReadElementContentAsBoolean();
                        PermanentILProcessingInMANModeSpecified = true;
                        break;
                    case nameof(SkipSteps):
                        SkipSteps = reader.ReadElementContentAsBoolean();
                        SkipStepsSpecified = true;
                        break;
                    case nameof(WithAlarmHandling):
                        WithAlarmHandling = reader.ReadElementContentAsBoolean();
                        WithAlarmHandlingSpecified = true;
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

            if (AssignedProDiagFBSpecified)
                writer.WriteElementString(nameof(AssignedProDiagFB), AssignedProDiagFB);

            if(ISMultiInstanceCapableSpecified)
                writer.WriteElementString(nameof(ISMultiInstanceCapable), ISMultiInstanceCapable.ToString().ToLower());

            // TODO : Update commande
            writer.WriteElementString(nameof(Supervisions), "no supervisions");

            if(IsIECCheckEnabledSpecified)
                writer.WriteElementString(nameof(IsIECCheckEnabled), IsIECCheckEnabled.ToString().ToLower());

            if(IsRetainMemResEnabledSpecified)
                writer.WriteElementString(nameof(IsRetainMemResEnabled), IsRetainMemResEnabled.ToString().ToLower());

            if(MemoryReserveSpecified)
                writer.WriteElementString(nameof(MemoryReserve), MemoryReserve.ToString().ToLower());

            if(RetainMemoryReserveSpecified)
                writer.WriteElementString(nameof(RetainMemoryReserve), RetainMemoryReserve.ToString().ToLower());

            if(DownloadWithoutReinitSpecified)
                writer.WriteElementString(nameof(DownloadWithoutReinit), DownloadWithoutReinit.ToString().ToLower());

            if(LibraryTypeSpecified)
                writer.WriteElementString(nameof(LibraryType), LibraryType.ToString().ToLower());

            if(LibraryTypeVersionGuidSpecified)
                writer.WriteElementString(nameof(LibraryTypeVersionGuid), LibraryTypeVersionGuid.ToString().ToLower());

            if(ParameterPassingSpecified)
                writer.WriteElementString(nameof(ParameterPassing), ParameterPassing.ToString().ToLower());

            if(UDABlockPropertiesSpecified)
                writer.WriteElementString(nameof(UDABlockProperties), UDABlockProperties.ToString().ToLower());

            if(UDAEnableTagReadbackSpecified)
                writer.WriteElementString(nameof(UDAEnableTagReadback), UDAEnableTagReadback.ToString().ToLower());

            if(HandleErrorsWithinBlockSpecified)
                writer.WriteElementString(nameof(HandleErrorsWithinBlock), HandleErrorsWithinBlock.ToString().ToLower());

            if(LibraryConformanceStatusSpecified)
                writer.WriteElementString(nameof(LibraryConformanceStatus), LibraryConformanceStatus.ToString().ToLower());

            if(AcknowledgeErrorsRequiredSpecified)
                writer.WriteElementString(nameof(AcknowledgeErrorsRequired), AcknowledgeErrorsRequired.ToString().ToLower());

            if(CreateMinimizedDBSpecified)
                writer.WriteElementString(nameof(CreateMinimizedDB), CreateMinimizedDB.ToString().ToLower());

            if(ExtensionBlockNameSpecified)
                writer.WriteElementString(nameof(ExtensionBlockName), ExtensionBlockName.ToString().ToLower());

            if(GraphVersionSpecified)
                writer.WriteElementString(nameof(GraphVersion), GraphVersion.ToString().ToLower());

            if(InitialValuesAcquisitionSpecified)
                writer.WriteElementString(nameof(InitialValuesAcquisition), InitialValuesAcquisition.ToString().ToLower());

            if(LanguageInNetworksSpecified)
                writer.WriteElementString(nameof(LanguageInNetworks), LanguageInNetworks.ToString().ToLower());

            if(LockOperatingModeSpecified)
                writer.WriteElementString(nameof(LockOperatingMode), LockOperatingMode.ToString().ToLower());

            if(PermanentILProcessingInMANModeSpecified)
                writer.WriteElementString(nameof(PermanentILProcessingInMANMode), PermanentILProcessingInMANMode.ToString().ToLower());

            if(SkipStepsSpecified)
                writer.WriteElementString(nameof(SkipSteps), SkipSteps.ToString().ToLower());

            if(WithAlarmHandlingSpecified)
                writer.WriteElementString(nameof(WithAlarmHandling), WithAlarmHandling.ToString().ToLower());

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
