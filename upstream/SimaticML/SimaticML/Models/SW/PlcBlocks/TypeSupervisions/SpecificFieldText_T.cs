using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface ISpecificFieldText
    {
        List<Common.IMultiLanguageText> MultiLanguageText { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class SpecificFieldText_T : ObjectBase, ISpecificFieldText
    {
        [XmlElement("MultiLanguageText")]
        public List<Common.IMultiLanguageText> MultiLanguageText { get; set; }

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(MultiLanguageText):
                    var value = new Common.MultiLanguageText_T();
                    value.ReadXml(reader);
                    MultiLanguageText.Add(value);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (MultiLanguageText?.Count > 0)
                foreach (var item in MultiLanguageText)
                    switch (item)
                    {
                        case Common.MultiLanguageText_T multiLanguageText:
                            writer.WriteStartElement(nameof(MultiLanguageText));
                            multiLanguageText.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions_v2 (SW.Common_v2)
    ///          SW.PlcBlocks.TypeSupervisions_v3 (SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class SpecificFieldText_T_v2 : SpecificFieldText_T, ISpecificFieldText
    {
        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(MultiLanguageText):
                    var value = new Common.MultiLanguageText_T_v2();
                    value.ReadXml(reader);
                    MultiLanguageText.Add(value);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (MultiLanguageText?.Count > 0)
                foreach (var item in MultiLanguageText)
                    switch (item)
                    {
                        case Common.MultiLanguageText_T_v2 multiLanguageText:
                            writer.WriteStartElement(nameof(MultiLanguageText));
                            multiLanguageText.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
