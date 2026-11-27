using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.InterfaceSections
{
    public interface ISubelement : IEnumerable<ObjectBase>
    {
        string Path { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v2 => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Subelement", IsNullable = false)]
    public class Subelement_T : ObjectBase, ISubelement
    {
        [XmlElement("Comment", typeof(Common.Comment_T))]
        [XmlElement("StartValue", typeof(StartValue_T))]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key];  set => Items[key] = value; }

        [XmlAttribute]
        public string Path { get; set; }

        public IEnumerator<ObjectBase> GetEnumerator()
        {
            if (Items is null) yield break; 
            foreach (var item in Items)
            {
                yield return item;
            }
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Path):
                    Path = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Comment":
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "StartValue":
                    var startValue = new StartValue_T();
                    startValue.ReadXml(reader);
                    Items.Add(startValue);
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Path), Path);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.Comment_T common:
                            writer.WriteStartElement("Comment");
                            common.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v3 => SW.Common_v2</item>
    /// <item>SW_InterfaceSections_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Subelement", IsNullable = false)]
    public class Subelement_T_v3 : Subelement_T, ISubelement
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "StartValue":
                    var startValue = new StartValue_T();
                    startValue.ReadXml(reader);
                    Items.Add(startValue);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
            foreach (var item in Items)
                switch (item)
                {
                    case Common.Comment_T_v2 common:
                            writer.WriteStartElement("Comment");
                            common.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Subelement", Namespace = "", IsNullable = false)]
    public class Subelement_T_v5 : Subelement_T_v3, IEnumerable<ObjectBase>
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "AssignedProDiagFB":
                    var assignedProDiag = new AssignedProDiagFB_T();
                    assignedProDiag.ReadXml(reader);
                    Items.Add(assignedProDiag);
                    break;
                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case AssignedProDiagFB_T assignedProDiag:
                            writer.WriteStartElement("AssignedProDiagFB");
                            assignedProDiag.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 common:
                            writer.WriteStartElement("Comment");
                            common.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
