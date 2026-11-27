using System;
using System.Collections.Generic;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface IBlockTypeSupervision
    {
        ISupervisedOperand SupervisedOperand { get; set; }

        bool SupervisedStatus { get; set; }

        IDelayOperand DelayOperand { get; set; }

        List<ICondition> Conditions { get; set; }

        int CategoryNumber { get; set; }
        long? SubCategory1Number { get; set; }
        long? SubCategory2Number { get; set; }

        ISpecificField SpecificField { get; set; }

        int Number { get; set; }

        Type_TE Type { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class BlockTypeSupervision_T : ObjectBase, IBlockTypeSupervision
    {
        public ISupervisedOperand SupervisedOperand { get; set; }

        public bool SupervisedStatus { get; set; }

        public IDelayOperand DelayOperand { get; set; }

        [XmlArrayItem("Condition", IsNullable = false)]
        public List<ICondition> Conditions { get; set; }

        public int CategoryNumber { get; set; }

        public long? SubCategory1Number { get; set; } = null;

        public long? SubCategory2Number { get; set; } = null;

        public ISpecificField SpecificField { get; set; }

        [XmlAttribute]
        public int Number { get; set; }

        [XmlAttribute]
        public Type_TE Type { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(Type):
                    Enum.TryParse<Type_TE>(reader.ReadContentAsString(), out var type);
                    Type = type;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(SupervisedOperand):
                    var supervisedOperand = new SupervisedOperand_T();
                    supervisedOperand.ReadXml(reader);
                    SupervisedOperand = supervisedOperand;
                    break;
                case nameof(DelayOperand):
                    var delayOperand = new DelayOperand_T();
                    delayOperand.ReadXml(reader);
                    DelayOperand = delayOperand;
                    break;
                case nameof(SpecificField):
                    var specificField = new SpecificField_T();
                    specificField.ReadXml(reader);
                    SpecificField = specificField;
                    break;
                case nameof(SupervisedStatus):
                    SupervisedStatus = reader.ReadElementContentAsBoolean();
                    break;
                case nameof(Conditions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Condition":
                                    var condition = new Condition_T();
                                    condition.ReadXml(reader);
                                    Conditions.Add(condition);
                                    break;
                            }
                        });
                    break;
                case nameof(CategoryNumber):
                    CategoryNumber = reader.ReadElementContentAsInt();
                    break;
                case nameof(SubCategory1Number):
                    SubCategory1Number = reader.ReadElementContentAsLong();
                    break;
                case nameof(SubCategory2Number):
                    SubCategory2Number = reader.ReadElementContentAsLong();
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(Type), Type.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (SupervisedOperand is SupervisedOperand_T supervisedOperand)
            {
                writer.WriteStartElement(nameof(SupervisedOperand));
                supervisedOperand.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (DelayOperand is DelayOperand_T delayOperand)
            {
                writer.WriteStartElement(nameof(DelayOperand));
                delayOperand.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (SpecificField is SpecificFieldText_T specificFieldText)
            {
                writer.WriteStartElement(nameof(SpecificField));
                specificFieldText.WriteXml(writer);
                writer.WriteEndElement();
            }

            writer.WriteElementString(nameof(SupervisedStatus), SupervisedStatus.ToString().ToLower());

            if (Conditions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Conditions));
                foreach (var condition in Conditions.OfType<Condition_T>())
                {
                    writer.WriteStartElement("Condition");
                    condition.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            writer.WriteElementString(nameof(CategoryNumber), CategoryNumber.ToString());

            if (SubCategory1Number != null)
                writer.WriteElementString(nameof(SubCategory1Number), SubCategory1Number.ToString());

            if (SubCategory2Number != null)
                writer.WriteElementString(nameof(SubCategory2Number), SubCategory2Number.ToString());
        }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions_v2 (SW.Common_v2)
    ///          SW.PlcBlocks.TypeSupervisions_v3 (SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class BlockTypeSupervision_T_v2 : BlockTypeSupervision_T, IBlockTypeSupervision
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(Type):
                    Enum.TryParse<Type_TE>(reader.ReadContentAsString(), out var type);
                    Type = type;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(SupervisedOperand):
                    var supervisedOperand = new SupervisedOperand_T();
                    supervisedOperand.ReadXml(reader);
                    SupervisedOperand = supervisedOperand;
                    break;
                case nameof(DelayOperand):
                    var delayOperand = new DelayOperand_T();
                    delayOperand.ReadXml(reader);
                    DelayOperand = delayOperand;
                    break;
                case nameof(SpecificField):
                    var specificField = new SpecificField_T_v2();
                    specificField.ReadXml(reader);
                    SpecificField = specificField;
                    break;
                case nameof(SupervisedStatus):
                    SupervisedStatus = reader.ReadElementContentAsBoolean();
                    break;
                case nameof(Conditions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Condition":
                                    var condition = new Condition_T();
                                    condition.ReadXml(reader);
                                    Conditions.Add(condition);
                                    break;
                            }
                        });
                    break;
                case nameof(CategoryNumber):
                    CategoryNumber = reader.ReadElementContentAsInt();
                    break;
                case nameof(SubCategory1Number):
                    SubCategory1Number = reader.ReadElementContentAsLong();
                    break;
                case nameof(SubCategory2Number):
                    SubCategory2Number = reader.ReadElementContentAsLong();
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(Type), Type.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (SupervisedOperand is SupervisedOperand_T supervisedOperand)
            {
                writer.WriteStartElement(nameof(SupervisedOperand));
                supervisedOperand.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (DelayOperand is DelayOperand_T delayOperand)
            {
                writer.WriteStartElement(nameof(DelayOperand));
                delayOperand.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (SpecificField is SpecificFieldText_T_v2 specificFieldText)
            {
                writer.WriteStartElement(nameof(SpecificField));
                specificFieldText.WriteXml(writer);
                writer.WriteEndElement();
            }

            writer.WriteElementString(nameof(SupervisedStatus), SupervisedStatus.ToString().ToLower());

            if (Conditions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Conditions));
                foreach (var condition in Conditions.OfType<Condition_T>())
                {
                    writer.WriteStartElement("Condition");
                    condition.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            writer.WriteElementString(nameof(CategoryNumber), CategoryNumber.ToString());

            if (SubCategory1Number != null)
                writer.WriteElementString(nameof(SubCategory1Number), SubCategory1Number.ToString());

            if (SubCategory2Number != null)
                writer.WriteElementString(nameof(SubCategory2Number), SubCategory2Number.ToString());
        }
    }
}
