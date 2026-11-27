using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IBranchRef
    {
        int Number { get; set; }
        int? In { get; set; }
        int? Out { get; set; }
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
    [XmlRoot("BranchRef", IsNullable = false)]
    public class BranchRef_T : ObjectBase, IBranchRef
    {
        [XmlAttribute]
        public int Number { get; set; }

        [XmlAttribute]
        public int? In { get; set; } = null;

        [XmlAttribute]
        public int? Out { get; set; } = null;


        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(In):
                    In = reader.ReadContentAsInt();
                    break;
                case nameof(Out):
                    Out = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            
            if(In != null)
                writer.WriteAttributeString(nameof(In), In.ToString());
            
            if(Out != null)
                writer.WriteAttributeString(nameof(Out), Out.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        { }
    }
}
