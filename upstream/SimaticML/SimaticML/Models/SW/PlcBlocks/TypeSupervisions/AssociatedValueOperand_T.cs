using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.TypeSupervisions
{
    public interface IAssociatedValueOperand
    {
        int Number { get; set; }
        string Name { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.TypeSupervisions (SW.Common)
    ///          SW.PlcBlocks.TypeSupervisions_v2 (SW.Common_v2)
    ///          SW.PlcBlocks.TypeSupervisions_v3 (SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class AssociatedValueOperand_T : ObjectBase, IAssociatedValueOperand
    {
        [XmlAttribute]
        public int Number { get; set; }

        [XmlAttribute]
        public string Name { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;

                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader) { }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
        }

        protected internal override void WriteElements(XmlWriter writer) { }
    }
}
