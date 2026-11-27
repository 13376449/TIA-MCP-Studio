using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IBranch
    {
        int Number { get; set; }
        Branch_TE Type { get; set; }
        int Cardinality { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// <item>SW.PlcBlocks.Graph_v2 => SW.PlcBlocks.LADFBD_v2 + SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2 </item>
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Branch", IsNullable = false)]
    public class Branch_T : ObjectBase, IBranch
    {
        [XmlAttribute]
        public int Number { get; set; }

        [XmlAttribute]
        public Branch_TE Type { get; set; }

        [XmlAttribute]
        public int Cardinality { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Type):
                    Enum.TryParse<Branch_TE>(reader.ReadContentAsString(), out var type);
                    Type = type;
                    break;
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(Cardinality):
                    Cardinality = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Type), Type.ToString());
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(Cardinality), Cardinality.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
        }
    }
}
