using System;
using System.ComponentModel;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IBlank_T : IComment
    {
        uint Num { get; set; }
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    ///<item>SW_Common_v2</item>
    ///<item>SW_Common_v3</item>
    ///</list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Blank", IsNullable = false)]
    public class Blank_T : Comment_G, IBlank_T
    {
        [XmlAttribute(DataType = "positiveInteger")]
        [DefaultValue("1")]
        public uint Num { get; set; } = 1;

        [XmlAttribute]
        public int? UId { get; set; } = null;

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Num):
                    Num = (uint)reader.ReadContentAsInt();
                    break;

                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteStartElement("Blank");

            writer.WriteAttributeString(nameof(Num), Num.ToString());
            writer.WriteAttributeString(nameof(UId), UId.ToString());

            writer.WriteEndElement();
        }
    }
}
