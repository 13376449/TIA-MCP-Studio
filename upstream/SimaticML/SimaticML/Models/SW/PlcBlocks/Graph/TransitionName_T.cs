using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface ITransitionName_T : IEnumerable<Common.IMultiLanguageText_v2>
    {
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
    [XmlRoot("TransitionName", IsNullable = false)]
    public class TransitionName_T : ObjectBase, ITransitionName_T
    {
        /// <summary>
        /// For translated transiton names
        /// </summary>

        [XmlElement("MultiLanguageText")]
        protected internal List<Common.IMultiLanguageText_v2> Texts { get; set; }
        public Common.IMultiLanguageText_v2 this[int key] { get => Texts[key]; set => Texts[key] = value; }

        public IEnumerator<Common.IMultiLanguageText_v2> GetEnumerator()
        {
            if (Texts is null) yield break;

            foreach (var text in Texts)
                yield return text;
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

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
                        case Common.MultiLanguageText_T_v2 multiLanguageText:
                            writer.WriteStartElement("MultiLanguageText");
                            multiLanguageText.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
