using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IDataType
    {
        bool? Informative { get; set; }
        int? UId { get; set; }
        string Value { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("DataType", IsNullable = false)]
    public class DataType_T : ObjectBase, IDataType
    {
        [XmlAttribute]
        public bool? Informative { get; set; } = null;

        [XmlAttribute]
        public int? UId { get; set; } = null;

        [XmlText]
        public string Value { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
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
            if(Informative != null)
                writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteValue(Value);
        }
    }
}
