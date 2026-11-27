using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface IAssociatedValue
    {
        IAssociatedValueOperand AssociatedValueOperand { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    ///          SW.PlcBlocks.TypeSupervisions_v2 (SW.Common_v2)
    ///          SW.PlcBlocks.TypeSupervisions_v3 (SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class AssociatedValue_T : ObjectBase, IAssociatedValue
    {
        public IAssociatedValueOperand AssociatedValueOperand { get; set; }

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(AssociatedValueOperand):
                    var associatedValueOperand = new AssociatedValueOperand_T();
                    associatedValueOperand.ReadXml(reader);
                    AssociatedValueOperand = associatedValueOperand;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (AssociatedValueOperand is AssociatedValueOperand_T associatedValueOperand)
            {
                writer.WriteStartElement(nameof(AssociatedValueOperand));
                associatedValueOperand.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
