using System;
using System.Collections.Generic;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Interface
{
    public interface ISnapshotValues
    {
        List<IValue> Values { get; set; }
    }

    [Serializable]
    [XmlRoot("SnapshotValues", IsNullable = false)]
    public class SnapshotValues_T : ObjectBase, ISnapshotValues
    {
        [XmlElement("Value")]
        public List<IValue> Values { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Value":
                    var value = new Value_T();
                    value.ReadXml(reader);
                    Values.Add(value);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Values?.Count > 0)
                foreach (var value in Values.OfType<Value_T>())
                {
                    writer.WriteStartElement("Value");
                    value.WriteXml(writer);
                    writer.WriteEndElement();
                }
        }
    }

    public interface IValue
    {
        string Path { get; set; }
        string Type { get; set; }
        string Value { get; set; }
    }

    [Serializable]
    [XmlRoot("Value", IsNullable = false)]
    public class Value_T : ObjectBase, IValue
    {
        [XmlAttribute]
        public string Path { get; set; }

        [XmlAttribute]
        public string Type { get; set; }

        [XmlText]
        public string Value { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Path):
                    Path = reader.ReadContentAsString();
                    break;
                case nameof(Type):
                    Type = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Path), Path);
            writer.WriteAttributeString(nameof(Type), Type);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            
        }
    }
}
