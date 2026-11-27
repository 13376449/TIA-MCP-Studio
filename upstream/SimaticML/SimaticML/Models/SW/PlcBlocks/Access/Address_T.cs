using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IAdress
    {
        Area_TE Area { get; set; }
        string Type { get; set; }
        int? BlockNumber { get; set; }
        int? BitOffset { get; set; }
        bool Informative { get; set; }
    }

    public interface IAdress_v2 : IAdress
    {
        List<Common.IBooleanAttribute> Attributes { get; set; }
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Address", IsNullable=false)]
    public class Address_T : ObjectBase, IAdress
    {
        [XmlAttribute]
        public Area_TE Area { get; set; }

        [XmlAttribute]
        public string Type { get; set; }

        /// <summary>
        /// for DB access
        /// </summary>
        [XmlAttribute]
        public int? BlockNumber { get; set; } = null;

        /// <summary>
        /// In general it is Byte * 8 + Bit. But if it is used for addressing a DB we will find the number of the DB here (e.g. "DB12" ->12).
        /// </summary>
        [XmlAttribute]
        public int? BitOffset { get; set; } = null;

        /// <summary>
        /// if true, the import unnoted it
        /// </summary>
        [XmlAttribute]
        [DefaultValue(false)]
        public bool Informative { get; set; } = false;

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Area):
                    Enum.TryParse<Area_TE>(reader.ReadContentAsString(), out var area);
                    Area = area;
                    break;
                case nameof(Type):
                    Type = reader.ReadContentAsString();
                    break;
                case nameof(BlockNumber):
                    BlockNumber = reader.ReadContentAsInt();
                    break;
                case nameof(BitOffset):
                    BitOffset = reader.ReadContentAsInt();
                    break;
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Area), Area.ToString());
            writer.WriteAttributeString(nameof(Type), Type.ToString());

            if (BlockNumber != null)
                writer.WriteAttributeString(nameof(BlockNumber), BlockNumber.ToString());

            if (BitOffset != null)
                writer.WriteAttributeString(nameof(BitOffset), BitOffset.ToString());

            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            
        }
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
    [XmlRoot("Address", IsNullable = false)]
    public class Address_T_v2 : Address_T, IAdress_v2
    {
        [XmlElement("BooleanAttribute")]
        public List<Common.IBooleanAttribute> Attributes { get; set; }

        [XmlAttribute]
        public int? UId { get; set; } = null;

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Area):
                    Enum.TryParse<Area_TE>(reader.ReadContentAsString(), out var area);
                    Area = area;
                    break;
                case nameof(Type):
                    Type = reader.ReadContentAsString();
                    break;
                case nameof(BlockNumber):
                    BlockNumber = reader.ReadContentAsInt();
                    break;
                case nameof(BitOffset):
                    BitOffset = reader.ReadContentAsInt();
                    break;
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
            switch (reader.Name)
            {
                case "BooleanAttribute":
                    var booleanAttr = new Common.BooleanAttribute_T_v2();
                    booleanAttr.ReadXml(reader);
                    Attributes.Add(booleanAttr);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Area), Area.ToString());
            writer.WriteAttributeString(nameof(Type), Type.ToString());

            if (BlockNumber != null)
                writer.WriteAttributeString(nameof(BlockNumber), BlockNumber.ToString());

            if (BitOffset != null)
                writer.WriteAttributeString(nameof(BitOffset), BitOffset.ToString());

            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Attributes?.Count > 0)
                foreach (var item in Attributes.OfType<Common.BooleanAttribute_T_v2>())
                {
                    writer.WriteStartElement("BooleanAttribute");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
        }
    }
}
