using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IBooleanAttribute : IAttributeBase
    {
        string Name { get; set; }
        bool Value { get; set; }
        bool Informative { get; set; }
        bool SystemDefined { get; set; }
    }

    public interface IBooleanAttribute_v2 : IBooleanAttribute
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
    [XmlRoot("BooleanAttribute", IsNullable = false)]
    public class BooleanAttribute_T : AttributeBase, IBooleanAttribute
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
        public bool SystemDefined { get; set; } = false;

        [XmlText]
        public bool Value  { get; set;  }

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

                default:
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
            if (Informative)
                writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
            writer.WriteAttributeString(nameof(SystemDefined), SystemDefined.ToString().ToLower());

            writer.WriteValue(Value);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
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
    [DebuggerDisplay("{Name} = {Value}")]
    [XmlRoot("BooleanAttribute", IsNullable = false)]
    public class BooleanAttribute_T_v2 : AttributeBase, IBooleanAttribute_v2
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
        public bool SystemDefined { get; set; } = false;

        [XmlText]
        public bool Value { get; set; }

        [XmlAttribute]
        public int? UId { get; set; } = null;
        [XmlIgnore]
        public bool UIdSpecified { get; set; }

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
                    UIdSpecified = true;
                    break;

                default:
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
            if (Informative)
                writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
            writer.WriteAttributeString(nameof(SystemDefined), SystemDefined.ToString().ToLower());
            if (UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());

            writer.WriteValue(Value);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            throw new NotImplementedException();
        }
    }

}