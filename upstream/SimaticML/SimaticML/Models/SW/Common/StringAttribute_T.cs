using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IStringAttribute
    {
        string Name { get; set; }
        bool Informative { get; set; }
        bool SystemDefined { get; set; }
        string Value { get; set; }
    }

    public interface IStringAttribute_v2 : IStringAttribute
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{Name} = {Value}")]
    [XmlRoot("StringAttribute", IsNullable = false)]
    public class StringAttribute_T : AttributeBase, IStringAttribute
    {
        [XmlAttribute]
        public string Name { get; set; }

        /// <summary>
        /// Exported only with ReadOnly option, ignored during import.
        /// </summary>
        [XmlAttribute]
        [DefaultValue(false)]
        public bool Informative { get; set; } = false;

        /// <summary>
        /// An attribute of attribute, denotes if it is defined by a user or the system itself. In V14, if exists it is always true.
        /// </summary>
        [XmlAttribute]
        [DefaultValue(true)]
        public bool SystemDefined { get; set; } = true;

        [XmlText]
        public string Value { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
                case nameof(SystemDefined):
                    SystemDefined = reader.ReadContentAsBoolean();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
            writer.WriteAttributeString(nameof(SystemDefined), SystemDefined.ToString().ToLower());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteValue(Value);
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common_v2</item>
    /// <item>SW_Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("StringAttribute", IsNullable = false)]
    [DebuggerDisplay("{Name} = {Value}")]
    public class StringAttribute_T_v2 : StringAttribute_T, IStringAttribute_v2
    {
        [XmlAttribute]
        public int? UId { get; set; } = null;


        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
                case nameof(SystemDefined):
                    SystemDefined = reader.ReadContentAsBoolean();
                    break;

                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
            writer.WriteAttributeString(nameof(SystemDefined), SystemDefined.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteValue(Value);
        }
    }
}
