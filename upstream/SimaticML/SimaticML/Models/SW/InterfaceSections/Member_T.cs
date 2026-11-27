using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.InterfaceSections
{
    public interface IMember : IEnumerable<ObjectBase>
    {
        string Name { get; set; }
        string Datatype { get; set; }
        string Version { get; set; }
        Remanence_TE Remanence { get; set; }
        Accessibility_TE Accessibility { get; set; }
        bool Informative { get; set; }
        List<Common.IAttributeBase> Attributes {  get; set; }

        Common.IComment_T Comment {  get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v2 => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Member", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v2", IsNullable = false)]
    [DebuggerDisplay("{Name}")]
    public class Member_T : ObjectBase, IMember
    {
        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public string Datatype { get; set; }

        /// <summary>
        /// The version of the library type to use. Previous to this, the version was written inside the Datatype attribute itself, like "dtl:v1.0".
        /// Now, this is written in two separate attributes, to mitigate problems with weird names ("dtl:v1.0" could be a UDT name!)
        /// </summary>
        [XmlAttribute]
        public string Version { get; set; }

        [XmlAttribute]
        [DefaultValue(Remanence_TE.NonRetain)]
        public Remanence_TE Remanence { get; set; } = Remanence_TE.NonRetain;

        [XmlAttribute]
        [DefaultValue(Accessibility_TE.Public)]
        public Accessibility_TE Accessibility { get; set; } = Accessibility_TE.Public;

        [XmlAttribute]
        [DefaultValue(false)]
        public bool Informative { get; set; } = false;

        [XmlArray("AttributeList")]
        [XmlArrayItem("BooleanAttribute", typeof(Common.BooleanAttribute_T), IsNullable = false)]
        [XmlArrayItem("IntegerAttribute", typeof(Common.IntegerAttribute_T), IsNullable = false)]
        [XmlArrayItem("RealAttribute", typeof(Common.RealAttribute_T), IsNullable = false)]
        [XmlArrayItem("StringAttribute", typeof(Common.StringAttribute_T), IsNullable = false)]
        public List<Common.IAttributeBase> Attributes { get; set; }

        public Common.IComment_T Comment { get; set; }

        [XmlElement("Member", typeof(Member_T))]
        [XmlElement("Sections", typeof(Sections_T))]
        [XmlElement("StartValue", typeof(StartValue_T))]
        [XmlElement("Subelement", typeof(Subelement_T))]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        public IEnumerator<ObjectBase> GetEnumerator()
        {
            if (Items is null) yield break;

            foreach (var item in Items)
                yield return item;
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Datatype):
                    Datatype = reader.ReadContentAsString();
                    break;
                case nameof(Version):
                    Version = reader.ReadContentAsString();
                    break;
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
                case nameof(Accessibility):
                    Enum.TryParse<Accessibility_TE>(reader.ReadContentAsString(), out var accessibility);
                    Accessibility = accessibility;
                    break;
                case nameof(Remanence):
                    Enum.TryParse<Remanence_TE>(reader.ReadContentAsString(), out var remanence);
                    Remanence = remanence;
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

                case nameof(Comment):
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;

                case "Member":
                    var member = new Member_T();
                    member.ReadXml(reader);
                    Items.Add(member);
                    break;
                case "Sections":
                    var section = new Sections_T();
                    section.ReadXml(reader);
                    Items.Add(section);
                    break;
                case "StartValue":
                    var startValue = new StartValue_T();
                    startValue.ReadXml(reader);
                    Items.Add(startValue);
                    break;
                case "Subelement":
                    var subelement = new Subelement_T();
                    subelement.ReadXml(reader);
                    Items.Add(subelement);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Datatype), Datatype);

            if (!string.IsNullOrEmpty(Version))
                writer.WriteAttributeString(nameof(Version), Version);

            if (Informative)
                writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());

            if (Accessibility != Accessibility_TE.Public)
                writer.WriteAttributeString(nameof(Accessibility), Accessibility.ToString());

            if (Remanence != Remanence_TE.NonRetain)
                writer.WriteAttributeString(nameof(Remanence), Remanence.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Attributes?.Count > 0)
            {
                writer.WriteStartElement("AttributeList");
                foreach (var att in Attributes.OfType<Common.AttributList_T>())
                    att.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Member_T member:
                            writer.WriteStartElement("Member");
                            member.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Sections_T section:
                            writer.WriteStartElement("Sections");
                            section.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Subelement_T subelement:
                            writer.WriteStartElement("Subelement");
                            subelement.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Member", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v3", IsNullable = false)]
    [DebuggerDisplay("{Name}")]
    public class Member_T_v3 : Member_T, IMember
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
                case "AttributeList":
                    var attributes = new Common.AttributList_T_v2();
                    attributes.ReadXml(reader);
                    Attributes = attributes.Items;
                    break;

                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;

                case "Member":
                    var member = new Member_T_v3();
                    member.ReadXml(reader);
                    Items.Add(member);
                    break;
                case "Sections":
                    var section = new Sections_T_v3();
                    section.ReadXml(reader);
                    Items.Add(section);
                    break;
                case "StartValue":
                    var startValue = new StartValue_T();
                    startValue.ReadXml(reader);
                    Items.Add(startValue);
                    break;
                case "Subelement":
                    var subelement = new Subelement_T_v3();
                    subelement.ReadXml(reader);
                    Items.Add(subelement);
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
            if(Attributes?.Count > 0)
            {
                writer.WriteStartElement("AttributeList");
                foreach (var att in Attributes.OfType<Common.AttributList_T_v2>())
                    att.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Member_T_v3 member:
                            writer.WriteStartElement("Member");
                            member.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Sections_T_v3 section:
                            writer.WriteStartElement("Sections");
                            section.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Subelement_T_v3 subelement:
                            writer.WriteStartElement("Subelement");
                            subelement.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Member", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v4", IsNullable = false)]
    [DebuggerDisplay("{Name}")]
    public class Member_T_v4 : Member_T_v3, IMember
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
                case "Member":
                    var member = new Member_T_v4();
                    member.ReadXml(reader);
                    Items.Add(member);
                    break;
                case "Sections":
                    var section = new Sections_T_v4();
                    section.ReadXml(reader);
                    Items.Add(section);
                    break;
                case "Subelement":
                    var subelement = new Subelement_T_v3();
                    subelement.ReadXml(reader);
                    Items.Add(subelement);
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
            if (Attributes?.Count > 0)
            {
                writer.WriteStartElement("AttributeList");
                foreach (var att in Attributes.OfType<Common.AttributList_T_v2>())
                    att.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Member_T_v4 member:
                            writer.WriteStartElement("Member");
                            member.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Sections_T_v4 section:
                            writer.WriteStartElement("Sections");
                            section.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Subelement_T_v3 subelement:
                            writer.WriteStartElement("Subelement");
                            subelement.WriteXml(writer);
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
    [XmlRoot("Member", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v5", IsNullable = false)]
    [DebuggerDisplay("{Name}")]
    public class Member_T_v5 : Member_T_v4, IMember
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
                case "Member":
                    var member = new Member_T_v5();
                    member.ReadXml(reader);
                    Items.Add(member);
                    break;
                case "Sections":
                    var section = new Sections_T_v5();
                    section.ReadXml(reader);
                    Items.Add(section);
                    break;

                case "Subelement":
                    var subelement = new Subelement_T_v5();
                    subelement.ReadXml(reader);
                    Items.Add(subelement);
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
            if (Attributes?.Count() > 0)
            {
                writer.WriteStartElement("AttributeList");
                foreach(var att in Attributes.OfType<Common.AttributList_T_v2>())
                    att.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case AssignedProDiagFB_T assignedProDiagFB:
                            writer.WriteStartElement("AssignedProDiagFB");
                            assignedProDiagFB.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Member_T_v5 member:
                            writer.WriteStartElement("Member");
                            member.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Sections_T_v5 section:
                            writer.WriteStartElement("Sections");
                            section.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StartValue_T startValue:
                            writer.WriteStartElement("StartValue");
                            startValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Subelement_T_v5 subelement:
                            writer.WriteStartElement("Subelement");
                            subelement.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
