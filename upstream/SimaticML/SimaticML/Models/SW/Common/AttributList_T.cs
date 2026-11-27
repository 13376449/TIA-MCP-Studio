using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface  IAttributList_T : IEnumerable<ObjectBase>
    {
        
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    public class AttributList_T : ObjectBase, IAttributList_T
    {
        [XmlElement("BooleanAttribute", typeof(BooleanAttribute_T))]        // A member attribute with a type restriction of boolean
        [XmlElement("IntegerAttribute", typeof(IntegerAttribute_T))]        // A member attribute with a type restriction of integer.
        [XmlElement("RealAttribute", typeof(RealAttribute_T))]              // A member attribute with a type restriction of real.
        [XmlElement("StringAttribute", typeof(StringAttribute_T))]          // A member attribute with a type restriction of string.
        protected internal List<IAttributeBase> Items { get; set; }
        public IAttributeBase this[int key] { get => Items[key]; set => Items[key] = value; }

        public IEnumerator<ObjectBase> GetEnumerator()
        {
            if (Items is null) yield break;
            foreach (var item in Items)
            {
                yield return (ObjectBase)item;
            }
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                default:
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "BooleanAttribute":
                    var booleanAttr = new BooleanAttribute_T();
                    booleanAttr.ReadXml(reader);
                    Items.Add(booleanAttr);
                    break;
                case "IntegerAttribute":
                    var integerAttr = new IntegerAttribute_T();
                    integerAttr.ReadXml(reader);
                    Items.Add(integerAttr);
                    break;
                case "RealAttribute":
                    var realAttr = new RealAttribute_T();
                    realAttr.ReadXml(reader);
                    Items.Add(realAttr);
                    break;
                case "StringAttribute":
                    var stringAttr = new StringAttribute_T();
                    stringAttr.ReadXml(reader);
                    Items.Add(stringAttr);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var item in Items)
            {
                switch (item)
                {
                    case BooleanAttribute_T booleanAttribute:
                        booleanAttribute.WriteXml(writer);
                        break;
                    case IntegerAttribute_T integerAttribute:
                        integerAttribute.WriteXml(writer);
                        break;
                    case RealAttribute_T realAttribute:
                        realAttribute.WriteXml(writer);
                        break;
                    case StringAttribute_T stringAttribute:
                        stringAttribute.WriteXml(writer);
                        break;
                }
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common_v2</item>
    /// <item>SW_Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    public class AttributList_T_v2 : AttributList_T, IAttributList_T
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "BooleanAttribute":
                    var booleanAttr = new BooleanAttribute_T_v2();
                    booleanAttr.ReadXml(reader);
                    Items.Add(booleanAttr);
                    break;
                case "DateAttribute":
                    var dateAttr = new DateAttribute_T_v2();
                    dateAttr.ReadXml(reader);
                    Items.Add(dateAttr);
                    break;
                case "IntegerAttribute":
                    var integerAttr = new IntegerAttribute_T_v2();
                    integerAttr.ReadXml(reader);
                    Items.Add(integerAttr);
                    break;
                case "RealAttribute":
                    var realAttr = new RealAttribute_T_v2();
                    realAttr.ReadXml(reader);
                    Items.Add(realAttr);
                    break;
                case "StringAttribute":
                    var stringAttr = new StringAttribute_T_v2();
                    stringAttr.ReadXml(reader);
                    Items.Add(stringAttr);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var att in Items)
            {
                switch (att)
                {
                    case BooleanAttribute_T_v2 boolAtt:
                        writer.WriteStartElement("BooleanAttribute");
                        boolAtt.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case DateAttribute_T_v2 dateAtt:
                        writer.WriteStartElement("DateAttribute");
                        dateAtt.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case IntegerAttribute_T_v2 intAtt:
                        writer.WriteStartElement("IntegerAttribute");
                        intAtt.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case RealAttribute_T_v2 realAtt:
                        writer.WriteStartElement("RealAttribute");
                        realAtt.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case StringAttribute_T_v2 stringAtt:
                        writer.WriteStartElement("StringAttribute");
                        stringAtt.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                }
            }
        }
    }
}
