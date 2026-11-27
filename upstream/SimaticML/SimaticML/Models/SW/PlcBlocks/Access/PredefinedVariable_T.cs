using System;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

using static System.Collections.Specialized.BitVector32;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IPredefinedVariable
    {
        PredefinedVariable_TE Name { get; set; }
        int UId { get; set; }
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
    [XmlRoot("PredefinedVariable", IsNullable = false)]
    public class PredefinedVariable_T : ObjectBase, IPredefinedVariable
    {
        [XmlAttribute]
        public PredefinedVariable_TE Name { get; set; }

        [XmlAttribute]
        public int UId { get; set; }


        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Enum.TryParse<PredefinedVariable_TE>(reader.ReadContentAsString(), out var name);
                    Name = name;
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
            writer.WriteAttributeString(nameof(Name), Name.ToString());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
        }
    }
}
