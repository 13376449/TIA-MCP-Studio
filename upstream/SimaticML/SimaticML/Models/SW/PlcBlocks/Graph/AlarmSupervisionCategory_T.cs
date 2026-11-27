using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IAlarmSupervisionCategory
    {
        Common.IToken Token { get; set; }

        ushort Id { get; set; }

        ushort DisplayClass { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AlarmSupervisionCategory", IsNullable = false)]
    public class AlarmSupervisionCategory_T : ObjectBase, IAlarmSupervisionCategory
    {
        /// <summary>
        /// Enabler token
        /// </summary>
        public Common.IToken Token { get; set; }

        [XmlAttribute]
        public ushort Id { get; set; }

        [XmlAttribute]
        public ushort DisplayClass { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Id):
                    Id = (ushort)reader.ReadContentAsInt();
                    break;

                case nameof(DisplayClass):
                    DisplayClass = (ushort)reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Token":
                    var token = new Common.Token_T();
                    token.ReadXml(reader);
                    Token = token;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Id), Id.ToString());
            writer.WriteAttributeString(nameof(DisplayClass), DisplayClass.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Token is Common.Token_T token)
            {
                writer.WriteStartElement("Token");
                token.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v2 => SW.PlcBlocks.LADFBD_v2 + SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2 </item>
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AlarmSupervisionCategory", IsNullable = false)]
    public class AlarmSupervisionCategory_T_v2 : AlarmSupervisionCategory_T, IAlarmSupervisionCategory
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Token":
                    var token = new Common.Token_T_v2();
                    token.ReadXml(reader);
                    Token = token;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Token is Common.Token_T_v2 token)
            {
                writer.WriteStartElement("Token");
                token.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
