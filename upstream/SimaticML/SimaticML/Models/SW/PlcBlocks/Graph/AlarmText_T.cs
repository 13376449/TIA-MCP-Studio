using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IAlarmText
    {
        List<Common.IMultiLanguageText> Texts { get; set; }
    }
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AlarmText", IsNullable = false)]
    public class AlarmText_T : ObjectBase, IAlarmText
    {
        /// <summary>
        /// Temporary change for enable of empty alarm text because of the graph alarm handling reconstruction.
        /// </summary>
        [XmlElement("MultiLanguageText")]
        public List<Common.IMultiLanguageText> Texts { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "MultiLanguageText":
                    var text = new Common.MultiLanguageText_T();
                    text.ReadXml(reader);
                    Texts.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Texts?.Count > 0)
                foreach (var text in Texts)
                    switch (text)
                    {
                        case Common.MultiLanguageText_T multilanguage:
                            writer.WriteStartElement("MultiLanguageText");
                            multilanguage.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v2 => SW.PlcBlocks.LADFBD_v2 + SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AlarmText", IsNullable = false)]
    public class AlarmText_T_v2 : AlarmText_T, IAlarmText
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "MultiLanguageText":
                    var text = new Common.MultiLanguageText_T_v2();
                    text.ReadXml(reader);
                    Texts.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Texts?.Count > 0)
                foreach (var text in Texts)
                    switch (text)
                    {
                        case Common.MultiLanguageText_T_v2 multilanguage:
                            writer.WriteStartElement("MultiLanguageText");
                            multilanguage.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
