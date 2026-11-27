using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IAbsoluteOffset
    {
        int BitOffset { get; set; }
        string Type { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list> 
    /// </remarks>
    [Serializable]
    [XmlRoot("AbsoluteOffset", IsNullable = false)]
    public class AbsoluteOffset_T : ObjectBase, IAbsoluteOffset
    {
        /// <summary>
        /// Byte * 8 + Bit
        /// </summary>
        [XmlAttribute]
        public int BitOffset { get; set; }

        [XmlAttribute]
        public string Type { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(BitOffset):
                    BitOffset = reader.ReadContentAsInt();
                    break;
                case nameof(Type):
                    Type = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(BitOffset), BitOffset.ToString());
            writer.WriteAttributeString(nameof(Type), Type.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            
        }
    }
}
