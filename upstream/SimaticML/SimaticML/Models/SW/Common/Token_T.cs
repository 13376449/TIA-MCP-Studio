using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IToken
    {
        IIntegerAttribute IntegerAttribute { get; set; }
        int? UId { get; set; }
        string Text { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Token", IsNullable = false)]
    public class Token_T : ObjectBase, IToken
    {
        /// <summary>
        /// For NumBLs. NumBLs is the count of the blank spaces at the start.
        /// This is informative.
        /// </summary>
        public IIntegerAttribute IntegerAttribute { get; set; }

        /// <summary>
        /// Not allowed in STL
        /// </summary>
        [XmlAttribute]
        public int? UId { get; set; } = null;

        [XmlAttribute]
        public string Text { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Text):
                    Text = reader.ReadContentAsString();
                    break;

                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    var integerAttribute = new Common.IntegerAttribute_T();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Text), Text);

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is IntegerAttribute_T intAttribute)
            {
                intAttribute.WriteXml(writer);
            }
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
    [XmlRoot("Token", IsNullable = false)]
    public class Token_T_v2 : Token_T, IToken
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Text):
                    Text = reader.ReadContentAsString();
                    break;

                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    var integerAttribute = new Common.IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Text), Text);
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is IntegerAttribute_T_v2 intAttribute)
            {
                intAttribute.WriteXml(writer);
            }
        }
    }
}
