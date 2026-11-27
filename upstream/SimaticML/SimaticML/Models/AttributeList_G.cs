using System;
using System.ComponentModel;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML
{
    /// <summary>
    /// Attributes for all blocs
    /// </summary>
    [Serializable]
    public abstract class AttributeList_G : IAttributeList
    {
        [DefaultValue(true)]
        public bool AutoNumber { get; set; } = true;
        [XmlIgnore]
        public bool AutoNumberSpecified { get; set; }

        public DateTime? CodeModifiedDate { get; set; } = null;
        [XmlIgnore]
        public bool CodeModifiedDateSpecified { get; set; }

        public DateTime? CompileDate { get; set; } = null;
        [XmlIgnore]
        public bool CompileDateSpecified { get; set; }

        public DateTime? CreationDate { get; set; } = null;
        [XmlIgnore]
        public bool CreationDateSpecified { get; set; }

        [DefaultValue("")]
        public string HeaderAuthor { get; set; } = "";
        [XmlIgnore]
        public bool HeaderAuthorSpecified { get; set; }

        [DefaultValue("")]
        public string HeaderFamily { get; set; } = "";
        [XmlIgnore]
        public bool HeaderFamilySpecified { get; set; }

        [DefaultValue("")]
        public string HeaderName { get; set; } = "";
        [XmlIgnore]
        public bool HeaderNameSpecified { get; set; }

        [DefaultValue("0.1")]
        public string HeaderVersion { get; set; } = "0.1";
        [XmlIgnore]
        public bool HeaderVersionSpecified { get; set; }

        public SW.Interface_T Interface { get; set; } = null;
        [XmlIgnore]
        public bool InterfaceSpecified { get; set; }

        public DateTime? InterfaceModifiedDate { get; set; } = null;
        [XmlIgnore]
        public bool InterfaceModifiedDateSpecified { get; set; }

        public bool? IsConsistent { get; set; } = null;
        [XmlIgnore]
        public bool IsConsistentSpecified { get; set; }

        [DefaultValue(false)]
        public bool IsKnowHowProtected { get; set; } = false;
        [XmlIgnore]
        public bool IsKnowHowProtectedPrecified { get; set; }

        [DefaultValue(false)]
        public bool IsWriteProtected { get; set; } = false;
        [XmlIgnore]
        public bool IsWriteProtectedSpecified { get; set; }

        public MemoryLayout_TE? MemoryLayout { get; set; } = null;
        [XmlIgnore]
        public bool MemoryLayoutSpecified { get; set; }

        public DateTime? ModifiedDate { get; set; } = null;
        [XmlIgnore]
        public bool ModifiedDateSpecified { get; set; }

        public string Name { get; set; } = null;
        [XmlIgnore]
        public bool NameSpecified { get; set; }

        public int? Number { get; set; } = null;
        [XmlIgnore]
        public bool NumberSpecified { get; set; }

        public DateTime? ParameterModified { get; set; } = null;
        [XmlIgnore]
        public bool ParameterModifiedSpecified { get; set; }

        [DefaultValue(false)]
        public bool PLCSimAdvancedSupport { get; set; } = false;
        [XmlIgnore]
        public bool PLCSimAdvancedSupportSpecified { get; set; }

        public ProgrammingLanguage_TE? ProgrammingLanguage { get; set; } = null;
        [XmlIgnore]
        public bool ProgrammingLanguageSpecified { get; set; }

        public DateTime? StructureModified { get; set; } = null;
        [XmlIgnore]
        public bool StructureModifiedSpecified { get; set; }

        public abstract void ReadXml(XmlReader reader);

        public bool ReadCommonAttributes(XmlReader reader)
        {
            var result = true;
            switch (reader.Name)
            {
                case nameof(AutoNumber):
                    AutoNumber = reader.ReadElementContentAsBoolean();
                    AutoNumberSpecified = true;
                    break;
                case nameof(CodeModifiedDate):
                    CodeModifiedDate = reader.ReadElementContentAsDateTime(); ;
                    CodeModifiedDateSpecified = true;
                    break;
                case nameof(CompileDate):
                    CompileDate = reader.ReadElementContentAsDateTime();
                    CompileDateSpecified = true;
                    break;
                case nameof(CreationDate):
                    CreationDate = reader.ReadElementContentAsDateTime();
                    CreationDateSpecified = true;
                    break;
                case nameof(HeaderAuthor):
                    HeaderAuthor = reader.ReadInnerXml();
                    HeaderAuthorSpecified = true;
                    break;
                case nameof(HeaderFamily):
                    HeaderFamily = reader.ReadInnerXml();
                    HeaderFamilySpecified = true;
                    break;
                case nameof(HeaderName):
                    HeaderName = reader.ReadInnerXml();
                    HeaderNameSpecified = true;
                    break;
                case nameof(HeaderVersion):
                    HeaderVersion = reader.ReadInnerXml();
                    HeaderVersionSpecified = true;
                    break;
                case nameof(Interface):
                    Interface = new SW.Interface_T();
                    Interface.ReadXml(reader);
                    InterfaceSpecified = true;
                    break;
                case nameof(InterfaceModifiedDate):
                    InterfaceModifiedDate = reader.ReadElementContentAsDateTime();
                    InterfaceModifiedDateSpecified = true;
                    break;
                case nameof(IsConsistent):
                    IsConsistent = reader.ReadElementContentAsBoolean();
                    IsConsistentSpecified = true;
                    break;
                case nameof(IsKnowHowProtected):
                    IsKnowHowProtected = reader.ReadElementContentAsBoolean();
                    IsKnowHowProtectedPrecified = true;
                    break;
                case nameof(IsWriteProtected):
                    IsWriteProtected = reader.ReadElementContentAsBoolean();
                    IsWriteProtectedSpecified = true;
                    break;
                case nameof(MemoryLayout):
                    Enum.TryParse<MemoryLayout_TE>(reader.ReadInnerXml(), out var memoryLayout);
                    MemoryLayout = memoryLayout;
                    MemoryLayoutSpecified = true;
                    break;
                case nameof(ModifiedDate):
                    ModifiedDate = reader.ReadElementContentAsDateTime();
                    ModifiedDateSpecified = true;
                    break;
                case nameof(Name):
                    Name = reader.ReadInnerXml();
                    NameSpecified = true;
                    break;
                case nameof(Number):
                    NumberSpecified = true;
                    Number = reader.ReadElementContentAsInt();
                    break;
                case nameof(ParameterModified):
                    ParameterModified = reader.ReadElementContentAsDateTime();
                    ParameterModifiedSpecified = true;
                    break;
                case nameof(PLCSimAdvancedSupport):
                    PLCSimAdvancedSupportSpecified = true;
                    PLCSimAdvancedSupport = reader.ReadElementContentAsBoolean();
                    break;
                case nameof(ProgrammingLanguage):
                    Enum.TryParse<ProgrammingLanguage_TE>(reader.ReadInnerXml(), out var programmingLanguage);
                    ProgrammingLanguage = programmingLanguage;
                    ProgrammingLanguageSpecified = true;
                    break;
                case nameof(StructureModified):
                    StructureModified = reader.ReadElementContentAsDateTime();
                    StructureModifiedSpecified = true;
                    break;
                default:
                    result = false;
                    break;
            }

            return result;
        }

        public abstract void WriteXml(XmlWriter writer);

        public void WriteCommonAttributes(XmlWriter writer)
        {
            if (AutoNumberSpecified)
                writer.WriteElementString(nameof(AutoNumber), AutoNumber.ToString().ToLower());

            if (CodeModifiedDateSpecified | CodeModifiedDate != null)
                writer.WriteElementString(nameof(CodeModifiedDate), XmlConvert.ToString(CodeModifiedDate.Value, XmlDateTimeSerializationMode.Local));

            if (CompileDateSpecified | CompileDate != null)
                writer.WriteElementString(nameof(CompileDate), XmlConvert.ToString(CompileDate.Value, XmlDateTimeSerializationMode.Local));

            if (CreationDateSpecified | CreationDate != null)
                writer.WriteElementString(nameof(CreationDate), XmlConvert.ToString(CreationDate.Value, XmlDateTimeSerializationMode.Local));

            if (HeaderAuthorSpecified)
                writer.WriteElementString(nameof(HeaderAuthor), HeaderAuthor);

            if (HeaderFamilySpecified)
                writer.WriteElementString(nameof(HeaderFamily), HeaderFamily);

            if (HeaderNameSpecified)
                writer.WriteElementString(nameof(HeaderName), HeaderName);

            if (HeaderVersionSpecified)
                writer.WriteElementString(nameof(HeaderVersion), HeaderVersion);

            Interface.WriteXml(writer);

            if (InterfaceModifiedDateSpecified | InterfaceModifiedDate != null)
                writer.WriteElementString(nameof(InterfaceModifiedDate), XmlConvert.ToString(InterfaceModifiedDate.Value, XmlDateTimeSerializationMode.Local));

            if (IsConsistentSpecified | IsConsistent != null)
                writer.WriteElementString(nameof(IsConsistent), IsConsistent.ToString().ToLower());

            if (IsKnowHowProtectedPrecified)
                writer.WriteElementString(nameof(IsKnowHowProtected), IsKnowHowProtected.ToString().ToLower());

            if (IsWriteProtectedSpecified)
                writer.WriteElementString(nameof(IsWriteProtected), IsWriteProtected.ToString().ToLower());

            if (MemoryLayoutSpecified)
                writer.WriteElementString(nameof(MemoryLayout), MemoryLayout.ToString());

            if (ModifiedDateSpecified | ModifiedDate != null)
                writer.WriteElementString(nameof(ModifiedDate), XmlConvert.ToString(ModifiedDate.Value, XmlDateTimeSerializationMode.Local));

            if (NameSpecified | !string.IsNullOrEmpty(Name))
                writer.WriteElementString(nameof(Name), Name);

            if (NumberSpecified | Number != null)
                writer.WriteElementString(nameof(Number), Number.ToString());

            if (ParameterModifiedSpecified | ParameterModified != null)
                writer.WriteElementString(nameof(ParameterModified), XmlConvert.ToString(ParameterModified.Value, XmlDateTimeSerializationMode.Local));

            if (PLCSimAdvancedSupportSpecified)
                writer.WriteElementString(nameof(PLCSimAdvancedSupport), PLCSimAdvancedSupport.ToString().ToLower());

            if (ProgrammingLanguageSpecified)
                writer.WriteElementString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());

            if (StructureModifiedSpecified | StructureModified != null)
                writer.WriteElementString(nameof(StructureModified), XmlConvert.ToString(StructureModified.Value, XmlDateTimeSerializationMode.Local));
           
        }

        public abstract XmlSchema GetSchema();
    }
}
