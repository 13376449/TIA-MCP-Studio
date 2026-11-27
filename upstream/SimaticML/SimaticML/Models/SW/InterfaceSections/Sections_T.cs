using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.InterfaceSections
{
    public interface ISections : IEnumerable<ISection>
    {
        string Datatype { get; set; }
        string Version { get; set; }

        List<Common.IAttributeBase> Attributes { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v2 => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Sections", IsNullable = false)]
    public class Sections_T : ObjectBase, ISections
    {
        [XmlAttribute]
        public string Datatype { get; set; }

        [XmlAttribute]
        public string Version { get; set; }

        [XmlArray("AttributeList")]
        [XmlArrayItem("BooleanAttribute", typeof(Common.BooleanAttribute_T), IsNullable = false)]
        [XmlArrayItem("IntegerAttribute", typeof(Common.IntegerAttribute_T), IsNullable = false)]
        [XmlArrayItem("RealAttribute", typeof(Common.RealAttribute_T), IsNullable = false)]
        [XmlArrayItem("StringAttribute", typeof(Common.StringAttribute_T), IsNullable = false)]
        public List<Common.IAttributeBase> Attributes { get; set; }

        [XmlArray("Sections")]
        [XmlElement("Section")]
        protected internal List<ISection> Sections { get; set; }
        public ISection this[int key] { get => Sections[key]; set => Sections[key] = value; }

        public void Add(ISection item)
        {
            if (Sections == null)
                Sections = new List<ISection>(Sections) { item };
            else
                Sections.Add(item);
        }

        //public override void WriteXml(XmlWriter writer)
        //{
        //    writer.WriteStartElement("Sections", "http://www.siemens.com/automation/Openness/SW/Interface/v2");

        //    writer.WriteEndElement();
        //}

        public IEnumerator<ISection> GetEnumerator()
        {
            if (Sections is null) yield break;

            foreach (var item in Sections)
                yield return item;
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Datatype):
                    Datatype = reader.ReadContentAsString();
                    break;
                case nameof(Version):
                    Version = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AttributeList":
                    var attributes = new Common.AttributList_T();
                    attributes.ReadXml(reader);
                    Attributes = attributes.Items;
                    break;
                case "Section":
                    var section = new Section_T();
                    section.ReadXml(reader);
                    Sections.Add(section);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (!string.IsNullOrEmpty(Datatype))
                writer.WriteAttributeString(nameof(Datatype), Datatype);
            if (!string.IsNullOrEmpty(Version))
                writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteStartElement("AttributeList");
            foreach (var attribute in Attributes.OfType<Common.AttributList_T>())
                attribute.WriteXml(writer);
            writer.WriteEndElement();

            writer.WriteStartElement("Section");
            foreach (var section in Sections.OfType<Section_T>())
                section.WriteXml(writer);
            writer.WriteEndElement();
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Sections", IsNullable = false)]
    public class Sections_T_v3 : Sections_T, ISections
    {
        //public override void WriteXml(XmlWriter writer)
        //{
        //    writer.WriteStartElement("Sections", "http://www.siemens.com/automation/Openness/SW/Interface/v3");

        //    writer.WriteEndElement();
        //}

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Datatype):
                    Datatype = reader.ReadContentAsString();
                    break;
                case nameof(Version):
                    Version = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AttributeList":
                    var attributes = new Common.AttributList_T_v2();
                    attributes.ReadXml(reader);
                    Attributes = attributes.Items;
                    break;
                case "Section":
                    var section = new Section_T_v3();
                    section.ReadXml(reader);
                    Sections.Add(section);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (!string.IsNullOrEmpty(Datatype))
                writer.WriteAttributeString(nameof(Datatype), Datatype);
            if (!string.IsNullOrEmpty(Version))
                writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteStartElement("AttributeList");
            foreach (var attribute in Attributes.OfType<Common.AttributList_T_v2>())
                attribute.WriteXml(writer);
            writer.WriteEndElement();

            writer.WriteStartElement("Section");
            foreach (var section in Sections.OfType<Section_T_v3>())
                section.WriteXml(writer);
            writer.WriteEndElement();
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Sections", IsNullable = false)]
    public class Sections_T_v4 : Sections_T_v3, ISections
    {
        //public override void WriteXml(XmlWriter writer)
        //{
        //    writer.WriteStartElement("Sections", "http://www.siemens.com/automation/Openness/SW/Interface/v4");

        //    writer.WriteEndElement();
        //}

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Datatype):
                    Datatype = reader.ReadContentAsString();
                    break;
                case nameof(Version):
                    Version = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AttributeList":
                    var attributes = new Common.AttributList_T_v2();
                    attributes.ReadXml(reader);
                    Attributes = attributes.Items;
                    break;
                case "Section":
                    var section = new Section_T_v4();
                    section.ReadXml(reader);
                    Sections.Add(section);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (!string.IsNullOrEmpty(Datatype))
                writer.WriteAttributeString(nameof(Datatype), Datatype);
            if (!string.IsNullOrEmpty(Version))
                writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteStartElement("AttributeList");
            foreach (var attribute in Attributes.OfType<Common.AttributList_T_v2>())
            {
                attribute.WriteXml(writer);
            }
            writer.WriteEndElement();

            writer.WriteStartElement("Section");
            foreach (var section in Sections.OfType<Section_T_v4>())
            {
                section.WriteXml(writer);
            }
            writer.WriteEndElement();
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Sections", IsNullable = false)]
    public class Sections_T_v5 : Sections_T_v4, ISections
    {

        //public override void WriteXml(XmlWriter writer)
        //{
        //    writer.WriteStartElement("Sections", "http://www.siemens.com/automation/Openness/SW/Interface/v5");

        //    writer.WriteEndElement();
        //}

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Datatype):
                    Datatype = reader.ReadContentAsString();
                    break;
                case nameof(Version):
                    Version = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AttributeList":
                    var attributes = new Common.AttributList_T_v2();
                    attributes.ReadXml(reader);
                    Attributes = attributes.Items;
                    break;
                case "Section":
                    var section = new Section_T_v5();
                    section.ReadXml(reader);
                    Sections.Add(section);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (!string.IsNullOrEmpty(Datatype))
                writer.WriteAttributeString(nameof(Datatype), Datatype);
            if (!string.IsNullOrEmpty(Version))
                writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Attributes?.Count() > 0)
            {
                writer.WriteStartElement("AttributeList");
                foreach (var attribute in Attributes.OfType<Common.AttributList_T_v2>())
                    attribute.WriteXml(writer);
                writer.WriteEndElement();
            }

            writer.WriteStartElement("Section");
            foreach (var section in Sections.OfType<Section_T_v5>())
                section.WriteXml(writer);
            writer.WriteEndElement();
        }
    }
}
