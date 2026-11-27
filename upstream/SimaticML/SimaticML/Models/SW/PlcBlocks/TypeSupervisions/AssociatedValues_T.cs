using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface IAssociatedValues
    {
        List<IAssociatedValue> AssociatedValue { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    ///          SW.PlcBlocks.TypeSupervisions_v2 (SW.Common_v2)
    ///          SW.PlcBlocks.TypeSupervisions_v3 (SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class AssociatedValues_T : ObjectBase, IAssociatedValues
    {
        [XmlElement("AssociatedValue")]
        public List<IAssociatedValue> AssociatedValue { get; set; }

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AssociatedValue":
                    var associatedValue = new AssociatedValue_T();
                    associatedValue.ReadXml(reader);
                    AssociatedValue.Add(associatedValue);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (AssociatedValue?.Count > 0)
                foreach (var item in AssociatedValue)
                    switch (item)
                    {
                        case AssociatedValue_T associatedValues:
                            writer.WriteStartElement("AssociatedValue");
                            associatedValues.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
