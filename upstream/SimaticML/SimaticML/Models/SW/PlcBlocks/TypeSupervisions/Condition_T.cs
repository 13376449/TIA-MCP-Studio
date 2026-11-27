using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface ICondition
    {
        IConditionOperand ConditionOperand { get; set; }
        bool TriggeringStatus { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    ///          SW.PlcBlocks.TypeSupervisions_v2 (SW.Common_v2)
    ///          SW.PlcBlocks.TypeSupervisions_v3 (SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class Condition_T : ObjectBase, ICondition
    {
        public IConditionOperand ConditionOperand { get; set; }

        public bool TriggeringStatus { get; set; }

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(ConditionOperand):
                    var conditionOperand = new ConditionOperand_T();
                    conditionOperand.ReadXml(reader);
                    ConditionOperand = conditionOperand;
                    break;
                case nameof(TriggeringStatus):
                    TriggeringStatus = reader.ReadElementContentAsBoolean();
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (ConditionOperand is ConditionOperand_T conditionOperand)
            {
                writer.WriteStartElement(nameof(ConditionOperand));
                conditionOperand.WriteXml(writer);
                writer.WriteEndElement();
            }

            writer.WriteElementString(nameof(TriggeringStatus), TriggeringStatus.ToString().ToLower());
        }
    }
}
