using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.InterfaceSections
{
    public interface ISection
    {
        Common.SectionName_TE Name { get; set; }

        ISections Sections { get; set; }
        List<IMember> Members { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v2 => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{Name}")]
    [XmlRoot("Section", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v2", IsNullable = false)]
    public class Section_T : ObjectBase, ISection
    {
        [XmlAttribute]
        public Common.SectionName_TE Name { get; set; }

        /// <summary>
        /// Base Class
        /// </summary>
        public ISections Sections { get; set; }

        [XmlElement("Member")]
        public List<IMember> Members { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Enum.TryParse<Common.SectionName_TE>(reader.ReadContentAsString(), out var name);
                    Name = name;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Member":
                    var member = new Member_T();
                    member.ReadXml(reader);
                    Members.Add(member);
                    break;
                case nameof(Sections):
                    var sections = new Sections_T();
                    sections.ReadXml(reader);
                    Sections = sections;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Members?.Count > 0)
                foreach (var member in Members.OfType<Member_T>())
                {
                    member.WriteXml(writer);
                }

            if (Sections != null)
                ((Sections_T)Sections).WriteXml(writer);
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{Name}")]
    [XmlRoot("Section", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v3", IsNullable = false)]
    public class Section_T_v3 : Section_T, ISection
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);    
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Member":
                    var member = new Member_T_v3();
                    member.ReadXml(reader);
                    Members.Add(member);
                    break;
                case nameof(Sections):
                    var sections = new Sections_T_v3();
                    sections.ReadXml(reader);
                    Sections = sections;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Members?.Count > 0)
                foreach (var member in Members.OfType<Member_T_v3>())
                    member.WriteXml(writer);

            if (Sections != null)
                ((Sections_T_v3)Sections).WriteXml(writer);
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{Name}")]
    [XmlRoot("Section", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v4", IsNullable = false)]
    public class Section_T_v4 : Section_T_v3, ISection
    {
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
                    Members.Add(member);
                    break;
                case nameof(Sections):
                    var sections = new Sections_T_v4();
                    sections.ReadXml(reader);
                    Sections = sections;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Members?.Count > 0)
                foreach (var member in Members.OfType<Member_T_v4>())
                {
                    member.WriteXml(writer);
                }

            if (Sections != null)
                ((Sections_T_v4)Sections).WriteXml(writer);
        }
    }

    /// <remarks>
    /// Schema :
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [DebuggerDisplay("{Name}")]
    [XmlRoot("Section", Namespace = "http://www.siemens.com/automation/Openness/SW/Interface/v5", IsNullable = false)]
    public class Section_T_v5 : Section_T_v4, ISection
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Member":
                    var member = new Member_T_v5();
                    member.ReadXml(reader);
                    Members.Add(member);
                    break;
                case nameof(Sections):
                    var sections = new Sections_T_v5();
                    sections.ReadXml(reader);
                    Sections = sections;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Members?.Count > 0)
                foreach (var member in Members.OfType<Member_T_v5>())
                {
                    member.WriteXml(writer);
                }

            if (Sections != null)
                ((Sections_T_v5)Sections).WriteXml(writer);
        }
    }
}
