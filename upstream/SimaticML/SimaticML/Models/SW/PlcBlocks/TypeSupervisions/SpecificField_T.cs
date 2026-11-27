using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface ISpecificField
    {
        List<IAssociatedValue> AssociatedValues { get; set; }

        ISpecificFieldText SpecificFieldText { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class SpecificField_T : ObjectBase, ISpecificField
    {
        [XmlArrayItem("AssociatedValue", IsNullable = false)]
        public List<IAssociatedValue> AssociatedValues { get; set; }

        public ISpecificFieldText SpecificFieldText { get; set; }

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AssociatedValue":
                    var value = new AssociatedValue_T();
                    value.ReadXml(reader);
                    AssociatedValues.Add(value);
                    break;
                case nameof(SpecificFieldText):
                    var specificFieldText = new SpecificFieldText_T();
                    specificFieldText.ReadXml(reader);
                    SpecificFieldText = specificFieldText;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (SpecificFieldText is SpecificFieldText_T specificFieldText)
            {
                writer.WriteStartElement(nameof(SpecificFieldText));
                specificFieldText.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AssociatedValues != null)
                foreach (var item in AssociatedValues)
                    switch (item)
                    {
                        case AssociatedValue_T associatedValue:
                            writer.WriteStartElement("AssociatedValue");
                            associatedValue.WriteXml(writer);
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
    public class SpecificField_T_v2 : SpecificField_T, ISpecificField
    {
        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AssociatedValue":
                    var value = new AssociatedValue_T();
                    value.ReadXml(reader);
                    AssociatedValues.Add(value);
                    break;
                case nameof(SpecificFieldText):
                    var specificFieldText = new SpecificFieldText_T_v2();
                    specificFieldText.ReadXml(reader);
                    SpecificFieldText = specificFieldText;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (SpecificFieldText is SpecificFieldText_T_v2 specificFieldText)
            {
                writer.WriteStartElement(nameof(SpecificFieldText));
                specificFieldText.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AssociatedValues?.Count > 0)
                foreach (var item in AssociatedValues)
                    switch (item)
                    {
                        case AssociatedValue_T associatedValue:
                            writer.WriteStartElement("AssociatedValue");
                            associatedValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
